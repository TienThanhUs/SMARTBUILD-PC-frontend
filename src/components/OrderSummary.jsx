import { formatCurrencyVND } from '../utils/format'

export function OrderSummary({ cart, children }) {
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between">
        <span className="text-text-muted">Tạm tính ({cart.totalQuantity} sản phẩm)</span>
        <strong>{formatCurrencyVND(cart.subtotal)}</strong>
      </div>
      <div className="flex justify-between">
        <span className="text-text-muted">Giảm giá{cart.coupon?.code ? ` (${cart.coupon.code})` : ''}</span>
        <strong className={cart.discountAmount > 0 ? 'text-success-text' : ''}>
          - {formatCurrencyVND(cart.discountAmount)}
        </strong>
      </div>
      <div className="flex justify-between border-t border-border pt-3 text-base">
        <span className="font-bold">Tổng thanh toán</span>
        <strong className="text-brand-600">{formatCurrencyVND(cart.total)}</strong>
      </div>
      {children}
    </div>
  )
}
