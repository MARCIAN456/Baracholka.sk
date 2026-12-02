import { Link, useSearchParams } from 'react-router'
import { deliveryApi, itemsApi } from '../api'
import type { Delivery, ItemDetail } from '../api/types'
import { StatusTracker } from '../components/StatusTracker'
import { Alert, Badge, ButtonLink, EmptyState, Pagination, PhotoPlaceholder, Spinner, Tabs } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { DELIVERY_STATUS, formatDate, formatPrice } from '../lib/format'
import { pickupPointName } from '../lib/shipping'
import s from './pages.module.css'

type Role = 'buyer' | 'seller'

interface OrderRow {
  delivery: Delivery
  item: ItemDetail | null
}

// DeliveryResponse neobsahuje názov tovaru, preto inzeráty dotiahneme podľa item_id (každý len raz).
async function loadOrders(role: Role, page: number) {
  const result = await deliveryApi.mine(role, page, 10)
  const ids = [...new Set(result.delivery.map(d => d.item_id))]
  const items = new Map<string, ItemDetail | null>()
  await Promise.all(ids.map(async itemId => {
    items.set(itemId, await itemsApi.get(itemId).catch(() => null))
  }))
  const rows: OrderRow[] = result.delivery.map(d => ({ delivery: d, item: items.get(d.item_id) ?? null }))
  return { ...result, rows }
}

function OrderCard({ row, role }: { row: OrderRow; role: Role }) {
  const { delivery: d, item } = row
  const status = DELIVERY_STATUS[d.status]
  const title = item?.title ?? 'Odstránený inzerát'
  const meta = role === 'buyer'
    ? `Objednané ${formatDate(d.createdAt)} · ${pickupPointName(d.addressId)}`
    : `Kupujúci: ${d.username} · ${pickupPointName(d.addressId)}`

  return (
    <article className={s.order}>
      <div className={s.orderThumb}>
        {item?.images[0] ? <img src={item.images[0].image_url} alt="" /> : <PhotoPlaceholder seed={d.item_id} iconSize={36} />}
      </div>
      <div className={s.orderInfo}>
        <div className="row wrap" style={{ gap: 10 }}>
          {item ? <Link to={`/inzerat/${item.id}`} className={s.orderTitle}>{title}</Link> : <span className={s.orderTitle}>{title}</span>}
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <span className="small muted">{meta}</span>
        <span className="small muted">
          Sledovacie číslo: {d.tracking_number ? <span className={s.tracking}>{d.tracking_number}</span> : '—'}
        </span>
        {d.status === 'returned' && <span className="small muted">Peniaze boli vrátené na kartu.</span>}
      </div>
      <div>
        {d.status === 'draft'
          ? <span className="small muted">{role === 'buyer' ? 'Objednávka čaká na zaplatenie.' : 'Kupujúci ešte nezaplatil.'}</span>
          : <StatusTracker status={d.status} />}
      </div>
      <div className={s.orderRight}>
        <span className="price">{formatPrice(d.value + d.shipping_price, true)}</span>
        {role === 'buyer' && d.status === 'draft' && item && !item.is_sold
          ? <ButtonLink to={`/objednavka/${item.id}`} size="sm">Dokončiť platbu</ButtonLink>
          : role === 'seller'
            ? <span className="small muted">Tvoj zisk {formatPrice(d.value, true)}</span>
            : null}
      </div>
    </article>
  )
}

export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const role: Role = params.get('role') === 'seller' ? 'seller' : 'buyer'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, error, loading, reload } = useAsync(() => loadOrders(role, page), [role, page])

  return (
    <div className="page">
      <div className="row between wrap">
        <h1>Objednávky</h1>
        <Tabs<Role>
          label="Typ objednávok"
          value={role}
          onChange={r => setParams({ role: r })}
          options={[{ value: 'buyer', label: 'Nákupy' }, { value: 'seller', label: 'Predaje' }]}
        />
      </div>

      {error && <Alert onRetry={reload}>{error.message}</Alert>}
      {loading && !data && <Spinner />}
      {data && data.rows.length === 0 && (
        <EmptyState title={role === 'buyer' ? 'Zatiaľ si nič nekúpil' : 'Zatiaľ nemáš žiadne predaje'}>
          <ButtonLink to={role === 'buyer' ? '/' : '/pridat'} variant="outline">
            {role === 'buyer' ? 'Prezrieť katalóg' : 'Pridať inzerát'}
          </ButtonLink>
        </EmptyState>
      )}
      {data && data.rows.length > 0 && (
        <div className="stack" style={{ opacity: loading ? 0.6 : 1 }}>
          {data.rows.map(row => <OrderCard key={row.delivery.id} row={row} role={role} />)}
        </div>
      )}
      {data && <Pagination page={data.page} pages={data.pages} onChange={p => setParams({ role, page: String(p) })} />}
    </div>
  )
}
