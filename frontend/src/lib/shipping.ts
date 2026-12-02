import type { ItemWeight } from '../api/types'

// Rovnaký cenník ako MockPacketaClient v backende (app/service/packeta_service.py).
// Slúži len na zobrazenie; presnú cenu vráti backend v Delivery.shipping_price.
export const SHIPPING_PRICES: Record<ItemWeight, number> = {
  under_1kg: 2.9,
  '1_to_5kg': 3.9,
  '5_to_15kg': 5.9,
  '15_to_30kg': 8.9,
}

// Packeta API nie je napojené (vyžaduje zmluvu), preto ponúkame pevný zoznam
// výdajných miest. Backend kontroluje iba to, že ID je číslo.
export interface PickupPoint {
  id: string
  name: string
  detail: string
}

export const PICKUP_POINTS: PickupPoint[] = [
  { id: '1234', name: 'Z-BOX Košice – Hlavná 12', detail: 'otvorené 24/7' },
  { id: '5678', name: 'Packeta Point – Tesco Galéria', detail: 'Po–Ne 8:00–21:00' },
  { id: '9012', name: 'Z-BOX Košice – Aupark', detail: 'otvorené 24/7' },
  { id: '3456', name: 'Z-BOX Bratislava – Eurovea', detail: 'otvorené 24/7' },
]

export function pickupPointName(id: string): string {
  return PICKUP_POINTS.find(p => p.id === id)?.name ?? `Výdajné miesto ${id}`
}
