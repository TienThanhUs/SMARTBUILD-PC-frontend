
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

  // Đặt hàng COD theo kế hoạch backend: POST /orders. Backend kiểm tra lại coupon,
  // chụp shipping_address_snapshot, trừ tồn kho và xóa giỏ trong cùng transaction.
  async checkout({ addressId, paymentMethod = 'COD', couponCode, note }) {
    const body = { addressId, paymentMethod }
    if (couponCode) body.couponCode = couponCode
    if (note?.trim()) body.note = note.trim()
    const response = await apiClient.post('/orders', body)
    return response.data?.data ?? response.data
  },

  async cancelOrder(id) {
    const response = await apiClient.post(`/orders/${id}/cancel`)
    return response.data?.data ?? response.data
  },
}
