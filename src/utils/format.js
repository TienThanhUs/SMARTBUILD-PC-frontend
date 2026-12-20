// Currency and date formatting helpers for SmartBuild PC

export function formatCurrencyVND(amount) {
  if (typeof amount !== 'number') return amount || '0 ₫'
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount)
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
