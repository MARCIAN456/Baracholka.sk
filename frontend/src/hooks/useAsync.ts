import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client'

interface AsyncState<T> {
  data: T | undefined
  error: ApiError | null
  loading: boolean
  reload: () => void
}

interface Result<T> {
  key: string
  data: T | undefined
  error: ApiError | null
}

function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError(0, 'Niečo sa pokazilo.')
}

// Načíta dáta vždy, keď sa zmení niektorá hodnota v `deps` (čísla, reťazce, boolean).
// `loading` = výsledok pre aktuálne `deps` ešte neprišiel; predchádzajúce dáta zostávajú
// zobrazené, kým neprídu nové. Odpoveď zo staršej požiadavky sa zahodí.
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const key = JSON.stringify([deps, version])

  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let active = true
    loadRef.current().then(
      data => { if (active) setResult({ key, data, error: null }) },
      (e: unknown) => { if (active) setResult(prev => ({ key, data: prev?.data, error: toApiError(e) })) },
    )
    return () => { active = false }
  }, [key])

  const reload = useCallback(() => setVersion(v => v + 1), [])

  return {
    data: result?.data,
    error: result?.key === key ? result.error : null,
    loading: result?.key !== key,
    reload,
  }
}
