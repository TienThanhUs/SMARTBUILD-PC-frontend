import { formatDong } from '../utils/pcBuild'

// Thanh cố định đáy màn hình trên điện thoại và máy tính bảng: tổng tiền và nút hành động chính.
export function MobileCheckoutBar({ total, discount = 0, actionLabel, onAction, disabled = false }) {
  return (
    <div className="mobile-pay">
      <div>
        <p className="muted">Tổng thanh toán{discount > 0 && `, đã giảm ${formatDong(discount)}`}</p>
        <b>{formatDong(total)}</b>
      </div>
      <button type="button" className="btn" onClick={onAction} disabled={disabled}>{actionLabel}</button>
    </div>
  )
}
