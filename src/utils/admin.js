// Hàm thuần cho trang Admin. Không import gì để chạy được bằng `node --test`.

const pad = (n) => String(n).padStart(2, '0')

// Ngày theo giờ máy. toISOString() trả giờ UTC nên trước 7h sáng ở Việt Nam sẽ lùi mất một ngày.
export const toLocalDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// Giá trị cho <input type="datetime-local">, theo giờ máy.
export function toLocalInput(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return ''
  return `${toLocalDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function buildDateRange(days, now = new Date()) {
  const from = new Date(now)
  from.setDate(from.getDate() - Math.max(1, Number(days) - 1))
  return { from: toLocalDate(from), to: toLocalDate(now), groupBy: Number(days) > 90 ? 'MONTH' : 'DAY' }
}

// Backend chỉ trả ngày có đơn. Thêm các ngày (tháng) trống vào để khoảng cách giữa các cột đúng với thời gian.
export function fillTimeline(series, { from, to, groupBy }) {
  const byPeriod = new Map(series.map((point) => [point.period, point]))
  const monthly = groupBy === 'MONTH'
  const day = new Date(`${monthly ? `${from.slice(0, 7)}-01` : from}T00:00:00`)
  const end = new Date(`${to}T00:00:00`)
  const filled = []
  while (day <= end) {
    const period = monthly ? toLocalDate(day).slice(0, 7) : toLocalDate(day)
    filled.push(byPeriod.get(period) ?? { period, revenue: 0, orderCount: 0 })
    if (monthly) day.setMonth(day.getMonth() + 1)
    else day.setDate(day.getDate() + 1)
  }
  return filled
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
