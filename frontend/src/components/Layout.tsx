import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { initials } from '../lib/format'
import { Icon } from './Icon'
import { Avatar, ButtonLink } from './ui'
import s from './Layout.module.css'

function Logo() {
  return <Link to="/" className={s.logo}>Baracholka<span>.sk</span></Link>
}

// Pole sa inicializuje z URL; Header ho pri zmene URL vytvorí nanovo (key={current}).
function SearchBox({ initial }: { initial: string }) {
  const navigate = useNavigate()
  const [value, setValue] = useState(initial)

  function submit(e: FormEvent) {
    e.preventDefault()
    const q = value.trim()
    navigate(q ? `/?search=${encodeURIComponent(q)}` : '/')
  }

  return (
    <form className={s.search} role="search" onSubmit={submit}>
      <Icon name="search" />
      <label htmlFor="header-search" className="sr-only">Hľadať inzeráty</label>
      <input
        id="header-search"
        type="search"
        placeholder="Hľadať bicykel, iPhone, gauč…"
        value={value}
        onChange={e => setValue(e.target.value)}
      />
    </form>
  )
}

function Header() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const currentSearch = pathname === '/' ? params.get('search') ?? '' : ''
  const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? `${s.navLink} ${s.navLinkActive}` : s.navLink)

  return (
    <header className={s.header}>
      <div className={s.headerInner}>
        <Logo />
        <SearchBox key={currentSearch} initial={currentSearch} />
        <nav className={s.nav} aria-label="Hlavná navigácia">
          {user ? (
            <>
              <NavLink to="/moje-inzeraty" className={navClass}>Moje inzeráty</NavLink>
              <NavLink to="/objednavky" className={navClass}>Objednávky</NavLink>
              <ButtonLink to="/pridat">+ Pridať inzerát</ButtonLink>
              <Link to="/profil" aria-label={`Profil: ${user.username}`} title={user.username}>
                <Avatar text={initials(user.username)} />
              </Link>
            </>
          ) : (
            <>
              <NavLink to="/prihlasenie" className={navClass}>Prihlásiť sa</NavLink>
              <ButtonLink to="/pridat">+ Pridať inzerát</ButtonLink>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className={s.footer}>
      <div className={s.footerInner}>
        <div className={s.footerBrand}>
          <Logo />
          <p>Bazár pre veci, ktoré si zaslúžia druhú šancu.</p>
        </div>
        <div className={s.footerCols}>
          <div className={s.footerCol}>
            <span className="caption">Nakupovanie</span>
            <Link to="/">Katalóg</Link>
            <Link to="/objednavky">Moje objednávky</Link>
          </div>
          <div className={s.footerCol}>
            <span className="caption">Predaj</span>
            <Link to="/pridat">Pridať inzerát</Link>
            <Link to="/profil">Výplaty</Link>
          </div>
          <div className={s.footerCol}>
            <span className="caption">Bezpečnosť</span>
            <span>Platby cez Stripe</span>
            <span>Doručenie Packeta</span>
          </div>
        </div>
      </div>
    </footer>
  )
}

export function Layout() {
  const { pathname } = useLocation()
  useEffect(() => window.scrollTo(0, 0), [pathname])

  return (
    <div className={s.app}>
      <Header />
      <main className={s.main}>
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
