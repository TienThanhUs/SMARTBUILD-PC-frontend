
import { apiClient } from './client'
import { unwrapPage } from '../types/store'

export const orderApi = {
  async getMyOrders(params = {}) {
    const response = await apiClient.get('/orders/my', { params })
    return unwrapPage(response.data)
  },

  async getOrder(id) {
    const response = await apiClient.get(`/orders/${id}`)
    return response.data?.data ?? response.data
  },

  async cancelOrder(id) {
    const response = await apiClient.post(`/orders/${id}/cancel`)
    return response.data?.data ?? response.data
  },
}
