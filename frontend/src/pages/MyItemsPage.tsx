import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { itemsApi } from '../api'
import { ApiError } from '../api/client'
import type { Item } from '../api/types'
import { Alert, Badge, ButtonLink, EmptyState, Pagination, PhotoPlaceholder, Spinner, Tabs } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { CATEGORY_LABELS, ITEM_STATUS, WEIGHT_LABELS, formatDate, formatPrice } from '../lib/format'
import s from './pages.module.css'

type Filter = 'all' | 'active' | 'sold'
const IS_SOLD: Record<Filter, boolean | undefined> = { all: undefined, active: false, sold: true }

function statusOf(item: Item) {
  return item.is_sold ? { label: 'Predaný', tone: 'dark' as const } : ITEM_STATUS[item.status]
}

// Počty pre štatistiky: API vracia `total`, takže stačí size=1.
async function loadCounts() {
  const [all, active, sold] = await Promise.all([
    itemsApi.mine({ size: 1 }),
    itemsApi.mine({ size: 1, is_sold: false }),
    itemsApi.mine({ size: 1, is_sold: true }),
  ])
  return { all: all.total, active: active.total, sold: sold.total }
}

export function MyItemsPage() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const filter: Filter = (['active', 'sold'] as const).find(f => f === params.get('filter')) ?? 'all'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [notice] = useState<string | undefined>((location.state as { notice?: string } | null)?.notice)
  const [actionError, setActionError] = useState('')

  const list = useAsync(() => itemsApi.mine({ page, size: 10, is_sold: IS_SOLD[filter] }), [page, filter])
  const counts = useAsync(loadCounts, [])

  async function remove(item: Item) {
    if (!confirm(`Naozaj zmazať inzerát „${item.title}“?`)) return
    setActionError('')
    try {
      await itemsApi.remove(item.id)
      list.reload()
      counts.reload()
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : 'Inzerát sa nepodarilo zmazať.')
    }
  }

  const rejected = list.data?.items.filter(i => i.status === 'rejected' && !i.is_sold) ?? []

  return (
    <div className="page">
      <div className="row between wrap">
        <div>
          <h1>Moje inzeráty</h1>
          <p className="small muted">Nové inzeráty sú v katalógu až po schválení administrátorom.</p>
        </div>
        <ButtonLink to="/pridat">+ Pridať inzerát</ButtonLink>
      </div>

      {notice && <Alert tone="info">{notice}</Alert>}
      {actionError && <Alert>{actionError}</Alert>}

      <div className={s.statGrid}>
        <div className={s.stat}><strong>{counts.data?.all ?? '–'}</strong><span>Všetky inzeráty</span></div>
        <div className={s.stat}><strong>{counts.data?.active ?? '–'}</strong><span>Na predaj</span></div>
        <div className={s.stat}><strong style={{ color: 'var(--coral)' }}>{counts.data?.sold ?? '–'}</strong><span>Predané</span></div>
      </div>

      <div>
        <Tabs<Filter>
          label="Filter inzerátov"
          value={filter}
          onChange={f => setParams(f === 'all' ? {} : { filter: f })}
          options={[{ value: 'all', label: 'Všetky' }, { value: 'active', label: 'Na predaj' }, { value: 'sold', label: 'Predané' }]}
        />
      </div>

      {list.error && <Alert onRetry={list.reload}>{list.error.message}</Alert>}
      {list.loading && !list.data && <Spinner />}
      {list.data && list.data.items.length === 0 && (
        <EmptyState title="Žiadne inzeráty">
          <p>Pridaj prvý inzerát – zaberie to pár minút.</p>
          <ButtonLink to="/pridat" variant="outline">Pridať inzerát</ButtonLink>
        </EmptyState>
      )}
      {list.data && list.data.items.length > 0 && (
        <div className={s.table}>
          <div className={s.tableScroll}>
            <table>
              <thead>
                <tr><th>Inzerát</th><th>Cena</th><th>Stav</th><th>Pridané</th><th>Akcie</th></tr>
              </thead>
              <tbody>
                {list.data.items.map(item => {
                  const st = statusOf(item)
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className={s.itemCell}>
                          <div className={s.itemThumb}>
                            {item.images[0] ? <img src={item.images[0].image_url} alt="" /> : <PhotoPlaceholder seed={item.id} iconSize={24} />}
                          </div>
                          <div>
                            {/* Verejný detail existuje iba pre schválené inzeráty. */}
                            {item.status === 'accepted'
                              ? <Link to={`/inzerat/${item.id}`} style={{ fontWeight: 600 }}>{item.title}</Link>
                              : <span style={{ fontWeight: 600 }}>{item.title}</span>}
                            <div className="small muted">{CATEGORY_LABELS[item.category]} · {WEIGHT_LABELS[item.weight]}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--green)' }}>{formatPrice(item.price)}</td>
                      <td><Badge tone={st.tone}>{st.label}</Badge></td>
                      <td className="small muted">{formatDate(item.createdAt)}</td>
                      <td>
                        <div className={s.actions}>
                          {item.is_sold ? (
                            <button type="button" className={s.actionLink} onClick={() => navigate('/objednavky?role=seller')}>Detail objednávky</button>
                          ) : (
                            <>
                              {item.status !== 'pending' && <Link to={`/upravit/${item.id}`} className={s.actionLink}>Upraviť</Link>}
                              <button type="button" className={`${s.actionLink} ${s.actionDanger}`} onClick={() => remove(item)}>Zmazať</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {list.data && (
        <Pagination
          page={list.data.page}
          pages={list.data.pages}
          onChange={p => setParams(filter === 'all' ? { page: String(p) } : { filter, page: String(p) })}
        />
      )}
      {rejected.length > 0 && (
        <Alert>
          {rejected.length === 1 ? `Inzerát „${rejected[0].title}“ bol zamietnutý.` : `${rejected.length} inzeráty boli zamietnuté.`}{' '}
          Zamietnuté inzeráty sa v katalógu nezobrazujú – uprav popis alebo fotky a inzerát sa znova odošle na schválenie.
        </Alert>
      )}
    </div>
  )
}
