import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { addressApi, formatAddress } from '../../api/addresses'
import { orderApi } from '../../api/orders'
import { paymentApi, rememberVnpayOrder } from '../../api/payments'
import { AddressForm } from '../../components/AddressForm'
import { FormError } from '../../components/FormError'
import { ItemPicture } from '../../components/ItemPicture'
import { MobileCheckoutBar } from '../../components/MobileCheckoutBar'
import { OrderStage } from '../../components/OrderStage'
import { OrderSummary } from '../../components/OrderSummary'
import { RetryPaymentButton } from './PaymentResultPage'
import { useCart } from '../../context/CartContext'
import { usePartsCatalog } from '../../context/StudioContext'
import { shortNameOf } from '../../utils/part'
import { resolvePaymentUrl } from '../../utils/payment'
import { formatDong } from '../../utils/pcBuild'

const PAYMENT_OPTIONS = [
  { value: 'COD', title: 'Khi nhận hàng', text: 'Kiểm hàng rồi trả tiền cho nhân viên giao' },
  { value: 'VNPAY', title: 'Qua VNPay', text: 'Thẻ ngân hàng hoặc quét mã QR' },
]

function OrderPlaced({ order }) {
  const stageRef = useRef(null)
  return (
    <section className="hall placed">
      <div className="hall-text">
        <h1>Đặt hàng thành công!</h1>
        <p className="lead">
          {order.code && <>Đơn #{order.code}. </>}Bạn trả {formatDong(order.total)} khi nhận hàng. Đơn đang chờ cửa hàng xác nhận.
        </p>
        <div className="actions">
          <Link to={order.id ? `/orders/${order.id}` : '/orders'} className="btn">Theo dõi đơn</Link>
          <Link to="/products" className="btn btn-line">Mua thêm</Link>
        </div>
      </div>
      <OrderStage
        ref={stageRef}
        productIds={order.productIds}
        poster="st2"
        alt="Máy vừa đặt"
        onReady={() => stageRef.current?.play()}
      />
    </section>
  )
}

export function CheckoutPage() {
  usePartsCatalog()
  const { cart, ready: cartReady, couponNotice, clearCart, refreshCart } = useCart()

  const [addresses, setAddresses] = useState([])
  const [addressStatus, setAddressStatus] = useState('loading')
  const [addressError, setAddressError] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [addingAddress, setAddingAddress] = useState(false)
  const [note, setNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('COD')
  // Đơn VNPay đã tạo nhưng chưa mở được cổng thanh toán: { id, code }
  const [unpaidOrder, setUnpaidOrder] = useState(null)
  const placingRef = useRef(false)
  const [placing, setPlacing] = useState(false)
  const [placed, setPlaced] = useState(null) // { id, code, total, productIds } khi đặt hàng xong
  const [submitError, setSubmitError] = useState('')
  const errorRef = useRef(null)
  const idempotencyKeyRef = useRef(null)

  const applyAddresses = useCallback((list, preferId) => {
    setAddresses(list)
    setSelectedId((current) => {
      if (preferId && list.some((a) => a.id === preferId)) return preferId
      if (current && list.some((a) => a.id === current)) return current
      return (list.find((a) => a.isDefault) ?? list[0])?.id ?? null
    })
    setAddingAddress(list.length === 0)
    setAddressStatus('success')
  }, [])

  const applyAddressError = useCallback((err) => {
    setAddressError(err.message || 'Không tải được sổ địa chỉ.')
    setAddressStatus('error')
  }, [])

  const loadAddresses = useCallback(
    (preferId) => addressApi.list().then((list) => applyAddresses(list, preferId), applyAddressError),
    [applyAddresses, applyAddressError],
  )

  // Lần tải đầu: bỏ qua kết quả nếu người dùng rời trang trước khi API trả về.
  useEffect(() => {
    let ignore = false
    addressApi.list().then(
      (list) => !ignore && applyAddresses(list),
      (err) => !ignore && applyAddressError(err),
    )
    return () => {
      ignore = true
    }
  }, [applyAddresses, applyAddressError])

  const handleCreateAddress = async (values) => {
    const created = await addressApi.create(values)
    await loadAddresses(created?.id ?? created?.addressId)
    setAddingAddress(false)
  }

  const showSubmitError = (message) => {
    setSubmitError(message)
    // Trên mobile khung tóm tắt nằm cuối trang: cuộn tới lỗi để người dùng thấy.
    requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  const handlePlaceOrder = async () => {
    // Chặn bấm hai lần liên tiếp trước khi state `placing` kịp render.
    if (placingRef.current) return
    if (!selectedId) {
      setSubmitError('Vui lòng chọn địa chỉ giao hàng.')
      return
    }
    placingRef.current = true
    setPlacing(true)
    setSubmitError('')
    setUnpaidOrder(null)
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`
    }

    let result
    try {
      result = await orderApi.checkout({
        addressId: selectedId,
        paymentMethod,
        couponCode: cart.coupon?.code,
        note,
        idempotencyKey: idempotencyKeyRef.current,
      })
      idempotencyKeyRef.current = null
    } catch (err) {
      placingRef.current = false
      idempotencyKeyRef.current = null
      setPlacing(false)
      showSubmitError(err.message || 'Không đặt được đơn hàng.')
      return
    }

    const orderId = result?.orderId ?? result?.id
    const orderCode = result?.orderCode ?? result?.code ?? orderId

    if (paymentMethod === 'VNPAY') {
      try {
        const url = await resolvePaymentUrl(result, paymentApi.createVnpay)
        rememberVnpayOrder(orderId)
        // Giữ nút khóa cho tới khi trình duyệt rời trang.
        window.location.assign(url)
      } catch (err) {
        // Đơn đã tạo (backend đã xóa giỏ) nhưng chưa mở được VNPay.
        placingRef.current = false
        setPlacing(false)
        setUnpaidOrder({ id: orderId, code: orderCode })
        showSubmitError(err.message || 'Không mở được cổng thanh toán VNPay.')
        refreshCart().catch(() => {})
      }
      return
    }

    setPlaced({
      id: orderId,
      code: orderCode,
      total: Number(result?.finalPrice ?? result?.total ?? result?.finalAmount ?? cart.total),
      productIds: cart.items.map((item) => item.itemId),
    })
    clearCart()
  }

  if (placed) return <OrderPlaced order={placed} />

  if (!unpaidOrder && cartReady && cart.items.length === 0) {
    return <Navigate to="/cart" replace />
  }

  // Đơn VNPay đã tạo thì giỏ trống: không cho đặt lại từ trang này.
  const canPlace = !placing && !unpaidOrder && Boolean(selectedId) && addressStatus === 'success'
  const isVnpay = paymentMethod === 'VNPAY'
  const placeLabel = placing
    ? isVnpay
      ? 'Đang chuyển tới VNPay...'
      : 'Đang đặt hàng...'
    : isVnpay
      ? 'Thanh toán qua VNPay'
      : 'Đặt hàng'

  return (
    <>
      <h1>Thanh toán</h1>
      <div className="pay">
        <div className="space-y-10">
          <section>
            <h2>Giao tới đâu?</h2>
            {addressStatus === 'loading' && <div className="mt-4 h-20 animate-pulse rounded bg-surface-muted" />}

            {addressStatus === 'error' && (
              <div className="mt-4 space-y-3">
                <FormError message={addressError} />
                <button
                  type="button"
                  className="btn btn-line btn-small"
                  onClick={() => {
                    setAddressStatus('loading')
                    loadAddresses()
                  }}
                >
                  Thử lại
                </button>
              </div>
            )}

            {addressStatus === 'success' && addresses.length > 0 && (
              <fieldset className="mt-4">
                <legend className="sr-only">Chọn địa chỉ giao hàng</legend>
                <div className="choices">
                  {addresses.map((address) => (
                    <label key={address.id} className="choice">
                      <input
                        type="radio"
                        name="address"
                        checked={selectedId === address.id}
                        onChange={() => setSelectedId(address.id)}
                      />
                      <span>
                        <b>{address.receiverName}</b>
                        <span className="block">{address.phone}</span>
                        <span className="block">{formatAddress(address)}</span>
                        {address.isDefault && <span className="good">Địa chỉ mặc định</span>}
                      </span>
                    </label>
                  ))}
                </div>
                {!addingAddress && (
                  <button type="button" className="link mt-2" onClick={() => setAddingAddress(true)}>Giao tới địa chỉ khác</button>
                )}
              </fieldset>
            )}

            {addressStatus === 'success' && addingAddress && (
              <div className="mt-5">
                {addresses.length === 0 && (
                  <p className="mb-4">Bạn chưa lưu địa chỉ nào. Điền một lần, lần sau chỉ cần chọn.</p>
                )}
                <AddressForm
                  initial={{ isDefault: addresses.length === 0 }}
                  submitLabel="Lưu và dùng địa chỉ này"
                  onSubmit={handleCreateAddress}
                  onCancel={addresses.length > 0 ? () => setAddingAddress(false) : undefined}
                />
              </div>
            )}
          </section>

          <section>
            <h2>Trả tiền thế nào?</h2>
            <fieldset className="mt-4">
              <legend className="sr-only">Chọn phương thức thanh toán</legend>
              <div className="choices">
                {PAYMENT_OPTIONS.map((option) => (
                  <label key={option.value} className="choice">
                    <input
                      type="radio"
                      name="payment-method"
                      checked={paymentMethod === option.value}
                      disabled={placing}
                      onChange={() => setPaymentMethod(option.value)}
                    />
                    <span>
                      <b>{option.title}</b>
                      <span className="block">{option.text}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

          <div className="field">
            <label htmlFor="order-note">Ghi chú cho cửa hàng (không bắt buộc)</label>
            <textarea
              id="order-note"
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ví dụ: giao giờ hành chính"
            />
          </div>
        </div>

        <aside className="till" aria-label="Đơn của bạn">
          <div className="flex items-baseline justify-between gap-4">
            <h2>Đơn của bạn</h2>
            <Link to="/cart" className="link">Sửa giỏ hàng</Link>
          </div>
          <ul className="mini" tabIndex={0} aria-label="Các món trong đơn">
            {cart.items.map((item) => (
              <li key={item.id}>
                <ItemPicture productId={item.itemId} imageUrl={item.imageUrl} />
                <span>{shortNameOf(item.name)}{item.quantity > 1 && ` × ${item.quantity}`}</span>
                <span>{formatDong(item.subtotal)}</span>
              </li>
            ))}
          </ul>

          <OrderSummary cart={cart} />
          {couponNotice && <p role="status" className="muted">{couponNotice}</p>}

          <div ref={errorRef} className="space-y-2 empty:hidden">
            {submitError && <FormError message={submitError} />}
            {unpaidOrder && (
              <p>
                Đơn #{unpaidOrder.code} đã được tạo nhưng chưa mở được VNPay.{' '}
                <Link to={unpaidOrder.id ? `/orders/${unpaidOrder.id}` : '/orders'} className="underline">Xem đơn hàng</Link>
              </p>
            )}
            {unpaidOrder?.id && <RetryPaymentButton orderId={unpaidOrder.id} />}
          </div>

          <button type="button" className="btn desk-pay" disabled={!canPlace} onClick={handlePlaceOrder}>{placeLabel}</button>
        </aside>
      </div>

      <MobileCheckoutBar
        total={cart.total}
        discount={cart.discountAmount}
        actionLabel={placeLabel}
        onAction={handlePlaceOrder}
        disabled={!canPlace}
      />
    </>
  )
}
