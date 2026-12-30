// Hàm thuần cho trang Admin. Không import gì để chạy được bằng `node --test`.

const pad = (n) => String(n).padStart(2, '0')

// Ngày theo giờ máy. toISOString() trả giờ UTC nên trước 7h sáng ở Việt Nam sẽ lùi mất một ngày.
export const toLocalDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function buildDateRange(days, now = new Date()) {
  const from = new Date(now)
  from.setDate(from.getDate() - Math.max(1, Number(days) - 1))
  return { from: toLocalDate(from), to: toLocalDate(now), groupBy: Number(days) > 90 ? 'MONTH' : 'DAY' }
}

// Nhãn trục ngày: 2026-12-30 → 30/12, 2026-12 → 12/2026. Dạng khác thì giữ nguyên.
export function shortPeriod(period) {
  const [, year, month, day] = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(period) ?? []
  if (!year) return String(period)
  return day ? `${day}/${month}` : `${month}/${year}`
}

// Trả câu báo lỗi, hoặc '' nếu mã giảm giá hợp lệ.
export function validateCoupon({ discountType, discountValue, validFrom, validUntil }) {
  if (discountType === 'PERCENTAGE' && Number(discountValue) > 100) return 'Mức giảm theo phần trăm không được quá 100%.'
  if (new Date(validUntil) <= new Date(validFrom)) return 'Ngày kết thúc phải sau ngày bắt đầu.'
  return ''
}
