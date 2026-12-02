// Základné UI komponenty podľa stránky „Components“ v Figma.
import { useId } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { Link } from 'react-router'
import type { LinkProps } from 'react-router'
import { pageNumbers, placeholderTone } from '../lib/format'
import type { BadgeTone } from '../lib/format'
import { Icon } from './Icon'
import s from './ui.module.css'

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ')

/* ---------- Button ---------- */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'

interface ButtonStyleProps {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  full?: boolean
}

const buttonClass = ({ variant = 'primary', size = 'md', full }: ButtonStyleProps, extra?: string) =>
  cx(s.button, s[variant], size === 'sm' && s.sm, full && s.full, extra)

export function Button({ variant, size, full, className, type = 'button', ...rest }: ButtonStyleProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass({ variant, size, full }, className)} {...rest} />
}

export function ButtonLink({ variant, size, full, className, ...rest }: ButtonStyleProps & LinkProps) {
  return <Link className={buttonClass({ variant, size, full }, className)} {...rest} />
}

/* ---------- Badge ---------- */
export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={cx(s.badge, s[`tone-${tone}`])}>{children}</span>
}

/* ---------- Form fields ---------- */
interface FieldProps {
  label: string
  error?: string
  hint?: string
}

export function TextField({ label, error, hint, className, ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className={cx(s.field, error && s.invalid, className)}>
      <label htmlFor={id} className={s.label}>{label}</label>
      <input id={id} className={s.control} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
      {error ? <span id={`${id}-err`} className={s.error}>{error}</span> : hint && <span className={s.hint}>{hint}</span>}
    </div>
  )
}

export function TextAreaField({ label, error, hint, className, ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div className={cx(s.field, error && s.invalid, className)}>
      <label htmlFor={id} className={s.label}>{label}</label>
      <textarea id={id} className={s.control} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
      {error ? <span id={`${id}-err`} className={s.error}>{error}</span> : hint && <span className={s.hint}>{hint}</span>}
    </div>
  )
}

/* ---------- Option (radio card) ---------- */
interface OptionProps {
  name: string
  value: string
  checked: boolean
  onChange: (value: string) => void
  title: ReactNode
  description?: ReactNode
  aside?: ReactNode
}

export function OptionCard({ name, value, checked, onChange, title, description, aside }: OptionProps) {
  return (
    <label className={cx(s.option, checked && s.optionActive)}>
      <input type="radio" className={s.optionInput} name={name} value={value} checked={checked} onChange={() => onChange(value)} />
      <span className={s.radio} aria-hidden="true" />
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontWeight: 600 }}>{title}</span>
        {description && <span className="small muted">{description}</span>}
      </span>
      {aside}
    </label>
  )
}

/* ---------- Chip ---------- */
export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className={cx(s.chip, active && s.chipActive)} aria-pressed={!!active} onClick={onClick}>
      {children}
    </button>
  )
}

/* ---------- Tabs ---------- */
interface TabsProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  label: string
}

export function Tabs<T extends string>({ value, onChange, options, label }: TabsProps<T>) {
  return (
    <div className={s.tabs} role="tablist" aria-label={label}>
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          className={cx(s.tab, o.value === value && s.tabActive)}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Pagination ---------- */
export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null
  return (
    <nav className={s.pagination} aria-label="Stránkovanie">
      <button type="button" className={s.pageButton} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Predchádzajúca strana">
        <Icon name="chevronLeft" size={16} />
      </button>
      {pageNumbers(page, pages).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className={s.ellipsis}>…</span>
        ) : (
          <button
            key={p}
            type="button"
            className={cx(s.pageButton, p === page && s.pageActive)}
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className={s.pageButton} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Ďalšia strana">
        <Icon name="chevronRight" size={16} />
      </button>
    </nav>
  )
}

/* ---------- Feedback ---------- */
export function Spinner({ label = 'Načítavam…' }: { label?: string }) {
  return (
    <div className={s.spinnerWrap} role="status">
      <div className={s.spinner} />
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function Alert({ tone = 'error', children, onRetry }: { tone?: 'error' | 'info'; children: ReactNode; onRetry?: () => void }) {
  return (
    <div className={cx(s.alert, tone === 'error' ? s.alertError : s.alertInfo)} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={tone === 'error' ? 'alert' : 'checkCircle'} />
      <div className={s.alertBody}>
        <div>{children}</div>
        {onRetry && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={onRetry}>Skúsiť znova</button>}
      </div>
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={s.empty}>
      <Icon name="box" size={48} strokeWidth={1.5} />
      <h3>{title}</h3>
      {children}
    </div>
  )
}

/* ---------- Photo / avatar ---------- */
export function PhotoPlaceholder({ seed, iconSize = 56 }: { seed: string; iconSize?: number }) {
  return (
    <div className={cx(s.placeholder, s[`ph-${placeholderTone(seed)}`])} aria-hidden="true">
      <Icon name="box" size={iconSize} strokeWidth={1.5} />
    </div>
  )
}

export function Avatar({ text, size = 44 }: { text: string; size?: number }) {
  return (
    <span className={s.avatar} style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }} aria-hidden="true">
      {text}
    </span>
  )
}
