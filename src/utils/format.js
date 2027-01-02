import { formatDong } from './pcBuild.js'

export function formatCurrencyVND(amount) {
  return typeof amount === 'number' ? formatDong(Math.round(amount)) : amount || '0đ'
}

export function describeCoupon(coupon) {
  if (!coupon?.discountType) return ''
  if (coupon.discountType === 'PERCENTAGE') {
    const cap = coupon.maxDiscount ? `, tối đa ${formatCurrencyVND(coupon.maxDiscount)}` : ''
    return `Giảm ${coupon.discountValue}%${cap}`
  }
  return `Giảm ${formatCurrencyVND(coupon.discountValue)}`
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
}

// Ô chọn ngày cho 'YYYY-MM-DD' theo giờ máy, backend hiểu ngày trần là giờ UTC (lệch 7 tiếng
// so với Việt Nam) nên gửi mốc đầu ngày và cuối ngày dạng ISO đầy đủ.
export const dayStartIso = (day) => (day ? new Date(`${day}T00:00:00`).toISOString() : '')
export const dayEndIso = (day) => (day ? new Date(`${day}T23:59:59.999`).toISOString() : '')
