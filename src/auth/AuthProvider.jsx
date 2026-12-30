import { useCallback, useEffect, useMemo, useState } from 'react'
import { authApi } from '../api/auth'
import { SESSION_EXPIRED_EVENT } from '../api/client'
import { tokenStorage } from '../api/tokenStorage'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() =>
    tokenStorage.getToken() ? tokenStorage.getUser() : null,
  )

  // Khi F5: còn token thì gọi GET /users/profile để xác nhận phiên và làm mới thông tin user.
  // Token hết hạn → interceptor 401 trong client.js tự xóa phiên và phát SESSION_EXPIRED_EVENT.
  // Lỗi mạng thì giữ user đang lưu để không đá người dùng ra khi backend tạm thời lỗi.
  const [restoring, setRestoring] = useState(() => Boolean(tokenStorage.getToken()))

  useEffect(() => {
    if (!tokenStorage.getToken()) return
    let ignore = false

    authApi
      .me()
      .then((body) => {
        if (ignore) return
        if (body?.accessToken) tokenStorage.setSession(body)
        const profile = body?.user ?? body?.userProfile ?? body
        if (!profile || typeof profile !== 'object') return
        const stored = tokenStorage.getUser() ?? {}
        const next = { ...stored, ...profile, role: profile.role ?? stored.role }
        tokenStorage.setUser(next)
        setUser(next)
      })
      .catch(() => {})
      .finally(() => {
        if (!ignore) setRestoring(false)
      })

    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    const onExpired = () => setUser(null)
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [])

  const login = useCallback(async (credentials) => {
    const session = await authApi.login(credentials)
    tokenStorage.setSession(session)
    const loggedInUser = tokenStorage.getUser()
    setUser(loggedInUser)
    return loggedInUser
  }, [])

  const logout = useCallback(() => {
    tokenStorage.clear()
    setUser(null)
  }, [])

  const updateUser = useCallback((next) => {
    tokenStorage.setUser(next)
    setUser(next)
  }, [])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      restoring,
      hasRole: (...roles) => Boolean(user) && roles.includes(user.role),
      login,
      logout,
      updateUser,
    }),
    [user, restoring, login, logout, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
