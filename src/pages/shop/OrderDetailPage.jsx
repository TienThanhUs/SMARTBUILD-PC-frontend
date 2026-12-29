
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { orderApi } from '../../api/orders'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { formatCurrencyVND } from '../../utils/format'

const STEPS = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPING',
  'DELIVERED',
]

const STEP_LABELS = [
  'Chờ xác nhận',
  'Đã xác nhận',
  'Đang xử lý',
  'Đang giao hàng',
  'Đã giao hàng',
]

const STATUS_LABELS = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang xử lý',
  SHIPPING: 'Đang giao hàng',
  DELIVERED: 'Đã giao hàng',
  CANCELLED: 'Đã hủy',
}

function parseAddress(value) {
  if (!value) return {}

  if (typeof value === 'object') {
    return value
  }

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object'
        ? parsed
        : { address: value }
    } catch {
      return { address: value }
    }
  }

  return {}
}

function normalizeOrder(data) {
  const raw = data?.data ?? data?.order ?? data

  if (!raw || typeof raw !== 'object') {
    return null
  }

  const address =
    raw.shippingAddressSnapshot ??
    raw.shipping_address_snapshot ??
    raw.shippingAddress ??
    raw.shipping_address ??
    {}

  return {
    ...raw,
    id: raw.id ?? raw.orderId,
    orderCode: raw.orderCode ?? raw.code,
    status: String(
      raw.status ?? raw.orderStatus ?? ''
    ).toUpperCase(),
    createdAt: raw.createdAt ?? raw.orderDate ?? null,
    shippingAddress: parseAddress(address),
    items:
      raw.orderItems ??
      raw.order_items ??
      raw.items ??
      [],
    subtotal: Number(
      raw.subtotal ??
      raw.subTotal ??
      raw.totalAmount ??
      0
    ),
    discountAmount: Number(
      raw.discountAmount ??
      raw.discount_amount ??
      0
    ),
    finalAmount: Number(
      raw.finalAmount ??
      raw.final_amount ??
      raw.paymentAmount ??
      raw.totalAmount ??
      0
    ),
  }
}

function getItemName(item) {
  return (
    item.productName ??
    item.product_name ??
    item.name ??
    item.product?.name ??
    'Sản phẩm'
  )
}

function getItemTotal(item) {
  const quantity = Number(item.quantity ?? 1)

  return Number(
    item.subtotal ??
    item.totalPrice ??
    item.total_price ??
    (item.unitPrice ?? item.unit_price ?? item.price ?? 0) * quantity
  )
}

function getAddressText(address) {
  if (address.address) return address.address

  return [
    address.street ?? address.addressLine ?? address.address_line,
    address.ward ?? address.wardName,
    address.district ?? address.districtName,
    address.city ?? address.province ?? address.provinceName,
  ]
    .filter(Boolean)
    .join(', ')
}

export function OrderDetailPage() {
  const { id } = useParams()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  const [reviewItem, setReviewItem] = useState(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')

  useEffect(() => {
    let active = true

    async function fetchOrder() {
      setLoading(true)
      setError('')

      try {
        const data = await orderApi.getOrder(id)

        if (!active) return

        const normalizedOrder = normalizeOrder(data)

        if (!normalizedOrder) {
          setOrder(null)
          setError('Không tìm thấy đơn hàng.')
          return
        }

        setOrder(normalizedOrder)
      } catch (err) {
        if (!active) return

        setOrder(null)
        setError(
          err.data?.message ??
          err.message ??
          'Không thể tải chi tiết đơn hàng.'
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    fetchOrder()

    return () => {
      active = false
    }
  }, [id, retry])

  const submitReview = async (event) => {
    event.preventDefault()
    const productId = reviewItem?.productId ?? reviewItem?.product_id ?? reviewItem?.product?.id ?? reviewItem?.product?.productId
    if (!productId) { setReviewMessage('Không tìm thấy mã sản phẩm để gửi đánh giá.'); return }
    setReviewBusy(true)
    setReviewMessage('')
    try {
      await orderApi.createProductReview(productId, {
        orderId: order?.id ?? Number(id),
        rating: reviewRating,
        comment: reviewComment.trim(),
      })
      setReviewMessage('Đánh giá của bạn đã được gửi thành công.')
      setReviewItem(null)
      setReviewComment('')
    } catch (err) {
      setReviewMessage(err.response?.data?.message ?? err.message ?? 'Không thể gửi đánh giá. Vui lòng thử lại.')
    } finally { setReviewBusy(false) }
  }

  const cancel = async () => {
    if (busy || order?.status !== 'PENDING') return

    setBusy(true)
    setMessage('')

    try {
      const response = await orderApi.cancelOrder(id)
      const updatedOrder = normalizeOrder(response)

      setOrder(current => ({
        ...current,
        ...(updatedOrder ?? {}),
        status: updatedOrder?.status || 'CANCELLED',
      }))

      setConfirmCancel(false)
      setMessage('Đã hủy đơn hàng thành công.')
    } catch (err) {
      setConfirmCancel(false)
      setMessage(
        err.data?.message ??
        err.message ??
        'Không thể hủy đơn hàng.'
      )

      setRetry(current => current + 1)
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="card p-8">
        Đang tải chi tiết đơn hàng...
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="card space-y-4 p-8 text-center">
        <p className="text-red-600">
          {error || 'Không tìm thấy đơn hàng.'}
        </p>

        <button
          type="button"
          onClick={() => setRetry(current => current + 1)}
          className="btn-ghost"
        >
          Thử tải lại
        </button>

        <div>
          <Link
            to="/orders"
            className="text-sm font-medium text-brand-700"
          >
            ← Lịch sử đơn hàng
          </Link>
        </div>
      </div>
    )
  }

  const status = order.status
  const current = STEPS.indexOf(status)
  const address = order.shippingAddress
  const items = Array.isArray(order.items) ? order.items : []

  const recipientName =
    address.recipientName ??
    address.fullName ??
    address.receiverName ??
    address.recipient_name ??
    ''

  const phone =
    address.phone ??
    address.phoneNumber ??
    address.phone_number ??
    ''

  const addressText = getAddressText(address)

  return (
    <div className="space-y-6">
      <Link
        to="/orders"
        className="text-sm font-medium text-brand-700"
      >
        ← Lịch sử đơn hàng
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Đơn hàng #{order.orderCode ?? order.id ?? id}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            {order.createdAt
              ? new Date(order.createdAt).toLocaleString('vi-VN')
              : ''}
          </p>
        </div>

        <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700">
          {STATUS_LABELS[status] ?? status}
        </span>
      </div>

      {status !== 'CANCELLED' && (
        <section className="card p-5">
          <h2 className="font-bold">Trạng thái đơn hàng</h2>

          <div className="mt-6 grid grid-cols-5 gap-2">
            {STEP_LABELS.map((label, index) => (
              <div key={label} className="text-center">
                <div
                  className={`mx-auto grid size-8 place-items-center rounded-full text-sm font-bold ${
                    index <= current
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {index + 1}
                </div>

                <p
                  className={`mt-2 text-xs ${
                    index <= current
                      ? 'font-semibold text-brand-700'
                      : 'text-slate-400'
                  }`}
                >
                  {label}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {status === 'CANCELLED' && (
        <p className="rounded-lg bg-slate-100 p-4 text-sm text-slate-700">
          Đơn hàng đã được hủy.
        </p>
      )}

      <section className="card p-5">
        <h2 className="font-bold">Địa chỉ nhận hàng</h2>

        {recipientName || phone ? (
          <p className="mt-3 font-medium">
            {recipientName}
            {recipientName && phone ? ' · ' : ''}
            {phone}
          </p>
        ) : null}

        <p className="mt-1 text-sm text-slate-600">
          {addressText || 'Không có dữ liệu địa chỉ'}
        </p>
      </section>

      <section className="card p-5">
        <h2 className="font-bold">Sản phẩm</h2>

        <div className="mt-3 divide-y divide-slate-100">
          {items.length > 0 ? (
            items.map((item, index) => (
              <div
                key={item.id ?? index}
                className="flex justify-between gap-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {getItemName(item)}
                  </p>

                  <p className="text-slate-500">
                    Số lượng: {item.quantity ?? 1}
                  </p>
                </div>

                <p className="font-semibold">
                  {formatCurrencyVND(getItemTotal(item))}
                </p>
              </div>
            ))
          ) : (
            <p className="py-4 text-sm text-slate-500">
              Không có thông tin sản phẩm.
            </p>
          )}
        </div>
      </section>

      <section className="card space-y-2 p-5 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-500">Tiền hàng</span>
          <strong>
            {formatCurrencyVND(order.subtotal)}
          </strong>
        </div>

        <div className="flex justify-between">
          <span className="text-slate-500">Giảm giá</span>
          <strong>
            - {formatCurrencyVND(order.discountAmount)}
          </strong>
        </div>

        <div className="flex justify-between border-t border-slate-100 pt-3 text-base">
          <span className="font-bold">Tổng thanh toán</span>

          <strong className="text-brand-600">
            {formatCurrencyVND(order.finalAmount)}
          </strong>
        </div>
      </section>

      {reviewMessage && <p role="status" className="text-sm text-brand-700">{reviewMessage}</p>}

      {message && (
        <p
          role="status"
          className="text-sm text-brand-700"
        >
          {message}
        </p>
      )}

      {reviewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !reviewBusy) setReviewItem(null) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="review-modal-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id="review-modal-title" className="text-lg font-bold text-ink">Đánh giá sản phẩm</h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại đánh giá"
                disabled={reviewBusy}
                onClick={() => setReviewItem(null)}
                className="inline-flex size-11 items-center justify-center rounded-xl text-text-muted hover:bg-surface-muted"
              >
                ✕
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600">{getItemName(reviewItem)}</p>
            <form onSubmit={submitReview} className="mt-5 space-y-4">
              <div><p className="mb-2 text-sm font-medium">Mức độ hài lòng</p><div className="flex gap-2" role="radiogroup" aria-label="Số sao đánh giá">{[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" role="radio" aria-checked={reviewRating === star} aria-label={`${star} sao`} onClick={() => setReviewRating(star)} className={`text-3xl ${star <= reviewRating ? 'text-amber-400' : 'text-slate-300'}`}>★</button>)}</div></div>
              <label className="block text-sm font-medium">Nhận xét<textarea value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} required maxLength={1000} rows={4} placeholder="Chia sẻ trải nghiệm của bạn về sản phẩm..." className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-brand-500" /></label>
              <div className="flex justify-end gap-2"><button type="button" disabled={reviewBusy} onClick={() => setReviewItem(null)} className="btn-ghost">Hủy</button><button type="submit" disabled={reviewBusy || !reviewComment.trim()} className="btn-primary disabled:opacity-50">{reviewBusy ? 'Đang gửi...' : 'Gửi đánh giá'}</button></div>
            </form>
          </section>
        </div>
      )}

      {status === 'PENDING' && (
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirmCancel(true)}
          className="min-h-11 rounded-xl bg-error-text px-5 py-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
        >
          {busy ? 'Đang hủy...' : 'Hủy đơn hàng'}
        </button>
      )}

      <ConfirmDialog
        open={confirmCancel}
        title="Hủy đơn hàng"
        message="Bạn chắc chắn muốn hủy đơn hàng này? Tồn kho sản phẩm sẽ được hoàn lại."
        confirmLabel="Xác nhận hủy"
        busy={busy}
        onConfirm={cancel}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  )
}
