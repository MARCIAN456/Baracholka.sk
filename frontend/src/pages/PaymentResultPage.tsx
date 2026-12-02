import { Icon } from '../components/Icon'
import { ButtonLink } from '../components/ui'
import s from './pages.module.css'

// Stripe presmeruje sem cez success_url / cancel_url = {PUBLIC_API_URL}/api/v1/payments/success|cancel.
// Stav platby potvrdí backendu webhook, nie táto stránka.
export function PaymentResultPage({ result }: { result: 'success' | 'cancel' }) {
  const ok = result === 'success'
  return (
    <div className="page">
      <section className={`panel ${s.result}`}>
        <div className={`${s.resultIcon} ${ok ? s.resultOk : s.resultCancel}`}>
          <Icon name={ok ? 'check' : 'x'} size={36} strokeWidth={2.5} />
        </div>
        <h1>{ok ? 'Ďakujeme, platba prebehla!' : 'Platba bola zrušená'}</h1>
        <p className="muted">
          {ok
            ? 'Peniaze držíme, kým ti balík nepríde. Sledovacie číslo Packeta nájdeš v objednávkach o pár sekúnd.'
            : 'Nič sme ti nestrhli. Objednávku môžeš kedykoľvek dokončiť z prehľadu objednávok.'}
        </p>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <ButtonLink to="/objednavky" variant="secondary">Moje objednávky</ButtonLink>
          <ButtonLink to="/" variant="outline">Späť do katalógu</ButtonLink>
        </div>
      </section>
    </div>
  )
}
