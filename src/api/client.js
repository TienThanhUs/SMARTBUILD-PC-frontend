import axios from 'axios'
import { tokenStorage } from './tokenStorage'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

// Phát sự kiện khi token hết hạn hoặc không hợp lệ (401) để AuthProvider xóa phiên đăng nhập.
export const SESSION_EXPIRED_EVENT = 'sbpc:session-expired'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
})

apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

const AUTH_PUBLIC_PATHS = ['/auth/login', '/auth/register']

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const url = error.config?.url || ''
    const isAuthPublic = AUTH_PUBLIC_PATHS.some((path) => url.startsWith(path))

    if (status === 401 && !isAuthPublic && tokenStorage.getToken()) {
      tokenStorage.clear()
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }

    return Promise.reject(toApiError(error))
  },
)

// Chuẩn hóa lỗi axios thành { status, message, data } theo ApiErrorResponse của PLAN.md.
export function toApiError(error) {
  const status = error.response?.status ?? 0
  const data = error.response?.data
  const message =
    data?.message ||
    data?.error ||
    (status === 0 ? 'Không kết nối được tới máy chủ.' : `Yêu cầu thất bại (${status}).`)
  const apiError = new Error(message)
  apiError.status = status
  apiError.data = data
  return apiError
}
