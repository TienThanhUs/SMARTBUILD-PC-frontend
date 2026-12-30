import { formatDong } from '../utils/pcBuild'

export function OrderSummary({ cart }) {
  return (
    <div>
      <p className="kv">
        <span>Tạm tính</span>
        <span>{formatDong(cart.subtotal)}</span>
      </p>
      {cart.discountAmount > 0 && (
        <p className="kv good">
          <span>Giảm giá{cart.coupon?.code ? ` (${cart.coupon.code})` : ''}</span>
          <span>−{formatDong(cart.discountAmount)}</span>
        </p>
      )}
      <p className="sum">
        <span>Tổng thanh toán</span>
        <b>{formatDong(cart.total)}</b>
      </p>
    </div>
  )
}
