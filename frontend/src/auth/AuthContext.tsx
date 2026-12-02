import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { authApi, userApi } from '../api'
import { setUnauthorizedHandler, tokenStorage } from '../api/client'
import type { RegisterData, User } from '../api/types'
import { AuthContext } from './useAuth'

// Prihlásenie: JWT token z /auth/login sa ukladá do localStorage, používateľ sa načíta z /user/me.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  // Ak je uložený token, najprv overíme používateľa cez /user/me.
  const [loading, setLoading] = useState(() => tokenStorage.get() !== null)

  const logout = useCallback(() => {
    tokenStorage.clear()
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    if (tokenStorage.get()) {
      userApi.me()
        .then(setUser, () => tokenStorage.clear())
        .finally(() => setLoading(false))
    }
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const login = useCallback(async (email: string, password: string) => {
    const token = await authApi.login(email, password)
    tokenStorage.set(token.access_token)
    try {
      setUser(await userApi.me())
    } catch (e) {
      tokenStorage.clear()
      throw e
    }
  }, [])

  const register = useCallback(async (data: RegisterData) => {
    await authApi.register(data)
    await login(data.email, data.password)
  }, [login])

  const value = useMemo(() => ({ user, loading, login, register, logout, setUser }), [user, loading, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
