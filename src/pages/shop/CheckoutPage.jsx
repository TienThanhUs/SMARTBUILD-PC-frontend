import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { addressApi, formatAddress } from '../../api/addresses'
import { orderApi } from '../../api/orders'
import { AddressForm } from '../../components/AddressForm'
import { CheckoutSteps } from '../../components/CheckoutSteps'
import { FormError } from '../../components/FormError'
import { CheckIcon, ChevronLeftIcon } from '../../components/Icons'
import { MobileCheckoutBar } from '../../components/MobileCheckoutBar'
import { OrderSummary } from '../../components/OrderSummary'
import { useCart } from '../../context/CartContext'
import { formatCurrencyVND } from '../../utils/format'

const REDIRECT_DELAY_MS = 2500

function OrderSuccess({ order, onView }) {
  useEffect(() => {
    const timer = setTimeout(onView, REDIRECT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [onView])

  return (
    <div className="space-y-6">
      <CheckoutSteps current={3} />
      <section className="card mx-auto flex max-w-lg flex-col items-center gap-5 p-8 text-center motion-safe:animate-pop-in sm:p-10">
        <span className="grid size-16 place-items-center rounded-full bg-success-bg text-success-text ring-8 ring-success-bg/50">
          <CheckIcon className="size-8" />
        </span>
        <div>
          <h1 className="text-2xl font-bold">Đặt hàng thành công!</h1>
          <p className="mt-2 text-sm text-text-muted">
            Cảm ơn bạn đã mua sắm tại SmartBuild PC. Đơn hàng đang chờ xác nhận.
          </p>
        </div>
        <dl className="w-full space-y-2 rounded-xl bg-surface-muted p-4 text-sm">
          {order.code && (
            <div className="flex justify-between gap-3">
              <dt className="text-text-muted">Mã đơn hàng</dt>
              <dd className="font-semibold text-ink">#{order.code}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-text-muted">Tổng thanh toán</dt>
            <dd className="font-semibold text-brand-600">{formatCurrencyVND(order.total)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-text-muted">Thanh toán</dt>
            <dd className="font-medium text-ink">Khi nhận hàng (COD)</dd>
          </div>
        </dl>
        <div className="flex w-full flex-col gap-3 sm:flex-row">
          <button type="button" className="btn-primary flex-1" onClick={onView}>
            Xem đơn hàng
          </button>
          <Link to="/products" className="btn-secondary flex-1">
            Tiếp tục mua sắm
          </Link>
        </div>
        <p className="text-xs text-text-muted" role="status">Đang chuyển tới chi tiết đơn hàng...</p>
      </section>
    </div>
  )
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const { cart, ready: cartReady, couponNotice, clearCart } = useCart()

  const [addresses, setAddresses] = useState([])
  const [addressStatus, setAddressStatus] = useState('loading')
  const [addressError, setAddressError] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [addingAddress, setAddingAddress] = useState(false)
  const [note, setNote] = useState('')
  const [placing, setPlacing] = useState(false)
  const [placed, setPlaced] = useState(null) // { id, code, total } khi đặt hàng xong
  const [submitError, setSubmitError] = useState('')
  const errorRef = useRef(null)

  const loadAddresses = useCallback(async (preferId) => {
    try {
      const list = await addressApi.list()
      setAddresses(list)
      setSelectedId((current) => {
        if (preferId && list.some((a) => a.id === preferId)) return preferId
        if (current && list.some((a) => a.id === current)) return current
        return (list.find((a) => a.isDefault) ?? list[0])?.id ?? null
      })
      setAddingAddress(list.length === 0)
      setAddressStatus('success')
    } catch (err) {
      setAddressError(err.message || 'Không tải được sổ địa chỉ.')
      setAddressStatus('error')
    }
  }, [])

  useEffect(() => {
    loadAddresses()
  }, [loadAddresses])

  const handleCreateAddress = async (values) => {
    const created = await addressApi.create(values)
    await loadAddresses(created?.id ?? created?.addressId)
    setAddingAddress(false)
  }

  const handlePlaceOrder = async () => {
    if (!selectedId) {
      setSubmitError('Vui lòng chọn địa chỉ giao hàng.')
      return
    }
    setPlacing(true)
    setSubmitError('')
    try {
      const result = await orderApi.checkout({
        addressId: selectedId,
        paymentMethod: 'COD',
        couponCode: cart.coupon?.code,
        note,
      })
      const orderId = result?.orderId ?? result?.id
      setPlaced({
        id: orderId,
        code: result?.orderCode ?? result?.code ?? orderId,
        total: Number(result?.total ?? result?.finalAmount ?? cart.total),
      })
      clearCart()
    } catch (err) {
      setSubmitError(err.message || 'Không đặt được đơn hàng.')
      setPlacing(false)
      // Trên mobile khung tóm tắt nằm cuối trang: cuộn tới lỗi để người dùng thấy.
      requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    }
  }

  const placedId = placed?.id
  const viewOrder = useCallback(() => {
    navigate(placedId ? `/orders/${placedId}` : '/orders', { replace: true })
  }, [navigate, placedId])

  if (placed) {
    return <OrderSuccess order={placed} onView={viewOrder} />
  }

  if (!placed && cartReady && cart.items.length === 0) {
    return <Navigate to="/cart" replace />
  }

  const canPlace = !placing && Boolean(selectedId) && addressStatus === 'success'

  return (
    <div className="space-y-6 pb-28 lg:pb-0">
      <Link to="/cart" className="btn-ghost -ml-3 inline-flex">
        <ChevronLeftIcon className="size-4" />
        <span>Quay lại giỏ hàng</span>
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Thanh toán</h1>
        <CheckoutSteps current={2} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="space-y-6">
          <section className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold">Địa chỉ giao hàng</h2>
              {addressStatus === 'success' && addresses.length > 0 && !addingAddress && (
                <button type="button" className="btn-ghost" onClick={() => setAddingAddress(true)}>
                  + Thêm địa chỉ mới
                </button>
              )}
            </div>

            {addressStatus === 'loading' && <div className="h-16 animate-pulse rounded-xl bg-surface-muted" />}

            {addressStatus === 'error' && (
              <div className="space-y-3">
                <FormError message={addressError} />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setAddressStatus('loading')
                    loadAddresses()
                  }}
                >
                  Thử lại
                </button>
              </div>
            )}

            {addressStatus === 'success' && (
              <div className="space-y-3">
                {addresses.length > 0 && (
                  <fieldset className="space-y-3">
                    <legend className="sr-only">Chọn địa chỉ giao hàng</legend>
                    {addresses.map((address) => (
                      <label
                        key={address.id}
                        className={`flex cursor-pointer gap-3 rounded-xl border p-4 text-sm transition ${
                          selectedId === address.id
                            ? 'border-brand-600 bg-brand-50'
                            : 'border-border hover:border-border-strong'
                        }`}
                      >
                        <input
                          type="radio"
                          name="address"
                          className="mt-1 size-4 accent-brand-600"
                          checked={selectedId === address.id}
                          onChange={() => setSelectedId(address.id)}
                        />
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                            {address.receiverName}
                            <span className="font-normal text-text-muted">· {address.phone}</span>
                            {address.isDefault && <span className="badge-success">Mặc định</span>}
                          </span>
                          <span className="mt-1 block text-text-secondary">{formatAddress(address)}</span>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )}

                {addingAddress && (
                  <div className={addresses.length > 0 ? 'border-t border-border pt-4' : ''}>
                    {addresses.length === 0 && (
                      <p className="mb-4 text-sm text-text-muted">Bạn chưa có địa chỉ nào, hãy thêm một địa chỉ để giao hàng.</p>
                    )}
                    <AddressForm
                      initial={{ isDefault: addresses.length === 0 }}
                      submitLabel="Lưu và dùng địa chỉ này"
                      onSubmit={handleCreateAddress}
                      onCancel={addresses.length > 0 ? () => setAddingAddress(false) : undefined}
                    />
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="card p-5">
            <h2 className="font-bold">Phương thức thanh toán</h2>
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-brand-600 bg-brand-50 p-4 text-sm">
              <input type="radio" checked readOnly className="size-4 accent-brand-600" aria-label="Thanh toán khi nhận hàng" />
              <div>
                <p className="font-semibold text-ink">Thanh toán khi nhận hàng (COD)</p>
                <p className="text-text-muted">Trả tiền mặt cho nhân viên giao hàng.</p>
              </div>
            </div>

            <label htmlFor="order-note" className="label mt-5">Ghi chú (không bắt buộc)</label>
            <textarea
              id="order-note"
              rows={3}
              maxLength={500}
              className="input min-h-0"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ví dụ: giao giờ hành chính"
            />
          </section>
        </div>

        <aside className="card space-y-5 p-5 lg:sticky lg:top-24">
          <h2 className="font-bold">Đơn hàng</h2>
          <ul className="max-h-72 space-y-3 overflow-y-auto text-sm">
            {cart.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span className="min-w-0">
                  <span className="line-clamp-2 text-ink">{item.name}</span>
                  <span className="text-text-muted">x{item.quantity}</span>
                </span>
                <strong className="shrink-0">{formatCurrencyVND(item.subtotal)}</strong>
              </li>
            ))}
          </ul>

          <OrderSummary cart={cart} />

          {couponNotice && <p role="status" className="text-sm text-text-muted">{couponNotice}</p>}

          <div ref={errorRef}>
            <FormError message={submitError} />
          </div>

          <button
            type="button"
            className="btn-primary hidden w-full lg:inline-flex"
            disabled={!canPlace}
            onClick={handlePlaceOrder}
          >
            {placing ? 'Đang đặt hàng...' : 'Đặt hàng'}
          </button>
        </aside>
      </div>

      <MobileCheckoutBar
        total={cart.total}
        discount={cart.discountAmount}
        actionLabel={placing ? 'Đang đặt...' : 'Đặt hàng'}
        onAction={handlePlaceOrder}
        disabled={!canPlace}
      />
    </div>
  )
}
