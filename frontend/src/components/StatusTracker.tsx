import { Fragment } from 'react'
import type { DeliveryStatus } from '../api/types'
import { doneSteps } from '../lib/format'
import { Icon } from './Icon'
import s from './ui.module.css'

const STEPS = ['Zaplatené', 'V preprave', 'Na výdaj', 'Doručené']

export function StatusTracker({ status }: { status: DeliveryStatus }) {
  const done = doneSteps(status)
  const returned = status === 'returned'
  const doneClass = returned ? s.trackerReturned : s.trackerDone
  const lineClass = returned ? s.trackerLineReturned : s.trackerLineDone

  return (
    <ol className={s.tracker} aria-label="Priebeh doručenia" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {STEPS.map((label, i) => (
        <Fragment key={label}>
          <li
            className={[s.trackerStep, i < done && doneClass, i === done - 1 && s.trackerCurrent].filter(Boolean).join(' ')}
            aria-current={i === done - 1 ? 'step' : undefined}
          >
            <span className={s.trackerDot}>{i < done && <Icon name="check" size={16} strokeWidth={3} />}</span>
            <span className={s.trackerLabel}>{label}</span>
          </li>
          {i < STEPS.length - 1 && <span className={[s.trackerLine, i < done - 1 && lineClass].filter(Boolean).join(' ')} aria-hidden="true" />}
        </Fragment>
      ))}
    </ol>
  )
}
