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
