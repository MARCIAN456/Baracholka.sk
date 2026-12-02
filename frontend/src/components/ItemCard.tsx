import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Item } from '../api/types'
import { CATEGORY_LABELS, formatDate, formatPrice } from '../lib/format'
import { Badge, PhotoPlaceholder } from './ui'
import s from './ItemCard.module.css'

export function ItemCard({ item }: { item: Item }) {
  const photo = item.images[0]?.image_url
  return (
    <Link to={`/inzerat/${item.id}`} className={s.card}>
      <div className={s.photo}>
        {photo ? <img src={photo} alt={item.title} loading="lazy" /> : <PhotoPlaceholder seed={item.id} />}
        {item.is_sold && <span className={s.sold}><Badge tone="dark">Predané</Badge></span>}
      </div>
      <div className={s.body}>
        <span className={`caption ${s.category}`}>{CATEGORY_LABELS[item.category]}</span>
        <span className={s.title} title={item.title}>{item.title}</span>
        <div className={s.meta}>
          <span className="price">{formatPrice(item.price)}</span>
          <span className={s.date}>{formatDate(item.createdAt)}</span>
        </div>
      </div>
    </Link>
  )
}

export function ItemGrid({ children, columns = 3 }: { children: ReactNode; columns?: 3 | 4 }) {
  return <div className={columns === 4 ? `${s.grid} ${s.grid4}` : s.grid}>{children}</div>
}
