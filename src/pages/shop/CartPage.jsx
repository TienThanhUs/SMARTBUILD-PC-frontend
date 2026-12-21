import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { CheckoutSteps } from '../../components/CheckoutSteps'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { FormError } from '../../components/FormError'
import { ShoppingCartIcon, XIcon } from '../../components/Icons'
import { MobileCheckoutBar } from '../../components/MobileCheckoutBar'
import { OrderSummary } from '../../components/OrderSummary'
import { useCart } from '../../context/CartContext'
import { describeCoupon, formatCurrencyVND } from '../../utils/format'

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'

function RemoveButton({ item, onRemove, className = '' }) {
  return (
    <button
      type="button"
      aria-label={`Xóa ${item.name} khỏi giỏ`}
      onClick={() => onRemove(item)}
      className={`size-10 shrink-0 place-items-center rounded-xl text-text-muted transition hover:bg-error-bg hover:text-error-text ${className}`}
    >
      <XIcon />
    </button>
  )
}

function CartRow({ item, onQty, onRemove }) {
  const maxQty = Number.isFinite(item.stockQuantity) ? item.stockQuantity : undefined

  return (
    <li className="flex gap-3 py-4 sm:gap-4">
      <img
        src={item.imageUrl || FALLBACK_IMG}
        alt={item.name}
        className="size-16 shrink-0 rounded-xl bg-surface-muted object-contain p-2 sm:size-20"
        onError={(event) => {
          event.currentTarget.onerror = null
          event.currentTarget.src = FALLBACK_IMG
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0">
            {item.itemType === 'PRODUCT' ? (
              <Link to={`/products/${item.itemId}`} className="font-semibold text-ink hover:text-brand-700">
                {item.name}
              </Link>
            ) : (
              <p className="font-semibold text-ink">{item.name}</p>
            )}
            <p className="mt-0.5 text-sm text-text-muted">{formatCurrencyVND(item.unitPrice)}</p>
          </div>
          {/* Mobile: nút xóa nằm cạnh tên để hàng điều khiển bên dưới đủ chỗ */}
          <RemoveButton item={item} onRemove={onRemove} className="-mr-2 -mt-2 grid sm:hidden" />
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end sm:gap-4">
          <div className="inline-flex shrink-0 items-center rounded-xl border border-border-strong">
            <button
              type="button"
              aria-label="Giảm số lượng"
              disabled={item.quantity <= 1}
              onClick={() => onQty(item, item.quantity - 1)}
              className="grid size-11 place-items-center text-lg font-semibold text-text-secondary hover:bg-surface-muted disabled:opacity-40"
            >
              −
            </button>
            <span className="w-9 text-center text-sm font-semibold" aria-live="polite">
              {item.quantity}
            </span>
            <button
              type="button"
              aria-label="Tăng số lượng"
              disabled={maxQty !== undefined && item.quantity >= maxQty}
              onClick={() => onQty(item, item.quantity + 1)}
              className="grid size-11 place-items-center text-lg font-semibold text-text-secondary hover:bg-surface-muted disabled:opacity-40"
            >
              +
            </button>
          </div>

          <strong className="whitespace-nowrap text-right sm:w-28">{formatCurrencyVND(item.subtotal)}</strong>

          <RemoveButton item={item} onRemove={onRemove} className="hidden sm:grid" />
        </div>
      </div>
    </li>
  )
}

export function CartPage() {
  const navigate = useNavigate()
  const { cart, loading, error, couponNotice, updateQty, removeItem, applyCoupon, removeCoupon, refreshCart } = useCart()
  const [pendingRemove, setPendingRemove] = useState(null)
  const [actionError, setActionError] = useState('')
  const [code, setCode] = useState('')
  const [couponBusy, setCouponBusy] = useState(false)
  const [couponError, setCouponError] = useState('')

  // Giỏ đã đổi ngay ở client (cập nhật lạc quan); lỗi thì context tự tải lại giỏ thật.
  const run = async (action) => {
    setActionError('')
    try {
      await action()
    } catch (err) {
      setActionError(err.message || 'Không cập nhật được giỏ hàng.')
    }
  }

  const confirmRemove = () => {
    const item = pendingRemove
    setPendingRemove(null)
    run(() => removeItem(item.id))
  }

  const handleApply = async (event) => {
    event.preventDefault()
    if (!code.trim()) {
      setCouponError('Vui lòng nhập mã giảm giá.')
      return
    }
    setCouponBusy(true)
    setCouponError('')
    try {
      await applyCoupon(code)
      setCode('')
    } catch (err) {
      setCouponError(err.message || 'Mã giảm giá không hợp lệ.')
    } finally {
      setCouponBusy(false)
    }
  }

  const handleRemoveCoupon = () => {
    setCouponError('')
    removeCoupon()
  }

  if (loading && cart.items.length === 0) {
    return (
      <div className="card animate-pulse space-y-4 p-6">
        <div className="h-6 w-40 rounded bg-surface-muted" />
        <div className="h-20 rounded bg-surface-muted" />
        <div className="h-20 rounded bg-surface-muted" />
      </div>
    )
  }

  if (error && cart.items.length === 0) {
    return (
      <div className="card space-y-4 p-6">
        <FormError message={error} />
        <button type="button" className="btn-primary" onClick={() => refreshCart().catch(() => {})}>
          Thử lại
        </button>
      </div>
    )
  }

  if (cart.items.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-4 p-10 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-brand-50 text-brand-600">
          <ShoppingCartIcon className="size-7" />
        </span>
        <div>
          <h1 className="text-xl font-bold">Giỏ hàng đang trống</h1>
          <p className="mt-1 text-sm text-text-muted">Chọn linh kiện hoặc để AI dựng cấu hình giúp bạn.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/products" className="btn-primary">Xem linh kiện</Link>
          <Link to="/ai-builder" className="btn-secondary">AI Smart PC Builder</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-28 lg:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">
          Giỏ hàng <span className="text-base font-medium text-text-muted">({cart.totalQuantity} sản phẩm)</span>
        </h1>
        <CheckoutSteps current={1} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <section className="card p-5">
          <FormError message={actionError} className="mb-2" />
          <ul className="divide-y divide-border">
            {cart.items.map((item) => (
              <CartRow
                key={item.id}
                item={item}
                onQty={(row, qty) => run(() => updateQty(row.id, qty))}
                onRemove={setPendingRemove}
              />
            ))}
          </ul>
        </section>

        <aside className="card space-y-5 p-5 lg:sticky lg:top-24">
          <div>
            <h2 className="font-bold">Mã giảm giá</h2>
            {cart.coupon?.code ? (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-success-border bg-success-bg px-3 py-2.5">
                <div className="text-sm">
                  <p className="font-semibold text-success-text">{cart.coupon.code}</p>
                  {describeCoupon(cart.coupon) && (
                    <p className="text-success-text/80">{describeCoupon(cart.coupon)}</p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Gỡ mã giảm giá"
                  disabled={couponBusy}
                  onClick={handleRemoveCoupon}
                  className="grid size-11 place-items-center rounded-xl text-success-text hover:bg-surface disabled:opacity-50"
                >
                  <XIcon />
                </button>
              </div>
            ) : (
              <form onSubmit={handleApply} className="mt-3 flex gap-2">
                <input
                  className="input min-w-0 uppercase"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="Nhập mã"
                  aria-label="Mã giảm giá"
                />
                <button type="submit" className="btn-secondary shrink-0" disabled={couponBusy}>
                  {couponBusy ? 'Đang áp...' : 'Áp dụng'}
                </button>
              </form>
            )}
            <FormError message={couponError} className="mt-2" />
            {couponNotice && !couponError && (
              <p role="status" className="mt-2 text-sm text-text-muted">{couponNotice}</p>
            )}
          </div>

          <OrderSummary cart={cart} />

          <button type="button" className="btn-primary hidden w-full lg:inline-flex" onClick={() => navigate('/checkout')}>
            Tiến hành đặt hàng
          </button>
        </aside>
      </div>

      <MobileCheckoutBar
        total={cart.total}
        discount={cart.discountAmount}
        actionLabel="Đặt hàng"
        onAction={() => navigate('/checkout')}
      />

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title="Xóa sản phẩm khỏi giỏ?"
        message={pendingRemove ? `"${pendingRemove.name}" sẽ bị xóa khỏi giỏ hàng.` : ''}
        confirmLabel="Xóa"
        onConfirm={confirmRemove}
        onCancel={() => setPendingRemove(null)}
      />
    </div>
  )
}
