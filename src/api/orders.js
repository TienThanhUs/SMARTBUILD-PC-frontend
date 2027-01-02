
import { apiClient } from './client'
import { vnpayReturnUrl } from './payments'

export const orderApi = {
  async getMyOrders(params = {}) {
    const response = await apiClient.get('/orders/my', { params })
    // Giữ nguyên dữ liệu đơn: unwrapPage chuẩn hóa từng dòng như sản phẩm
    // (ghi đè status/price...) nên làm mất trạng thái đơn hàng.
    const body = response.data?.data ?? response.data
    if (Array.isArray(body)) return { items: body, totalPages: 1, totalElements: body.length }
    const items = body?.items ?? body?.content ?? body?.orders ?? []
    return {
      items: Array.isArray(items) ? items : [],
      totalPages: Number(body?.totalPages ?? 1) || 1,
      totalElements: Number(body?.totalElements ?? items.length ?? 0),
    }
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

  async updateProductReview(productId, reviewId, { rating, comment }) {
    const response = await apiClient.put(`/products/${productId}/reviews/${reviewId}`, { rating, comment })
    return response.data?.data ?? response.data
  },

  async deleteProductReview(productId, reviewId) {
    await apiClient.delete(`/products/${productId}/reviews/${reviewId}`)
  },
}
