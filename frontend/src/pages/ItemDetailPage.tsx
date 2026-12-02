import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { itemsApi } from '../api'
import { useAuth } from '../auth/useAuth'
import { Icon } from '../components/Icon'
import { ItemCard, ItemGrid } from '../components/ItemCard'
import { Alert, Avatar, Badge, ButtonLink, EmptyState, PhotoPlaceholder, Spinner } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { CATEGORY_LABELS, ITEM_STATUS, WEIGHT_LABELS, formatDate, formatPrice, initials } from '../lib/format'
import { SHIPPING_PRICES } from '../lib/shipping'
import s from './pages.module.css'

export function ItemDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  // Vybraná fotka patrí ku konkrétnemu inzerátu – pri prechode na iný inzerát začíname od prvej.
  const [selected, setSelected] = useState({ id, index: 0 })
  const photoIndex = selected.id === id ? selected.index : 0
  const setPhotoIndex = (index: number) => setSelected({ id, index })

  const { data: item, error, loading, reload } = useAsync(() => itemsApi.get(id), [id])

  // Podobné inzeráty z rovnakej kategórie (bez aktuálneho).
  const { data: similar } = useAsync(
    () => (item ? itemsApi.list({ category: item.category, size: 5 }) : Promise.resolve(undefined)),
    [item?.id, item?.category],
  )

  if (loading && !item) return <div className="page"><Spinner /></div>
  if (error?.status === 404 || error?.status === 422) {
    return (
      <div className="page">
        <EmptyState title="Inzerát sa nenašiel">
          <p>Možno bol zmazaný alebo predaný.</p>
          <ButtonLink to="/" variant="outline">Späť do katalógu</ButtonLink>
        </EmptyState>
      </div>
    )
  }
  if (error || !item) return <div className="page"><Alert onRetry={reload}>{error?.message ?? 'Niečo sa pokazilo.'}</Alert></div>

  const isOwner = user?.id === item.user_id
  const photo = item.images[photoIndex]?.image_url
  const similarItems = (similar?.items ?? []).filter(i => i.id !== item.id).slice(0, 4)

  return (
    <div className="page">
      <nav className={s.breadcrumb} aria-label="Navigácia">
        <Link to="/">Katalóg</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/?category=${item.category}`}>{CATEGORY_LABELS[item.category]}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{item.title}</span>
      </nav>

      <div className={s.detail}>
        <div className={s.gallery}>
          <div className={s.mainPhoto}>
            {photo ? <img src={photo} alt={item.title} /> : <PhotoPlaceholder seed={item.id} iconSize={96} />}
          </div>
          {item.images.length > 1 && (
            <div className={s.thumbs}>
              {item.images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  className={`${s.thumb} ${i === photoIndex ? s.thumbActive : ''}`}
                  onClick={() => setPhotoIndex(i)}
                  aria-label={`Fotka ${i + 1}`}
                  aria-pressed={i === photoIndex}
                >
                  <img src={img.image_url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={s.info}>
          <div className="row wrap" style={{ gap: 8 }}>
            <Badge tone="green">{CATEGORY_LABELS[item.category]}</Badge>
            <Badge>{WEIGHT_LABELS[item.weight]}</Badge>
            {item.is_sold && <Badge tone="dark">Predané</Badge>}
            {!item.is_sold && item.status !== 'accepted' && <Badge tone={ITEM_STATUS[item.status].tone}>{ITEM_STATUS[item.status].label}</Badge>}
          </div>
          <h1>{item.title}</h1>
          <div className={s.priceLine}>
            <span className="display">{formatPrice(item.price)}</span>
            <span className="small muted">+ doprava Packeta {formatPrice(SHIPPING_PRICES[item.weight], true)}</span>
          </div>

          <div className="panel" style={{ padding: 24, gap: 14 }}>
            {isOwner ? (
              <>
                <Alert tone="info">Toto je tvoj inzerát.{item.status === 'pending' && ' Čaká na schválenie administrátorom.'}</Alert>
                {!item.is_sold && <ButtonLink to={`/upravit/${item.id}`} variant="secondary" full>Upraviť inzerát</ButtonLink>}
              </>
            ) : item.is_sold ? (
              <Alert tone="info">Tento tovar už je predaný.</Alert>
            ) : item.status !== 'accepted' ? (
              <Alert tone="info">Inzerát zatiaľ nie je schválený, nedá sa kúpiť.</Alert>
            ) : (
              <ButtonLink to={`/objednavka/${item.id}`} full>Kúpiť s doručením</ButtonLink>
            )}
            <ul className={s.perks}>
              <li><Icon name="checkCircle" size={18} /> Bezpečná platba kartou cez Stripe</li>
              <li><Icon name="checkCircle" size={18} /> Doručenie do výdajného miesta alebo Z-BOXu Packeta</li>
              <li><Icon name="checkCircle" size={18} /> Peniaze dostane predajca až po doručení</li>
            </ul>
          </div>

          <section className="stack" style={{ gap: 10 }}>
            <h3>Popis</h3>
            <p className={s.description}>{item.description || 'Bez popisu.'}</p>
          </section>

          <dl className={s.metaList}>
            <div><dt className="caption">Pridané</dt><dd>{formatDate(item.createdAt)}</dd></div>
            <div><dt className="caption">Hmotnosť</dt><dd>{WEIGHT_LABELS[item.weight]}</dd></div>
            <div><dt className="caption">Kategória</dt><dd>{CATEGORY_LABELS[item.category]}</dd></div>
          </dl>

          <div className={`panel ${s.seller}`}>
            <Avatar text={initials(item.owner.username)} size={52} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{item.owner.username}</div>
              <div className="small muted"><Icon name="pin" size={14} /> {item.owner.city}, {item.owner.country}</div>
            </div>
          </div>
        </div>
      </div>

      {similarItems.length > 0 && (
        <section className="stack" style={{ gap: 20, paddingTop: 24 }}>
          <h2>Podobné inzeráty</h2>
          <ItemGrid columns={4}>{similarItems.map(i => <ItemCard key={i.id} item={i} />)}</ItemGrid>
        </section>
      )}
    </div>
  )
}
