import { apiClient } from './client'

const unwrap = (response) => response.data?.data ?? response.data

export const vnpayReturnUrl = () => `${window.location.origin}/checkout/result`

export const paymentApi = {
  // Kiểu (b): đơn đã tạo nhưng response không có paymentUrl → xin link riêng.
  // Sheet API #25: POST /payments { orderId, method }.
  async createVnpay(orderId) {
    const response = await apiClient.post('/payments', {
      orderId,
      method: 'VNPAY',
      returnUrl: vnpayReturnUrl(),
    })
    return unwrap(response)
  },

  // Gửi nguyên query VNPay cho backend kiểm tra chữ ký. Backend chưa có
  // endpoint này (404) hoặc không gọi được thì trả null để UI dùng tạm
  // kết quả đọc từ query.
  async verifyVnpayReturn(queryString) {
    try {
      const response = await apiClient.get(`/payments/vnpay-return?${queryString}`)
      const data = unwrap(response) ?? {}
      const status = String(data.status ?? data.paymentStatus ?? '').toUpperCase()
      const success =
        typeof data.success === 'boolean' ? data.success : ['SUCCESS', 'PAID', 'DA_THANH_TOAN'].includes(status)
      return { success, orderId: data.orderId ?? data.order?.id ?? null }
    } catch (err) {
      if (err.status === 0 || err.status === 404 || err.status === 405) return null
      throw err
    }
  },
}
