import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { paymentsApi, userApi } from '../api'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { Alert, Avatar, Badge, Button, EmptyState, Pagination, Spinner, TextField } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { PAYOUT_STATUS, formatDate, formatIban, formatPrice, initials, isValidIban, normalizeIban } from '../lib/format'
import s from './pages.module.css'

function IbanForm() {
  const { user, setUser } = useAuth()
  const [value, setValue] = useState(user?.iban ? formatIban(user.iban) : '')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const iban = normalizeIban(value)
    setSaved(false)
    if (!isValidIban(iban)) return setError('Neplatný IBAN. Príklad: SK89 7500 0000 0000 1234 5671')
    setError('')
    setSaving(true)
    try {
      const updated = await userApi.updateIban(iban)
      setUser(updated)
      setValue(formatIban(iban))
      setSaved(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.fieldErrors.iban ?? err.message : 'IBAN sa nepodarilo uložiť.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <div className="stack" style={{ gap: 4 }}>
        <h3>Bankový účet na výplaty</h3>
        <p className="small muted">
          Na tento IBAN ti pošleme peniaze, keď kupujúci prevezme tovar. Zmena sa prejaví aj vo všetkých čakajúcich výplatách.
        </p>
      </div>
      {!user?.iban && <Alert tone="info">Bez IBAN nemôžeš pridávať inzeráty.</Alert>}
      <div className={s.ibanForm}>
        <TextField label="IBAN" value={value} onChange={e => setValue(e.target.value)} error={error} placeholder="SK89 7500 0000 0000 1234 5671" autoComplete="off" />
        <Button type="submit" variant="secondary" disabled={saving}>{saving ? 'Ukladám…' : 'Uložiť IBAN'}</Button>
      </div>
      {saved && <Alert tone="info">IBAN bol uložený.</Alert>}
    </form>
  )
}

function Payouts() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, error, loading, reload } = useAsync(() => paymentsApi.payouts(page, 10), [page])

  if (loading && !data) return <Spinner />
  if (error) return <Alert onRetry={reload}>{error.message}</Alert>
  if (!data || data.payouts.length === 0) {
    return <EmptyState title="Zatiaľ žiadne výplaty"><p>Výplata vznikne, keď kupujúci prevezme tvoj tovar.</p></EmptyState>
  }

  // Súčty počítame z načítanej strany – pri jednej strane sú to všetky výplaty.
  const pending = data.payouts.filter(p => p.status === 'pending').reduce((sum, p) => sum + p.amount, 0)
  const paid = data.payouts.filter(p => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0)

  return (
    <>
      {data.pages === 1 && (
        <div className={s.statGrid}>
          <div className={`${s.stat} ${s.statDark}`}><strong>{formatPrice(pending)}</strong><span>Čaká na výplatu</span></div>
          <div className={s.stat}><strong>{formatPrice(paid)}</strong><span>Vyplatené</span></div>
          <div className={s.stat}><strong>{data.total}</strong><span>Výplaty spolu</span></div>
        </div>
      )}
      <div className={s.table}>
        <div className={s.tableScroll}>
          <table>
            <thead>
              <tr><th>Výplata</th><th>IBAN</th><th>Dátum výplaty</th><th>Stav</th><th style={{ textAlign: 'right' }}>Suma</th></tr>
            </thead>
            <tbody>
              {data.payouts.map(p => {
                const st = PAYOUT_STATUS[p.status]
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>Za predaný tovar</div>
                      <div className="small muted">Vytvorená {formatDate(p.createdAt)}</div>
                    </td>
                    <td className="small">{p.iban ? formatIban(p.iban) : <span className="muted">chýba IBAN</span>}</td>
                    <td className="small">{formatDate(p.paidAt)}</td>
                    <td><Badge tone={st.tone}>{st.label}</Badge></td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--green)' }}>{formatPrice(p.amount, true)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      <Pagination page={data.page} pages={data.pages} onChange={p => setParams({ page: String(p) })} />
    </>
  )
}

export function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  if (!user) return null

  return (
    <div className="page">
      <div className={s.columns} style={{ gridTemplateColumns: '380px minmax(0, 1fr)' }}>
        <aside className="stack" style={{ gap: 24 }}>
          <section className={`panel ${s.profileCard}`}>
            <Avatar text={initials(user.username)} size={88} />
            <div>
              <h3>{user.username}</h3>
              <p className="small muted">{user.email}</p>
            </div>
            <dl className={s.kv}>
              <div><dt>Mesto</dt><dd>{user.city}</dd></div>
              <div><dt>Krajina</dt><dd>{user.country}</dd></div>
              <div><dt>IBAN</dt><dd>{user.iban ? formatIban(user.iban) : '—'}</dd></div>
            </dl>
            <Button variant="outline" full onClick={() => { logout(); navigate('/') }}>Odhlásiť sa</Button>
          </section>
        </aside>

        <div className="stack" style={{ gap: 24 }}>
          <h1>Výplaty</h1>
          <IbanForm />
          <h2>História výplat</h2>
          <Payouts />
        </div>
      </div>
    </div>
  )
}
