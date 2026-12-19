import { apiClient } from './client'

export async function verifyVnPayCallback(params) {
  const { data } = await apiClient.get('/payments/vnpay-callback', { params })
  return data
}
