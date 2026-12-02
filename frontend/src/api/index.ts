// Všetky volania REST API na jednom mieste. Cesty zodpovedajú app/api/v1/endpoints/*.py.
import { buildQuery, request } from './client'
import type {
  CheckoutSession, Delivery, DeliveryCreate, DeliveryPage, Item, ItemCreate, ItemDetail, ItemImage,
  ItemPage, ItemQuery, ItemUpdate, PayoutPage, RegisterData, Token, User,
} from './types'

export const authApi = {
  // OAuth2 password flow: backend očakáva form dáta, e-mail ide v poli "username".
  login: (email: string, password: string) =>
    request<Token>('/auth/login', { method: 'POST', body: new URLSearchParams({ username: email, password }) }),
  register: (data: RegisterData) => request<User>('/auth/register', { method: 'POST', json: data }),
}

export const userApi = {
  me: () => request<User>('/user/me'),
  updateIban: (iban: string) => request<User>('/user/me/iban', { method: 'PATCH', json: { iban } }),
}

export const itemsApi = {
  list: (query: ItemQuery = {}) => request<ItemPage>(`/items/${buildQuery({ ...query })}`),
  get: (id: string) => request<ItemDetail>(`/items/get-item-by-id/${id}`),
  mine: (query: { page?: number; size?: number; is_sold?: boolean } = {}) =>
    request<ItemPage>(`/items/get_my_items${buildQuery(query)}`),
  // Vlastný inzerát v ľubovoľnom stave moderácie (pre formulár úpravy).
  mineById: (id: string) => request<ItemDetail>(`/items/get_my_items/${id}`),
  create: (data: ItemCreate) => request<Item>('/items/create-item', { method: 'POST', json: data }),
  update: (id: string, data: ItemUpdate) => request<Item>(`/items/update-item/${id}`, { method: 'PATCH', json: data }),
  remove: (id: string) => request<void>(`/items/${id}`, { method: 'DELETE' }),
  uploadImages: (id: string, files: File[]) => {
    const form = new FormData()
    for (const file of files) form.append('files', file)
    return request<ItemImage[]>(`/items/${id}/images`, { method: 'POST', body: form })
  },
  deleteImage: (itemId: string, imageId: string) =>
    request<void>(`/items/${itemId}/images/${imageId}`, { method: 'DELETE' }),
}

export const deliveryApi = {
  create: (itemId: string, data: DeliveryCreate) =>
    request<Delivery>(`/delivery/create-delivery/${itemId}`, { method: 'POST', json: data }),
  mine: (role: 'buyer' | 'seller', page = 1, size = 10) =>
    request<DeliveryPage>(`/delivery/my${buildQuery({ role, page, size })}`),
  get: (id: string) => request<Delivery>(`/delivery/${id}`),
}

export const paymentsApi = {
  checkout: (itemId: string) =>
    request<CheckoutSession>(`/payments/create-checkout-session/${itemId}`, { method: 'POST' }),
  payouts: (page = 1, size = 10) => request<PayoutPage>(`/payments/payouts/my${buildQuery({ page, size })}`),
}
