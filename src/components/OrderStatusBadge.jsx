import { ORDER_STATUS_LABELS, normalizeOrderStatus } from '../utils/orderStatus'

const TONES = {
  PENDING: 'border-warning-border bg-warning-bg text-warning-text',
  ASSEMBLING: 'border-brand-100 bg-brand-50 text-brand-700',
  SHIPPING: 'border-brand-100 bg-brand-50 text-brand-700',
  DELIVERED: 'border-success-border bg-success-bg text-success-text',
  CANCELLED: 'border-border bg-surface-muted text-text-muted',
}

// Nhận mã trạng thái thô từ backend (tiếng Việt hoặc tiếng Anh).
export function OrderStatusBadge({ status }) {
  const key = normalizeOrderStatus(status)
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        TONES[key] ?? TONES.CANCELLED
      }`}
    >
      {ORDER_STATUS_LABELS[key] ?? (status || 'Không rõ')}
    </span>
  )
}
