
import { apiClient } from './client'
import { unwrapPage } from '../types/store'
import { vnpayReturnUrl } from './payments'

export const orderApi = {
  async getMyOrders(params = {}) {
    const response = await apiClient.get('/orders/my', { params })
    return unwrapPage(response.data)
  },

  async getOrder(id) {
    const response = await apiClient.get(`/orders/${id}`)
    return response.data?.data ?? response.data
  },

  // Đặt hàng theo kế hoạch backend: POST /orders. Backend kiểm tra lại coupon,
  // chụp shipping_address_snapshot, trừ tồn kho và xóa giỏ trong cùng transaction.
  // paymentMethod 'COD' | 'VNPAY'. Với VNPAY gửi kèm returnUrl; response có thể
  // có sẵn paymentUrl (sheet API #24), không có thì gọi paymentApi.createVnpay.
  async checkout({ addressId, paymentMethod = 'COD', couponCode, note, idempotencyKey }) {
    const body = { addressId, paymentMethod }
    if (paymentMethod === 'VNPAY') body.returnUrl = vnpayReturnUrl()
    if (couponCode) body.couponCode = couponCode
    if (note?.trim()) body.note = note.trim()
    const config = idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined
    const response = await apiClient.post('/orders', body, config)
    return response.data?.data ?? response.data
  },

  async cancelOrder(id) {
    const response = await apiClient.post(`/orders/${id}/cancel`)
    return response.data?.data ?? response.data
  },

  async createProductReview(productId, { orderId, rating, comment }) {
    const body = { rating, comment }
    if (orderId) body.orderId = orderId
    const response = await apiClient.post(`/products/${productId}/reviews`, body)
    return response.data?.data ?? response.data
  },
}
