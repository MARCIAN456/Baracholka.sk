// Typy zodpovedajú Pydantic schémam backendu (app/schemas/*.py).

export type ItemCategory = 'electronics' | 'home' | 'fashion' | 'sport' | 'other'
export type ItemWeight = 'under_1kg' | '1_to_5kg' | '5_to_15kg' | '15_to_30kg'
export type ItemStatus = 'pending' | 'accepted' | 'rejected'
export type DeliveryStatus = 'draft' | 'pending' | 'in_transit' | 'ready_for_pickup' | 'delivered' | 'returned'
export type PayoutStatus = 'pending' | 'paid' | 'rejected' | 'failed'

export interface Paginated {
  total: number
  page: number
  size: number
  pages: number
}

export interface UserPublic {
  id: string
  username: string
  city: string
  country: string
}

export interface User extends UserPublic {
  email: string
  iban?: string | null
}

export interface RegisterData {
  name: string
  email: string
  password: string
  city: string
  country: string
}

export interface Token {
  access_token: string
  token_type: string
}

export interface ItemImage {
  id: string
  image_url: string
}

export interface Item {
  id: string
  title: string
  description: string | null
  price: number
  is_sold: boolean
  category: ItemCategory
  weight: ItemWeight
  createdAt: string
  user_id: string
  status: ItemStatus
  images: ItemImage[]
}

export interface ItemDetail extends Item {
  owner: UserPublic
}

export interface ItemPage extends Paginated {
  items: Item[]
}

export interface ItemCreate {
  title: string
  description: string
  price: number
  category: ItemCategory
  weight: ItemWeight
}

export type ItemUpdate = Partial<ItemCreate>

export interface ItemQuery {
  page?: number
  size?: number
  category?: ItemCategory
  search?: string
  min_price?: number
  max_price?: number
}

export interface Delivery {
  id: string
  username: string
  email: string
  phone: string
  addressId: string
  weight: number
  value: number
  shipping_price: number
  tracking_number: string | null
  status: DeliveryStatus
  item_id: string
  createdAt: string
}

export interface DeliveryPage extends Paginated {
  delivery: Delivery[]
}

export interface DeliveryCreate {
  username: string
  phone: string
  addressId: string
}

export interface CheckoutSession {
  checkout_url: string
  session_id: string
}

export interface Payout {
  id: string
  payment_id: string
  seller_id: string
  amount: number
  iban: string | null
  status: PayoutStatus
  paidAt: string | null
  stripe_transfer_id: string | null
  createdAt: string
}

export interface PayoutPage extends Paginated {
  payouts: Payout[]
}
