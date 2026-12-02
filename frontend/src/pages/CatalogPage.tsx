import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { itemsApi } from '../api'
import type { ItemCategory } from '../api/types'
import { ItemCard, ItemGrid } from '../components/ItemCard'
import { Alert, Button, Chip, EmptyState, Pagination, Spinner, TextField } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { CATEGORIES, CATEGORY_LABELS, pluralInzerat } from '../lib/format'
import s from './pages.module.css'

const PAGE_SIZE = 9

function toNumber(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

// Formulár ceny drží rozpísané hodnoty lokálne; pri zmene URL sa vytvorí nanovo (key).
function PriceFilter({ min, max, onApply }: { min?: number; max?: number; onApply: (min?: number, max?: number) => void }) {
  const [minInput, setMinInput] = useState(min?.toString() ?? '')
  const [maxInput, setMaxInput] = useState(max?.toString() ?? '')
  const [error, setError] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const from = toNumber(minInput)
    const to = toNumber(maxInput)
    if ((minInput && from === undefined) || (maxInput && to === undefined)) return setError('Zadaj kladné číslo.')
    if (from !== undefined && to !== undefined && from > to) return setError('Cena „od“ je vyššia ako „do“.')
    setError('')
    onApply(from, to)
  }

  return (
    <form className={s.filterGroup} onSubmit={submit}>
      <span className="caption">Cena (€)</span>
      <div className={s.priceRow}>
        <TextField label="Od" type="number" min={0} inputMode="decimal" value={minInput} onChange={e => setMinInput(e.target.value)} placeholder="0" />
        <TextField label="Do" type="number" min={0} inputMode="decimal" value={maxInput} onChange={e => setMaxInput(e.target.value)} placeholder="∞" />
      </div>
      {error && <span className="small" style={{ color: 'var(--coral-dark)' }}>{error}</span>}
      <Button type="submit" variant="secondary" full>Použiť filtre</Button>
    </form>
  )
}

// Katalóg: všetky filtre žijú v URL (?category=&search=&min_price=&max_price=&page=),
// takže sa dajú zdieľať a fungujú tlačidlá späť/vpred.
export function CatalogPage() {
  const [params, setParams] = useSearchParams()
  const category = (CATEGORIES as string[]).includes(params.get('category') ?? '') ? (params.get('category') as ItemCategory) : undefined
  const search = params.get('search')?.trim() || undefined
  const minPrice = toNumber(params.get('min_price'))
  const maxPrice = toNumber(params.get('max_price'))
  const page = Math.max(1, toNumber(params.get('page')) ?? 1)

  const { data, error, loading, reload } = useAsync(
    () => itemsApi.list({ page, size: PAGE_SIZE, category, search, min_price: minPrice, max_price: maxPrice }),
    [page, category, search, minPrice, maxPrice],
  )

  function update(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === '') next.delete(key)
      else next.set(key, value)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  function clearFilters() {
    setParams(search ? { search } : {})
  }

  const title = search ? `Výsledky pre „${search}“` : category ? CATEGORY_LABELS[category] : 'Všetky inzeráty'
  const priceInfo = minPrice !== undefined || maxPrice !== undefined ? ` · cena ${minPrice ?? 0} – ${maxPrice ?? '∞'} €` : ''

  return (
    <>
      <section className={s.hero}>
        <div className={s.heroInner}>
          <h1 className="display">Veci s príbehom, ceny s rozumom.</h1>
          <p>Kupuj a predávaj z druhej ruky. Platba cez Stripe, doručenie do Packeta Z-BOXu.</p>
          <div className={s.chips}>
            <Chip active={!category} onClick={() => update({ category: undefined })}>Všetko</Chip>
            {CATEGORIES.map(c => (
              <Chip key={c} active={category === c} onClick={() => update({ category: c })}>{CATEGORY_LABELS[c]}</Chip>
            ))}
          </div>
        </div>
      </section>

      <div className={`page ${s.catalog}`}>
        <aside className={`panel ${s.filters}`} aria-label="Filtre">
          <h3>Filtre</h3>
          <fieldset className={s.filterGroup}>
            <legend className="caption">Kategória</legend>
            {[undefined, ...CATEGORIES].map(c => (
              <label key={c ?? 'all'} className={s.check}>
                <input type="radio" name="category" checked={category === c} onChange={() => update({ category: c })} />
                {c ? CATEGORY_LABELS[c] : 'Všetky kategórie'}
              </label>
            ))}
          </fieldset>
          <PriceFilter
            key={`${minPrice}-${maxPrice}`}
            min={minPrice}
            max={maxPrice}
            onApply={(min, max) => update({ min_price: min?.toString(), max_price: max?.toString() })}
          />
          <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={clearFilters}>Zrušiť filtre</button>
        </aside>

        <section className={s.results} aria-live="polite">
          <div className="row between wrap">
            <div>
              <h2>{title}</h2>
              <p className="small muted">{data ? `${data.total} ${pluralInzerat(data.total)}${priceInfo}` : ' '}</p>
            </div>
            <span className={s.sortPill}>Zoradené: Najnovšie</span>
          </div>

          {error && <Alert onRetry={reload}>{error.message}</Alert>}
          {loading && !data && <Spinner />}
          {data && data.items.length === 0 && (
            <EmptyState title="Nič sme nenašli">
              <p>Skús zmeniť filtre alebo hľadaný výraz.</p>
              <Button variant="outline" onClick={clearFilters}>Zrušiť filtre</Button>
            </EmptyState>
          )}
          {data && data.items.length > 0 && (
            <div style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
              <ItemGrid>{data.items.map(item => <ItemCard key={item.id} item={item} />)}</ItemGrid>
            </div>
          )}
          {data && <Pagination page={data.page} pages={data.pages} onChange={p => update({ page: String(p) })} />}
        </section>
      </div>
    </>
  )
}
