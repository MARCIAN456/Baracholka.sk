import { useState } from 'react'
import type { FormEvent } from 'react'
import { useParams } from 'react-router'
import { deliveryApi, itemsApi, paymentsApi } from '../api'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { Icon } from '../components/Icon'
import { Alert, Button, ButtonLink, EmptyState, OptionCard, PhotoPlaceholder, Spinner, TextField } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { WEIGHT_LABELS, formatPrice } from '../lib/format'
import { PICKUP_POINTS, SHIPPING_PRICES } from '../lib/shipping'
import { PHONE_RE, normalizePhone } from '../lib/validation'
import s from './pages.module.css'

type Errors = Partial<Record<'username' | 'phone' | 'addressId', string>>

// Objednávka: 1) POST /delivery/create-delivery  2) POST /payments/create-checkout-session  3) presmerovanie na Stripe.
export function CheckoutPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const { data: item, error, loading, reload } = useAsync(() => itemsApi.get(id), [id])

  const [name, setName] = useState(user?.username ?? '')
  const [phone, setPhone] = useState('')
  const [point, setPoint] = useState(PICKUP_POINTS[0].id)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [shipping, setShipping] = useState<number | null>(null)

  if (loading && !item) return <div className="page"><Spinner /></div>
  if (error?.status === 404 || error?.status === 422) {
    return <div className="page"><EmptyState title="Inzerát sa nenašiel"><ButtonLink to="/" variant="outline">Späť do katalógu</ButtonLink></EmptyState></div>
  }
  if (error || !item) return <div className="page"><Alert onRetry={reload}>{error?.message ?? 'Niečo sa pokazilo.'}</Alert></div>

  const blocked =
    item.user_id === user?.id ? 'Vlastný inzerát si nemôžeš kúpiť.'
      : item.is_sold ? 'Tento tovar už je predaný.'
        : item.status !== 'accepted' ? 'Inzerát zatiaľ nie je schválený.'
          : null

  const shippingPrice = shipping ?? SHIPPING_PRICES[item.weight]
  const total = item.price + shippingPrice

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!item) return
    const found: Errors = {}
    const cleanName = name.trim()
    const cleanPhone = normalizePhone(phone)
    if (!cleanName) found.username = 'Zadaj meno príjemcu.'
    else if (cleanName.length > 100) found.username = 'Meno je príliš dlhé.'
    if (!PHONE_RE.test(cleanPhone)) found.phone = 'Zadaj telefón v tvare +421900123456.'
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      const delivery = await deliveryApi.create(item.id, { username: cleanName, phone: cleanPhone, addressId: point })
      setShipping(delivery.shipping_price)
      const session = await paymentsApi.checkout(item.id)
      window.location.assign(session.checkout_url)
    } catch (err) {
      setSubmitting(false)
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors as Errors)
        setFormError(err.message)
      } else setFormError('Niečo sa pokazilo.')
    }
  }

  return (
    <form className="page" onSubmit={submit} noValidate>
      <ol className={s.stepper} aria-label="Kroky objednávky">
        <li className={s.stepActive} aria-current="step"><span className={s.stepDot}>1</span>Doručenie</li>
        <li aria-hidden="true"><span className={s.stepLine} /></li>
        <li><span className={s.stepDot}>2</span>Platba</li>
        <li aria-hidden="true"><span className={s.stepLine} /></li>
        <li><span className={s.stepDot}>3</span>Hotovo</li>
      </ol>
      <h1>Kam ti to máme poslať?</h1>

      {blocked && <Alert>{blocked}</Alert>}
      {formError && <Alert>{formError}</Alert>}

      <fieldset disabled={!!blocked || submitting} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <div className={`${s.columns} ${s.columnsWide}`}>
          <div className="stack" style={{ gap: 24 }}>
            <section className="panel" style={{ gap: 18 }}>
              <h3>Príjemca</h3>
              <div className={s.twoCols}>
                <TextField label="Meno príjemcu" autoComplete="name" value={name} onChange={e => setName(e.target.value)} error={errors.username} />
                <TextField label="Telefón" type="tel" autoComplete="tel" placeholder="+421 900 123 456" value={phone} onChange={e => setPhone(e.target.value)} error={errors.phone} />
              </div>
              <TextField label="E-mail (z tvojho účtu)" value={user?.email ?? ''} readOnly />
            </section>

            <section className="panel" aria-labelledby="pickup-title">
              <h3 id="pickup-title">Výdajné miesto Packeta</h3>
              {PICKUP_POINTS.map(p => (
                <OptionCard
                  key={p.id}
                  name="pickup"
                  value={p.id}
                  checked={point === p.id}
                  onChange={setPoint}
                  title={p.name}
                  description={`ID ${p.id} · ${p.detail}`}
                  aside={<span style={{ color: 'var(--green)', fontWeight: 500 }}>{formatPrice(shippingPrice, true)}</span>}
                />
              ))}
              {errors.addressId && <span className="small" style={{ color: 'var(--coral-dark)' }}>{errors.addressId}</span>}
            </section>
          </div>

          <aside className={`panel ${s.side}`} aria-label="Súhrn objednávky">
            <h3>Súhrn objednávky</h3>
            <div className={s.summaryItem}>
              <div className={s.thumbSmall}>
                {item.images[0] ? <img src={item.images[0].image_url} alt="" /> : <PhotoPlaceholder seed={item.id} iconSize={28} />}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{item.title}</div>
                <div className="small muted">Predajca: {item.owner.username} · {item.owner.city}</div>
              </div>
            </div>
            <hr className={s.divider} />
            <div className="row between"><span className="muted">Cena tovaru</span><span>{formatPrice(item.price, true)}</span></div>
            <div className="row between"><span className="muted">Doprava Packeta ({WEIGHT_LABELS[item.weight]})</span><span>{formatPrice(shippingPrice, true)}</span></div>
            <hr className={s.divider} />
            <div className="row between"><h3>Spolu</h3><span className="price">{formatPrice(total, true)}</span></div>
            <Button type="submit" full disabled={!!blocked || submitting}>
              {submitting ? 'Presmerúvam na Stripe…' : 'Zaplatiť cez Stripe'}
            </Button>
            <div className={s.secure}>
              <Icon name="lock" size={18} />
              <span>Peniaze držíme, kým ti balík nepríde. Pri vrátení ich automaticky vrátime.</span>
            </div>
          </aside>
        </div>
      </fieldset>
    </form>
  )
}
