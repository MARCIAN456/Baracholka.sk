import { vi } from 'vitest'

export interface MockRoute {
  method?: string
  path: string | RegExp
  status?: number
  body?: unknown
}

export interface RecordedCall {
  url: string
  method: string
  headers: Record<string, string>
  body: BodyInit | null | undefined
}

// Nahradí globálny fetch: vráti odpoveď prvej zhodnej cesty a zapamätá si volania.
export function mockFetch(routes: MockRoute[]) {
  const calls: RecordedCall[] = []
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input)
    const method = init.method ?? 'GET'
    calls.push({ url, method, headers: (init.headers ?? {}) as Record<string, string>, body: init.body })
    const route = routes.find(r =>
      (r.method ?? 'GET') === method && (typeof r.path === 'string' ? url.endsWith(r.path) : r.path.test(url)),
    )
    if (!route) return new Response(JSON.stringify({ detail: `No mock for ${method} ${url}` }), { status: 500 })
    const status = route.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(route.body ?? {}), { status })
  })
  vi.stubGlobal('fetch', fn)
  return calls
}
