import { describe, expect, it, vi } from 'vitest'
import { mockFetch } from '../test/fetchMock'
import { authApi, itemsApi } from './index'
import { API_URL, ApiError, buildQuery, request, setUnauthorizedHandler, tokenStorage } from './client'

// Očakáva zamietnutie promise a vráti ApiError (test zlyhá, ak promise uspeje).
async function expectApiError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError)
    return e as ApiError
  }
  throw new Error('Expected the request to fail')
}

describe('buildQuery', () => {
  it('skips empty values', () => {
    expect(buildQuery({ page: 1, category: undefined, search: '', min_price: 0 })).toBe('?page=1&min_price=0')
    expect(buildQuery({})).toBe('')
  })
})

describe('request', () => {
  it('sends JSON with the bearer token', async () => {
    tokenStorage.set('abc')
    const calls = mockFetch([{ method: 'POST', path: '/items/create-item', status: 201, body: { id: '1' } }])

    const result = await request<{ id: string }>('/items/create-item', { method: 'POST', json: { title: 'x' } })

    expect(result).toEqual({ id: '1' })
    expect(calls[0].url).toBe(`${API_URL}/items/create-item`)
    expect(calls[0].headers.Authorization).toBe('Bearer abc')
    expect(calls[0].headers['Content-Type']).toBe('application/json')
    expect(calls[0].body).toBe('{"title":"x"}')
  })

  it('logs in with form data (OAuth2 password flow)', async () => {
    const calls = mockFetch([{ method: 'POST', path: '/auth/login', body: { access_token: 't', token_type: 'bearer' } }])

    await authApi.login('jana@example.com', 'password123')

    const body = calls[0].body as URLSearchParams
    expect(body).toBeInstanceOf(URLSearchParams)
    expect(body.get('username')).toBe('jana@example.com')
    expect(body.get('password')).toBe('password123')
    expect(calls[0].headers.Authorization).toBeUndefined()
  })

  it('uploads photos as multipart field "files"', async () => {
    const calls = mockFetch([{ method: 'POST', path: '/items/42/images', status: 201, body: [] }])
    const photo = new File(['x'], 'a.jpg', { type: 'image/jpeg' })

    await itemsApi.uploadImages('42', [photo])

    const form = calls[0].body as FormData
    expect(form.getAll('files')).toHaveLength(1)
  })

  it('maps 422 validation errors to fields', async () => {
    mockFetch([{ method: 'POST', path: '/auth/register', status: 422, body: { detail: [{ loc: ['body', 'email'], msg: 'value is not a valid email address' }] } }])

    const error = await expectApiError(request('/auth/register', { method: 'POST', json: {} }))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(422)
    expect(error.fieldErrors).toEqual({ email: 'value is not a valid email address' })
  })

  it('translates known backend messages', async () => {
    mockFetch([{ method: 'POST', path: '/auth/login', status: 401, body: { detail: 'Incorrect email or password' } }])

    const error = await expectApiError(authApi.login('a@b.sk', 'wrongpass'))

    expect(error.message).toBe('Nesprávny e-mail alebo heslo.')
  })

  it('calls the unauthorized handler when a token is rejected', async () => {
    tokenStorage.set('expired')
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    mockFetch([{ path: '/user/me', status: 401, body: { detail: 'Cannot verify the token' } }])

    await request('/user/me').catch(() => undefined)

    expect(handler).toHaveBeenCalledOnce()
    setUnauthorizedHandler(null)
  })

  it('returns undefined for 204 No Content', async () => {
    mockFetch([{ method: 'DELETE', path: '/items/1', status: 204 }])
    await expect(itemsApi.remove('1')).resolves.toBeUndefined()
  })

  it('reports an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error = await expectApiError(request('/items/'))
    expect(error.status).toBe(0)
    expect(error.message).toMatch(/Server nie je dostupný/)
  })

  it('shows a friendly message for rate limiting', async () => {
    mockFetch([{ path: '/items/', status: 429, body: { error: 'Rate limit exceeded' } }])
    const error = await expectApiError(request('/items/'))
    expect(error.message).toMatch(/Príliš veľa požiadaviek/)
  })
})
