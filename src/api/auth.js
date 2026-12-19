import { apiClient } from './client'

// Theo PLAN.md Mục 3.1 (#1, #2, #3)
export const authApi = {
  register: (body) => apiClient.post('/auth/register', body).then((r) => r.data),
  login: (body) => apiClient.post('/auth/login', body).then((r) => r.data),
  getProfile: () => apiClient.get('/users/profile').then((r) => r.data),
  // Khôi phục phiên khi F5: backend trả { user, accessToken } (hoặc user trực tiếp).
  me: () => apiClient.get('/auth/me').then((r) => r.data?.data ?? r.data),
}
