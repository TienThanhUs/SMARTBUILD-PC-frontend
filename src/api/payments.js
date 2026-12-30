import { apiClient } from './client'

const unwrap = (response) => response.data?.data ?? response.data

export const vnpayReturnUrl = () => `${window.location.origin}/checkout/result`

// Nhớ đơn vừa chuyển sang VNPay để trang kết quả biết đơn nào khi backend
// chưa trả orderId (sessionStorage: chỉ trong tab hiện tại).
const LAST_VNPAY_ORDER_KEY = 'sbpc.lastVnpayOrder'
export function rememberVnpayOrder(orderId) {
  try {
    if (orderId !== undefined && orderId !== null) sessionStorage.setItem(LAST_VNPAY_ORDER_KEY, String(orderId))
  } catch {
    // sessionStorage bị chặn: bỏ qua, trang kết quả sẽ dẫn về danh sách đơn.
  }
}
export function recallVnpayOrder() {
  try {
    return sessionStorage.getItem(LAST_VNPAY_ORDER_KEY)
  } catch {
    return null
  }
}

// Mỗi query VNPay chỉ gửi xác minh một lần (StrictMode mount 2 lần, re-render...).
const verifyRequests = new Map()

export const paymentApi = {
  // Đơn đã tạo nhưng response không có paymentUrl, hoặc khách trả tiền lại → xin link riêng.
  async createVnpay(orderId) {
    const response = await apiClient.post('/payments/vnpay/create', { orderId })
    return unwrap(response)
  },

  // Gửi nguyên query VNPay cho backend kiểm tra chữ ký và ghi nhận thanh toán.
  // Không gọi được hoặc không thấy giao dịch thì trả null, UI báo đang chờ xác nhận.
  verifyVnpayReturn(queryString) {
    if (!verifyRequests.has(queryString)) {
      const request = paymentApi.requestVerify(queryString)
      // Lỗi thì cho phép thử lại ở lần mở trang sau.
      request.catch(() => verifyRequests.delete(queryString))
      verifyRequests.set(queryString, request)
    }
    return verifyRequests.get(queryString)
  },

  async requestVerify(queryString) {
    try {
      const response = await apiClient.get(`/payments/vnpay-callback?${queryString}`)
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
