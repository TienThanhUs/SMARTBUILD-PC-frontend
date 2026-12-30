import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { FormError } from '../../components/FormError'
import { ItemPicture } from '../../components/ItemPicture'
import { MobileCheckoutBar } from '../../components/MobileCheckoutBar'
import { OrderStage } from '../../components/OrderStage'
import { OrderSummary } from '../../components/OrderSummary'
import { useCart } from '../../context/CartContext'
import { usePartsCatalog } from '../../context/StudioContext'
import { describeCoupon } from '../../utils/format'
import { shortNameOf } from '../../utils/part'
import { SLOTS, checkBuild, formatDong } from '../../utils/pcBuild'

function CartRow({ item, onQty, onRemove }) {
  const maxQty = Number.isFinite(item.stockQuantity) ? item.stockQuantity : undefined
  const isProduct = item.itemType === 'PRODUCT'
  const name = shortNameOf(item.name)

  return (
    <li className="line">
      <ItemPicture productId={item.itemId} imageUrl={item.imageUrl} />
      <div className="line-name">
        <h3>{isProduct ? <Link to={`/products/${item.itemId}`} title={item.name}>{name}</Link> : name}</h3>
        {item.quantity > 1 && <p className="muted">{formatDong(item.unitPrice)} một món</p>}
        <button type="button" className="link" aria-label={`Xóa ${name} khỏi giỏ`} onClick={() => onRemove(item)}>Xóa</button>
      </div>
      <div className="qty">
        <button
          type="button"
          aria-label={`Bớt một ${name}`}
          disabled={item.quantity <= 1}
          onClick={() => onQty(item, item.quantity - 1)}
        >
          −
        </button>
        <span aria-live="polite">{item.quantity}</span>
        <button
          type="button"
          aria-label={`Thêm một ${name}`}
          disabled={maxQty !== undefined && item.quantity >= maxQty}
          onClick={() => onQty(item, item.quantity + 1)}
        >
          +
        </button>
      </div>
      <span className="price">{formatDong(item.subtotal)}</span>
    </li>
  )
}

// Các món trong giỏ có ráp chung được không, còn thiếu món nào để thành một máy.
function CartCheck({ items }) {
  const { byId, catalog } = usePartsCatalog()
  if (catalog.status !== 'ready') return null
  const build = {}
  for (const item of items) {
    const part = byId.get(String(item.itemId))
    if (part) build[part.slot] ??= part
  }
  const results = checkBuild(build)
  const problems = results.filter((result) => !result.ok)
  const missing = SLOTS.filter((slot) => !build[slot.key])

  return (
    <>
      {problems.map((problem) => <p key={problem.title} className="bad">{problem.detail}</p>)}
      {problems.length === 0 && results.length > 0 && (
        <p className="good">{missing.length ? 'Các món trong giỏ khớp nhau' : 'Đủ 8 món cho một máy, tất cả khớp nhau'}</p>
      )}
      {missing.length > 0 && missing.length < SLOTS.length && (
        <p>
          Để ráp thành máy còn thiếu:{' '}
          {missing.map((slot, index) => (
            <span key={slot.key}>
              {index > 0 && ', '}
              <Link to={`/products?category=${slot.key}`} className="underline">{slot.name}</Link>
            </span>
          ))}
        </p>
      )}
    </>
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
      <>
        <h1>Giỏ hàng</h1>
        <div className="pay animate-pulse" aria-busy="true">
          <div className="space-y-4">
            <p role="status" className="sr-only">Đang tải giỏ hàng...</p>
            <div className="h-20 rounded bg-surface-muted" />
            <div className="h-20 rounded bg-surface-muted" />
          </div>
          <div className="h-64 rounded bg-surface-muted" />
        </div>
      </>
    )
  }

  if (error && cart.items.length === 0) {
    return (
      <>
        <h1>Chưa mở được giỏ hàng</h1>
        <FormError message={error} className="my-5 max-w-xl" />
        <button type="button" className="btn" onClick={() => refreshCart().catch(() => {})}>Thử lại</button>
      </>
    )
  }

  if (cart.items.length === 0) {
    return (
      <div className="status-page">
        <div>
          <h1>Giỏ hàng đang trống</h1>
          <p className="lead">Bắt đầu từ một máy hoàn chỉnh rồi đổi món, hoặc chọn từng linh kiện.</p>
          <div className="actions">
            <Link to="/ai-builder" className="btn">Ráp máy</Link>
            <Link to="/products" className="btn btn-line">Xem linh kiện</Link>
          </div>
        </div>
        <OrderStage productIds={[]} startAt={0} poster="st0" alt="Thùng máy trống" />
      </div>
    )
  }

  return (
    <>
      <h1>Giỏ hàng</h1>
      <div className="pay">
        <div>
          <h2 className="sr-only">Các món trong giỏ</h2>
          <FormError message={actionError} className="mb-3" />
          <ul>
            {cart.items.map((item) => (
              <CartRow
                key={item.id}
                item={item}
                onQty={(row, qty) => run(() => updateQty(row.id, qty))}
                onRemove={setPendingRemove}
              />
            ))}
          </ul>
        </div>

        <aside className="till" aria-label="Tóm tắt giỏ hàng">
          <h2>{cart.totalQuantity} món</h2>
          <CartCheck items={cart.items} />

          {cart.coupon?.code ? (
            <div className="flex items-center justify-between gap-3">
              <p>
                <span className="good">Đã dùng mã {cart.coupon.code}</span>
                {describeCoupon(cart.coupon) && <span className="muted block">{describeCoupon(cart.coupon)}</span>}
              </p>
              <button type="button" className="link" onClick={handleRemoveCoupon}>Gỡ mã</button>
            </div>
          ) : (
            <form onSubmit={handleApply} className="field" noValidate>
              <label htmlFor="coupon-code">Mã giảm giá</label>
              <div className="flex gap-2">
                <input
                  id="coupon-code"
                  className="min-w-0 flex-1 uppercase"
                  autoComplete="off"
                  value={code}
                  aria-invalid={Boolean(couponError)}
                  onChange={(event) => {
                    setCode(event.target.value)
                    setCouponError('')
                  }}
                />
                <button type="submit" className="btn btn-line" disabled={couponBusy}>
                  {couponBusy ? 'Đang xem...' : 'Áp dụng'}
                </button>
              </div>
              <FormError message={couponError} className="mt-2" />
            </form>
          )}
          {couponNotice && !couponError && <p role="status" className="muted">{couponNotice}</p>}

          <OrderSummary cart={cart} />
          <button type="button" className="btn desk-pay" onClick={() => navigate('/checkout')}>Thanh toán</button>
        </aside>
      </div>

      <MobileCheckoutBar
        total={cart.total}
        discount={cart.discountAmount}
        actionLabel="Thanh toán"
        onAction={() => navigate('/checkout')}
      />

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title="Xóa món này khỏi giỏ?"
        message={pendingRemove ? `${pendingRemove.name} sẽ được bỏ khỏi giỏ hàng.` : ''}
        confirmLabel="Xóa"
        onConfirm={confirmRemove}
        onCancel={() => setPendingRemove(null)}
      />
    </>
  )
}
