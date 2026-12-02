import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { Alert, Button, Tabs, TextField } from '../components/ui'
import { safeNext, validateAuth } from '../lib/validation'
import type { AuthErrors, AuthMode } from '../lib/validation'
import s from './pages.module.css'

type Mode = AuthMode
type Errors = AuthErrors

export function AuthPage({ mode }: { mode: Mode }) {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))

  const [values, setValues] = useState({ name: '', email: '', password: '', city: '', country: 'Slovensko' })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={next} replace />

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) => setValues(v => ({ ...v, [key]: e.target.value }))

  function switchMode(target: Mode) {
    setErrors({})
    setFormError('')
    const query = params.get('next') ? `?next=${encodeURIComponent(next)}` : ''
    navigate(`${target === 'login' ? '/prihlasenie' : '/registracia'}${query}`)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const found = validateAuth(mode, values)
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      if (mode === 'login') {
        await login(values.email.trim(), values.password)
      } else {
        await register({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          city: values.city.trim(),
          country: values.country.trim(),
        })
      }
      navigate(next, { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors as Errors)
        setFormError(err.message)
      } else {
        setFormError('Niečo sa pokazilo.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const isLogin = mode === 'login'

  return (
    <div className={s.auth}>
      <section className={s.authBrand}>
        <h1 className="display">Daj veciam druhý život.</h1>
        <p>Predávaj, čo už nepotrebuješ, a nakupuj výhodne. Bez stretávania — platba online, doručenie do Z-BOXu.</p>
        <div className={s.stats}>
          <div><strong>Stripe</strong><span>bezpečné platby</span></div>
          <div><strong>Packeta</strong><span>doručenie na Slovensku</span></div>
          <div><strong>0 €</strong><span>za pridanie inzerátu</span></div>
        </div>
      </section>

      <div className={s.authArea}>
        <form className={s.authCard} onSubmit={submit} noValidate>
          <div className={s.authTabs}>
            <Tabs<Mode>
              label="Prihlásenie alebo registrácia"
              value={mode}
              onChange={switchMode}
              options={[{ value: 'register', label: 'Registrácia' }, { value: 'login', label: 'Prihlásenie' }]}
            />
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <h2>{isLogin ? 'Vitaj späť' : 'Vytvor si účet'}</h2>
            <p className="small muted">{isLogin ? 'Prihlás sa e-mailom a heslom.' : 'Zaberie to menej ako minútu.'}</p>
          </div>

          {formError && <Alert>{formError}</Alert>}

          <div className="stack">
            {!isLogin && (
              <TextField label="Meno a priezvisko" autoComplete="name" value={values.name} onChange={set('name')} error={errors.name} />
            )}
            <TextField label="E-mail" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
            <TextField
              label="Heslo"
              type="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              value={values.password}
              onChange={set('password')}
              error={errors.password}
              hint={isLogin ? undefined : 'Aspoň 8 znakov.'}
            />
            {!isLogin && (
              <div className={s.twoCols}>
                <TextField label="Mesto" autoComplete="address-level2" value={values.city} onChange={set('city')} error={errors.city} />
                <TextField label="Krajina" autoComplete="country-name" value={values.country} onChange={set('country')} error={errors.country} />
              </div>
            )}
          </div>

          <Button type="submit" variant="secondary" full disabled={submitting}>
            {submitting ? 'Chvíľu strpenia…' : isLogin ? 'Prihlásiť sa' : 'Zaregistrovať sa'}
          </Button>
          <p className="small muted" style={{ textAlign: 'center' }}>
            {isLogin ? 'Ešte nemáš účet? ' : 'Už máš účet? '}
            <Link className="link" to={`${isLogin ? '/registracia' : '/prihlasenie'}${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>
              {isLogin ? 'Zaregistruj sa' : 'Prihlás sa'}
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
