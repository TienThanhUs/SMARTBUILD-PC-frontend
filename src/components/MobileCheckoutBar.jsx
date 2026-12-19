import { formatCurrencyVND } from '../utils/format'

// Thanh cố định đáy màn hình trên mobile: tổng tiền + nút hành động chính.
// Trang dùng thanh này cần chừa chỗ phía dưới (pb-28 lg:pb-0) để nội dung không bị che.
export function MobileCheckoutBar({ total, discount = 0, actionLabel, onAction, disabled = false }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(15_23_42/0.06)] backdrop-blur-sm lg:hidden">
      <div className="mx-auto flex max-w-7xl items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-text-muted">Tổng thanh toán</p>
          <p className="truncate text-lg font-bold text-brand-600">{formatCurrencyVND(total)}</p>
          {discount > 0 && (
            <p className="text-xs font-medium text-success-text">Tiết kiệm {formatCurrencyVND(discount)}</p>
          )}
        </div>
        <button type="button" className="btn-primary shrink-0 px-6" onClick={onAction} disabled={disabled}>
          {actionLabel}
        </button>
      </div>
    </div>
  )
}
