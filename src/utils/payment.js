// Thanh toán VNPay. Backend chưa chốt nên hỗ trợ hai kiểu:
// (a) response tạo đơn có sẵn paymentUrl (sheet API #24);
// (b) phải gọi thêm POST /payments để lấy link.
// File này không import gì để chạy được bằng `node --test`.

export const PAYMENT_METHOD_LABELS = Object.freeze({
  COD: 'Khi nhận hàng (COD)',
  VNPAY: 'VNPay',
})

const isHttpUrl = (value) => typeof value === 'string' && /^https?:\/\//i.test(value.trim())

export function pickPaymentUrl(obj) {
  if (!obj || typeof obj !== 'object') return null
  const candidates = [obj.paymentUrl, obj.payUrl, obj.redirectUrl, obj.data?.paymentUrl, obj.data?.payUrl]
  const url = candidates.find(isHttpUrl)
  return url ? url.trim() : null
}

export async function resolvePaymentUrl(order, requestPayment) {
  const direct = pickPaymentUrl(order)
  if (direct) return direct

  const orderId = order?.orderId ?? order?.id
  if (orderId === undefined || orderId === null || orderId === '') {
    throw new Error('Không xác định được đơn hàng để thanh toán.')
  }
  const payment = await requestPayment(orderId)
  const url = pickPaymentUrl(payment)
  if (!url) throw new Error('Không lấy được liên kết thanh toán VNPay.')
  return url
}

// Đọc query VNPay gắn vào returnUrl. Đây chỉ là kết quả phía trình duyệt
// (chưa kiểm tra chữ ký); kết quả cuối cùng phải lấy từ backend nếu có.
export function readVnpayReturn(searchParams) {
  const code = searchParams.get('vnp_ResponseCode')
  const txnStatus = searchParams.get('vnp_TransactionStatus')
  const txnRef = searchParams.get('vnp_TxnRef')
  const rawAmount = Number(searchParams.get('vnp_Amount'))
  const amount = Number.isFinite(rawAmount) ? rawAmount / 100 : 0

  let status = 'failed'
  if (code === null) status = 'none'
  else if (code === '00' && (txnStatus === null || txnStatus === '00')) status = 'success'

  return { status, code, txnRef, amount }
}

// Kết quả hiển thị: chỉ báo thành công khi backend đã xác nhận. Query VNPay
// báo 00 mà backend chưa xác nhận được thì là 'pending' (Đang xác nhận).
export function decidePaymentOutcome(localStatus, verified) {
  if (verified) return verified.success ? 'success' : 'failed'
  return localStatus === 'success' ? 'pending' : 'failed'
}
