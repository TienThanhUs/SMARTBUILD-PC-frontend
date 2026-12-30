import { ORDER_STATUS_LABELS, ORDER_STEPS, stepIndex } from '../utils/orderStatus'

// Ba bước của đơn. `compact`: chỉ hiện chữ ở bước hiện tại, trình đọc màn hình vẫn nghe đủ.
export function OrderProgress({ status, compact = false }) {
  const current = stepIndex(status)
  return (
    <ol className="progress" aria-label="Trạng thái đơn">
      {ORDER_STEPS.map((step, index) => (
        <li key={step} className={index <= current ? 'is-done' : ''} aria-current={index === current ? 'step' : undefined}>
          <span className={compact && index !== current ? 'sr-only' : ''}>{ORDER_STATUS_LABELS[index === current ? status : step]}</span>
        </li>
      ))}
    </ol>
  )
}
