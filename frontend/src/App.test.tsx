import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from './App'
import type { Item, ItemPage, User } from './api/types'
import { tokenStorage } from './api/client'
import { AuthProvider } from './auth/AuthContext'
import { mockFetch } from './test/fetchMock'
import type { MockRoute } from './test/fetchMock'

const item = (overrides: Partial<Item> = {}): Item => ({
  id: 'item-1',
  title: 'Trek Marlin 5',
  description: 'Dobrý stav, kotúčové brzdy, 29-palcové kolesá.',
  price: 420,
  is_sold: false,
  category: 'sport',
  weight: '1_to_5kg',
  createdAt: '2026-11-28',
  user_id: 'seller-1',
  status: 'accepted',
  images: [],
  ...overrides,
})

const page = (items: Item[]): ItemPage => ({ items, total: items.length, page: 1, size: 9, pages: 1 })

const jana: User = { id: 'user-1', username: 'Jana Kupujuca', email: 'jana@example.com', city: 'Košice', country: 'Slovensko', iban: null }

function renderApp(path: string, routes: MockRoute[]) {
  const calls = mockFetch(routes)
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  )
  return calls
}

describe('catalog', () => {
  it('shows items from the API', async () => {
    renderApp('/', [{ path: /\/items\/\?/, body: page([item(), item({ id: 'item-2', title: 'iPhone 13', price: 390, category: 'electronics' })]) }])

    expect(await screen.findByText('Trek Marlin 5')).toBeInTheDocument()
    expect(screen.getByText('iPhone 13')).toBeInTheDocument()
    expect(screen.getByText('2 inzeráty')).toBeInTheDocument()
  })

  it('filters by category through the URL and API query', async () => {
    const calls = renderApp('/', [{ path: /\/items\/\?/, body: page([item()]) }])
    await screen.findByText('Trek Marlin 5')

    const chips = screen.getAllByRole('button', { name: 'Šport' })
    await userEvent.click(chips[0])

    expect(await screen.findByRole('heading', { name: 'Šport' })).toBeInTheDocument()
    expect(calls.at(-1)?.url).toContain('category=sport')
  })

  it('shows an empty state', async () => {
    renderApp('/?search=xyz', [{ path: /\/items\/\?/, body: page([]) }])
    expect(await screen.findByText('Nič sme nenašli')).toBeInTheDocument()
  })
})

describe('auth', () => {
  it('redirects protected pages to login and back after signing in', async () => {
    renderApp('/profil', [
      { method: 'POST', path: '/auth/login', body: { access_token: 'jwt-token', token_type: 'bearer' } },
      { path: '/user/me', body: jana },
      { path: /\/payments\/payouts\/my/, body: { payouts: [], total: 0, page: 1, size: 10, pages: 1 } },
    ])

    expect(await screen.findByRole('heading', { name: 'Vitaj späť' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('E-mail'), 'jana@example.com')
    await userEvent.type(screen.getByLabelText('Heslo'), 'password123')
    await userEvent.click(screen.getByRole('button', { name: 'Prihlásiť sa' }))

    expect(await screen.findByRole('heading', { name: 'Jana Kupujuca' })).toBeInTheDocument()
    expect(tokenStorage.get()).toBe('jwt-token')
  })

  it('shows client-side validation before calling the API', async () => {
    const calls = renderApp('/registracia', [])

    await userEvent.click(await screen.findByRole('button', { name: 'Zaregistrovať sa' }))

    expect(screen.getByText('Meno musí mať 5 až 30 znakov.')).toBeInTheDocument()
    expect(screen.getByText('Heslo musí mať aspoň 8 znakov.')).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })
})

describe('item detail', () => {
  it('offers buying with shipping price for other users', async () => {
    renderApp('/inzerat/item-1', [
      { path: '/items/get-item-by-id/item-1', body: { ...item(), owner: { id: 'seller-1', username: 'Peter Predajca', city: 'Košice', country: 'Slovensko' } } },
      { path: /\/items\/\?/, body: page([item()]) },
    ])

    expect(await screen.findByRole('heading', { name: 'Trek Marlin 5' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Kúpiť s doručením' })).toHaveAttribute('href', '/objednavka/item-1')
    expect(screen.getByText('+ doprava Packeta 3,90 €')).toBeInTheDocument()
    expect(screen.getByText('Peter Predajca')).toBeInTheDocument()
  })
})

describe('create item', () => {
  it('asks for IBAN before a listing can be added', async () => {
    tokenStorage.set('jwt-token')
    renderApp('/pridat', [{ path: '/user/me', body: jana }])

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('link', { name: 'Nastaviť IBAN v profile' })).toHaveAttribute('href', '/profil')
    expect(screen.getByRole('button', { name: 'Odoslať na schválenie' })).toBeDisabled()
  })
})
