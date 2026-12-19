// Lưu trữ phiên đăng nhập trả về từ POST /api/v1/auth/login.
const TOKEN_KEY = 'sbpc.token'
const USER_KEY = 'sbpc.user'

export const tokenStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  getUser() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY))
    } catch {
      return null
    }
  },

  // Nhận cả { token, role, userInfo } (prototype cũ) lẫn { accessToken, user } (backend Spring Boot).
  setSession(session = {}) {
    const body = session.data ?? session
    const token = body.accessToken ?? body.token
    const info = body.user ?? body.userInfo
    if (token) localStorage.setItem(TOKEN_KEY, token)
    const user = info ? { ...info, role: body.role ?? info.role } : null
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user))
  },

  setUser: (user) => localStorage.setItem(USER_KEY, JSON.stringify(user)),

  clear() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  },
}
