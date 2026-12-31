// Trạng thái đơn hàng theo sheet API (#24, #28, #37):
// Chờ xác nhận → Đang lắp ráp → Đã giao. Đã hủy chỉ do khách hủy ở bước đầu.
// Backend có thể trả mã tiếng Việt (CHO_XAC_NHAN...) hoặc tiếng Anh, nên FE
// quy về một bộ mã nội bộ rồi khi gửi lên thì dùng lại đúng kiểu backend đang trả.
// File này không import gì để chạy được bằng `node --test`.

export const ORDER_STEPS = Object.freeze(['PENDING', 'ASSEMBLING', 'DELIVERED'])

export const ORDER_STATUS_LABELS = Object.freeze({
  PENDING: 'Chờ xác nhận',
  ASSEMBLING: 'Đang lắp ráp',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã hủy',
})

const ALIASES = {
  PENDING: ['PENDING', 'CHO_XAC_NHAN'],
  ASSEMBLING: ['ASSEMBLING', 'DANG_LAP_RAP', 'PROCESSING', 'CONFIRMED'],
  SHIPPING: ['SHIPPING', 'DANG_GIAO'],
  DELIVERED: ['DELIVERED', 'DA_GIAO', 'COMPLETED', 'DA_HOAN_THANH'],
  CANCELLED: ['CANCELLED', 'CANCELED', 'DA_HUY'],
}

const VIETNAMESE_CODES = {
  PENDING: 'CHO_XAC_NHAN',
  ASSEMBLING: 'DANG_LAP_RAP',
  SHIPPING: 'DANG_GIAO',
  DELIVERED: 'DA_GIAO',
  CANCELLED: 'DA_HUY',
}

const VIETNAMESE_SET = new Set(Object.values(VIETNAMESE_CODES))

export function normalizeOrderStatus(raw) {
  if (raw === null || raw === undefined) return null
  const code = String(raw).trim().toUpperCase()
  for (const [status, aliases] of Object.entries(ALIASES)) {
    if (aliases.includes(code)) return status
  }
  return null
}

export function toApiOrderStatus(status, rawSample) {
  const sample = String(rawSample ?? '').trim().toUpperCase()
  return VIETNAMESE_SET.has(sample) ? VIETNAMESE_CODES[status] ?? status : status
}

// Backend có thêm bước tùy chọn SHIPPING (Đang giao) giữa lắp ráp và đã giao. Thanh tiến
// trình vẫn ba bước, đơn đang giao đứng ở bước lắp ráp đã qua.
export const stepIndex = (status) => ORDER_STEPS.indexOf(status === 'SHIPPING' ? 'ASSEMBLING' : status)

export function nextStatus(status) {
  const index = stepIndex(status)
  if (index === -1 || index === ORDER_STEPS.length - 1) return null
  return ORDER_STEPS[index + 1]
}

export function normalizeOrder(raw) {
  const id = raw.id ?? raw.orderId

  return {
    id,
    orderCode: raw.orderCode ?? raw.code ?? id,
    status: normalizeOrderStatus(raw.status) ?? String(raw.status ?? '').toUpperCase(),
    createdAt: raw.createdAt ?? raw.orderDate ?? null,
    totalAmount: Number(
      raw.finalPrice ?? raw.finalAmount ?? raw.totalAmount ?? raw.total ?? 0
    ),
  }
}
