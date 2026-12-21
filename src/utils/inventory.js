// Logic tồn kho cho Staff Portal. Không import gì để chạy được bằng `node --test`.

export const LOW_STOCK_THRESHOLD = 5

export function stockLevel(quantity) {
  const qty = Number(quantity) || 0
  if (qty <= 0) return 'out'
  if (qty <= LOW_STOCK_THRESHOLD) return 'low'
  return 'ok'
}

// Theo sheet API #39: change là số cộng thêm (dương) hoặc bớt đi (âm).
export function validateAdjustment({ current, delta, reason }) {
  if (!Number.isInteger(delta)) return 'Số lượng phải là số nguyên.'
  if (delta === 0) return 'Số lượng điều chỉnh phải khác 0.'
  if ((Number(current) || 0) + delta < 0) return 'Tồn kho sau điều chỉnh không được âm.'
  if (!String(reason ?? '').trim()) return 'Vui lòng nhập lý do điều chỉnh.'
  return null
}
