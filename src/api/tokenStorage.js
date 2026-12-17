// Lưu trữ phiên đăng nhập trả về từ POST /api/v1/auth/login: { token, role, userInfo }.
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

  setSession({ token, role, userInfo }) {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    const user = userInfo ? { ...userInfo, role: role ?? userInfo.role } : null
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user))
  },

  setUser: (user) => localStorage.setItem(USER_KEY, JSON.stringify(user)),

  clear() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  },
}
