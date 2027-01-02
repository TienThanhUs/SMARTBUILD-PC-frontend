
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { orderApi } from '../../api/orders'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { FormError } from '../../components/FormError'
import { ItemPicture } from '../../components/ItemPicture'
import { OrderProgress } from '../../components/OrderProgress'
import { OrderStage } from '../../components/OrderStage'
import { PrintSheet } from '../../components/PrintSheet'
import { ReviewForm } from '../../components/ReviewForm'
import { Stars } from '../../components/Stars'
import { useToast } from '../../context/ToastContext'
import { ORDER_STATUS_LABELS, normalizeOrderStatus } from '../../utils/orderStatus'
import { shortNameOf } from '../../utils/part'
import { formatDong } from '../../utils/pcBuild'
import { printPage } from '../../utils/printPage'
import { normalizeReviews } from '../../utils/reviews'

// Dùng chung bộ trạng thái với Staff Portal (utils/orderStatus): backend có thể trả
// mã tiếng Anh hoặc tiếng Việt (CHO_XAC_NHAN, DANG_LAP_RAP, DA_GIAO, DA_HUY).

// Thùng máy 3D ráp tới đâu ở từng trạng thái (0: thùng trống, 1: máy hoàn chỉnh).
const ASSEMBLY = {
  PENDING: { level: 0, poster: 'st0' },
  ASSEMBLING: { level: 0.62, poster: 'st1' },
  SHIPPING: { level: 1, poster: 'st2' },
  DELIVERED: { level: 1, poster: 'st2' },
  CANCELLED: { level: 0, poster: 'st0' },
}
const PAYMENT_LABELS = { COD: 'Trả khi nhận hàng', VNPAY: 'Trả qua VNPay' }
const PAYMENT_STATUS_LABELS = { PAID: 'Đã thanh toán', REFUNDED: 'Đã hoàn tiền' }

function getItemProductId(item) {
  return item?.productId ?? item?.product_id ?? item?.itemId ?? item?.product?.id ?? item?.product?.productId ?? null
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
    status:
      normalizeOrderStatus(raw.status ?? raw.orderStatus) ??
      String(raw.status ?? raw.orderStatus ?? '').toUpperCase(),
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
      raw.finalPrice ??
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
    item.productNameSnapshot ??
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
  const toast = useToast()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [retry, setRetry] = useState(0)
  const [reviewItem, setReviewItem] = useState(null)
  const [reviews, setReviews] = useState({}) // productId → đánh giá của khách trong đơn này
  const [reviewsReady, setReviewsReady] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')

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

  // Lấy lại các đánh giá khách đã viết cho đơn này.
  const orderId = order?.status === 'DELIVERED' ? order.id : null
  const reviewable = orderId === null ? '' : order.items.map(getItemProductId).filter((value) => value !== null).join(',')
  useEffect(() => {
    if (!reviewable) return
    let active = true
    Promise.allSettled(reviewable.split(',').map((productId) => catalogApi.getReviews(productId))).then((results) => {
      if (!active) return
      const mine = results
        .flatMap((result) => (result.status === 'fulfilled' ? normalizeReviews(result.value).list : []))
        .filter((review) => review.orderId === orderId)
      setReviews(Object.fromEntries(mine.map((review) => [review.productId, review])))
      setReviewsReady(true)
    })
    return () => {
      active = false
    }
  }, [reviewable, orderId])

  const removeReview = async () => {
    setReviewBusy(true)
    setReviewError('')
    try {
      await orderApi.deleteProductReview(deleting.productId, deleting.id)
      setReviews((current) => ({ ...current, [deleting.productId]: undefined }))
      toast('Đã xóa đánh giá.')
    } catch (err) {
      setReviewError(err.data?.message ?? err.message ?? 'Không thể xóa đánh giá.')
    } finally {
      setReviewBusy(false)
      setDeleting(null)
    }
  }

  const cancel = async () => {
    if (busy || order?.status !== 'PENDING') return

    setBusy(true)
    setCancelError('')

    try {
      const response = await orderApi.cancelOrder(id)
      const updatedOrder = normalizeOrder(response)

      setOrder(current => ({
        ...current,
        ...(updatedOrder ?? {}),
        status: updatedOrder?.status || 'CANCELLED',
      }))

      setConfirmCancel(false)
      toast('Đã hủy đơn hàng.')
    } catch (err) {
      setConfirmCancel(false)
      setCancelError(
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
      <div className="wrap page" aria-busy="true">
        <p role="status" className="lead">Đang tải đơn hàng...</p>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="wrap page">
        <h1>Chưa mở được đơn hàng</h1>
        <FormError message={error || 'Không tìm thấy đơn hàng.'} className="my-5 max-w-xl" />
        <div className="actions">
          <button type="button" className="btn" onClick={() => setRetry((current) => current + 1)}>Thử tải lại</button>
          <Link to="/orders" className="btn btn-line">Về danh sách đơn</Link>
        </div>
      </div>
    )
  }

  const status = order.status
  const address = order.shippingAddress
  const items = Array.isArray(order.items) ? order.items : []
  const productIds = items.map(getItemProductId).filter((productId) => productId !== null)
  const { level, poster } = ASSEMBLY[status] ?? ASSEMBLY.PENDING
  const delivered = status === 'DELIVERED'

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
  const orderCode = order.orderCode ?? order.id ?? id

  return (
    <>
      <section className="hall hall-right">
        <OrderStage key={status} productIds={productIds} startAt={level} poster={poster} alt="Tiến độ ráp máy của đơn" />
        <div className="hall-text space-y-4">
          <p>
            <Link to="/orders" className="link">Đơn #{orderCode}</Link>
            {order.createdAt && <span className="block">Đặt lúc {new Date(order.createdAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</span>}
          </p>
          <h1>{ORDER_STATUS_LABELS[status] ?? status}</h1>
          {status === 'CANCELLED' ? <p>Đơn này đã được hủy, cửa hàng sẽ không giao.</p> : <OrderProgress status={status} />}
          <p>
            {recipientName || phone ? <>Giao cho {[recipientName, phone].filter(Boolean).join(', ')}<br /></> : null}
            {addressText || 'Đơn không có địa chỉ giao'}
          </p>
          {order.note && <p>Ghi chú: {order.note}</p>}
          <p>
            <b className="price">{formatDong(order.finalAmount)}</b>
            {order.discountAmount > 0 && <span className="block">Đã giảm {formatDong(order.discountAmount)} từ {formatDong(order.subtotal)}</span>}
            {PAYMENT_LABELS[order.paymentMethod] && <span className="block">{PAYMENT_LABELS[order.paymentMethod]}</span>}
          </p>
          <FormError message={cancelError} />
          {status !== 'CANCELLED' && (
            <div className="actions">
              <button type="button" className="btn btn-line" onClick={() => printPage(`Hóa đơn ${orderCode}`)}>In hóa đơn</button>
              {status === 'PENDING' && (
                <button type="button" className="btn btn-line" disabled={busy} onClick={() => setConfirmCancel(true)}>
                  {busy ? 'Đang hủy...' : 'Hủy đơn hàng'}
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="wrap page">
        <div className="max-w-4xl">
          <h2>{delivered ? 'Các món trong máy dùng tốt không?' : 'Trong đơn này'}</h2>
          <FormError message={reviewError} className="mt-3 max-w-xl" />
          {items.length === 0 && <p className="lead mt-3">Đơn không có thông tin sản phẩm.</p>}
          <ul className="mt-4">
            {items.map((item, index) => {
              const productId = getItemProductId(item)
              const name = shortNameOf(getItemName(item))
              const review = reviews[productId]
              const reviewing = reviewItem === item
              return (
                <li key={item.id ?? index} className="line line-order">
                  <ItemPicture productId={productId} imageUrl={item.productImageUrl ?? item.imageUrl} />
                  <div className="line-name">
                    <h3>{productId ? <Link to={`/products/${productId}`}>{name}</Link> : name}</h3>
                    <p className="muted">{item.quantity ?? 1} món, {formatDong(getItemTotal(item))}</p>
                    {review && !reviewing && (
                      <div className="mt-1">
                        <Stars value={Number(review.rating)} />
                        {review.comment && <p>{review.comment}</p>}
                      </div>
                    )}
                  </div>
                  {delivered && productId && reviewsReady && !reviewing && (
                    <div className="line-side">
                      <button type="button" className="btn btn-line btn-small" onClick={() => setReviewItem(item)}>
                        {review ? 'Sửa đánh giá' : 'Đánh giá'}<span className="sr-only"> {name}</span>
                      </button>
                      {review && (
                        <button type="button" className="link" onClick={() => setDeleting({ id: review.id, productId, name })}>
                          Xóa<span className="sr-only"> đánh giá {name}</span>
                        </button>
                      )}
                    </div>
                  )}
                  {reviewing && (
                    <ReviewForm
                      productId={productId}
                      orderId={order.id}
                      review={review}
                      name={name}
                      onSaved={(saved) => {
                        setReviews((current) => ({ ...current, [productId]: { ...saved, productId } }))
                        setReviewItem(null)
                        toast(review ? 'Đã lưu đánh giá.' : 'Đã gửi đánh giá của bạn.')
                      }}
                      onCancel={() => setReviewItem(null)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Xóa đánh giá?"
        message={deleting ? `Đánh giá của bạn về ${deleting.name} sẽ mất khỏi trang sản phẩm.` : ''}
        confirmLabel="Xóa"
        busy={reviewBusy}
        onConfirm={removeReview}
        onCancel={() => setDeleting(null)}
      />
      {status !== 'CANCELLED' && (
        <PrintSheet
          title="Hóa đơn"
          code={`Đơn ${orderCode}`}
          date={order.createdAt && new Date(order.createdAt).toLocaleDateString('vi-VN')}
          info={[
            ['Khách hàng', recipientName],
            ['Điện thoại', phone],
            ['Giao tới', addressText],
            ['Thanh toán', [PAYMENT_LABELS[order.paymentMethod], PAYMENT_STATUS_LABELS[order.paymentStatus] ?? 'Chưa thanh toán'].filter(Boolean).join(', ')],
          ]}
          rows={items.map((item) => {
            const quantity = Number(item.quantity ?? 1)
            const total = getItemTotal(item)
            return { name: getItemName(item), quantity, price: total / quantity, total }
          })}
          sums={[
            ...(order.discountAmount > 0 ? [['Tạm tính', order.subtotal], ['Giảm giá', -order.discountAmount]] : []),
            ['Tổng cộng', order.finalAmount],
          ]}
          foot="Phiếu này không thay cho hóa đơn giá trị gia tăng."
        />
      )}

      <ConfirmDialog
        open={confirmCancel}
        title="Hủy đơn hàng?"
        message="Cửa hàng sẽ ngừng chuẩn bị máy này. Muốn mua lại thì bạn cần đặt đơn mới."
        confirmLabel="Hủy đơn"
        cancelLabel="Giữ đơn"
        busy={busy}
        onConfirm={cancel}
        onCancel={() => setConfirmCancel(false)}
      />
    </>
  )
}
