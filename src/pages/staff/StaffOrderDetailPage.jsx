import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { staffApi } from '../../api/staff'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { FormError } from '../../components/FormError'
import { CheckIcon, ChevronLeftIcon } from '../../components/Icons'
import { ItemPicture } from '../../components/ItemPicture'
import { OrderStatusBadge } from '../../components/OrderStatusBadge'
import { PrintSheet } from '../../components/PrintSheet'
import { formatCurrencyVND, formatDateTime } from '../../utils/format'
import {
  ORDER_STATUS_LABELS,
  ORDER_STEPS,
  nextStatus,
  normalizeOrderStatus,
  stepIndex,
  toApiOrderStatus,
} from '../../utils/orderStatus'
import { PAYMENT_METHOD_LABELS } from '../../utils/payment'
import { printPage } from '../../utils/printPage'

const PAYMENT_STATUS_LABELS = {
  PAID: 'Đã thanh toán',
  SUCCESS: 'Đã thanh toán',
  DA_THANH_TOAN: 'Đã thanh toán',
  UNPAID: 'Chưa thanh toán',
  PENDING: 'Chờ thanh toán',
  CHUA_THANH_TOAN: 'Chưa thanh toán',
  FAILED: 'Thanh toán lỗi',
  REFUNDED: 'Đã hoàn tiền',
}

function addressText(address) {
  if (address.address) return address.address
  return [
    address.street ?? address.addressLine,
    address.ward,
    address.district,
    address.province ?? address.city,
  ]
    .filter(Boolean)
    .join(', ')
}

export function StaffOrderDetailPage() {
  const { id } = useParams()
  const [state, setState] = useState({ id: null, order: null, error: '' })
  const [reloadTick, setReloadTick] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const savingRef = useRef(false)

  const loadKey = `${id}#${reloadTick}`
  const loading = state.id !== loadKey

  useEffect(() => {
    let active = true
    staffApi
      .getOrder(id)
      .then((order) => active && setState({ id: loadKey, order, error: order ? '' : 'Không tìm thấy đơn hàng.' }))
      .catch((err) => active && setState({ id: loadKey, order: null, error: err.message || 'Không tải được đơn hàng.' }))
    return () => {
      active = false
    }
  }, [id, loadKey])

  const order = state.order
  const status = normalizeOrderStatus(order?.rawStatus)
  const next = nextStatus(status)

  const handleAdvance = async () => {
    // Chặn bấm xác nhận hai lần trước khi nút kịp khóa.
    if (!order || !next || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await staffApi.updateOrderStatus(order.id, toApiOrderStatus(next, order.rawStatus))
      setNotice(`Đã chuyển đơn sang "${ORDER_STATUS_LABELS[next]}".`)
    } catch (err) {
      // Đơn có thể vừa bị khách hủy hoặc đã được người khác xử lý.
      setActionError(err.message || 'Không cập nhật được trạng thái.')
    } finally {
      savingRef.current = false
      setSaving(false)
      setConfirming(false)
      // Luôn tải lại để thấy trạng thái thật trên server.
      setReloadTick((t) => t + 1)
    }
  }

  if (loading && !order) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-8 w-48 animate-pulse rounded bg-surface-muted" />
        <div className="card h-40 animate-pulse" />
        <div className="card h-64 animate-pulse" />
      </div>
    )
  }

  if (!order) {
    return (
      <section className="space-y-4">
        <BackLink />
        <div className="card space-y-3 p-5">
          <FormError message={state.error} />
          <button type="button" className="btn-secondary" onClick={() => setReloadTick((t) => t + 1)}>
            Thử lại
          </button>
        </div>
      </section>
    )
  }

  const currentIndex = stepIndex(status)
  const paymentMethod = PAYMENT_METHOD_LABELS[order.paymentMethod] ?? (order.paymentMethod || '—')
  const paymentStatus = PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus

  return (
    <section className="space-y-5">
      <BackLink />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-medium">Đơn #{order.code}</h1>
            <OrderStatusBadge status={order.rawStatus} />
          </div>
          <p className="mt-1 text-sm text-text-muted">Đặt lúc {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {status !== 'CANCELLED' && (
            <button type="button" className="btn-secondary" onClick={() => printPage(`Hóa đơn ${order.code}`)}>In hóa đơn</button>
          )}
          {next && (
            <button type="button" className="btn-primary" disabled={saving || loading} onClick={() => setConfirming(true)}>
              Chuyển sang: {ORDER_STATUS_LABELS[next]}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <p role="status" className="rounded-control border border-success-border bg-success-bg px-4 py-3 text-sm text-success-text">
          {notice}
        </p>
      )}
      <FormError message={actionError} />

      {status === 'CANCELLED' ? (
        <div className="card p-5 text-sm">
          <p className="font-semibold text-ink">Khách đã hủy đơn.</p>
          {order.cancelReason && <p className="mt-1 text-text-muted">Lý do: {order.cancelReason}</p>}
        </div>
      ) : (
        <ol className="card grid grid-cols-3 gap-2 p-5" aria-label="Tiến trình đơn hàng">
          {ORDER_STEPS.map((step, index) => {
            const done = currentIndex >= index
            return (
              <li key={step} className="flex flex-col items-center gap-2 text-center text-xs sm:text-sm">
                <span
                  className={`grid size-9 place-items-center rounded-full border-2 font-semibold ${
                    done ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-border-strong text-text-muted'
                  }`}
                >
                  {currentIndex > index ? <CheckIcon className="size-4" /> : index + 1}
                </span>
                <span className={done ? 'font-semibold text-ink' : 'text-text-muted'}>{ORDER_STATUS_LABELS[step]}</span>
              </li>
            )
          })}
        </ol>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="card overflow-x-auto">
          <h2 className="border-b border-border px-5 py-4 font-medium">Sản phẩm ({order.items.length})</h2>
          <ul className="divide-y divide-border">
            {order.items.map((item, index) => (
              <li key={`${item.productId}-${index}`} className="flex items-center gap-4 px-5 py-3 text-sm">
                <ItemPicture productId={item.productId} imageUrl={item.image} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 font-medium text-ink">{item.name}</span>
                  <span className="text-text-muted">
                    {formatCurrencyVND(item.price)} × {item.quantity}
                  </span>
                </span>
                <strong className="shrink-0">{formatCurrencyVND(item.subtotal)}</strong>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-border px-5 py-4 text-sm">
            {order.subtotal > 0 && (
              <div className="flex justify-between">
                <dt className="text-text-muted">Tạm tính</dt>
                <dd>{formatCurrencyVND(order.subtotal)}</dd>
              </div>
            )}
            {order.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-text-muted">Giảm giá</dt>
                <dd className="text-success-text">-{formatCurrencyVND(order.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-base font-semibold">
              <dt>Tổng cộng</dt>
              <dd className="text-brand-600">{formatCurrencyVND(order.total)}</dd>
            </div>
          </dl>
        </div>

        <div className="space-y-5">
          <div className="card space-y-2 p-5 text-sm">
            <h2 className="font-medium">Khách hàng & giao hàng</h2>
            <p className="font-medium text-ink">
              {order.shippingAddress.recipientName ?? order.shippingAddress.receiverName ?? order.customerName ?? '—'}
            </p>
            {(order.shippingAddress.phone || order.customerPhone) && (
              <p className="text-text-muted">{order.shippingAddress.phone ?? order.customerPhone}</p>
            )}
            {order.customerEmail && <p className="text-text-muted">{order.customerEmail}</p>}
            <p className="text-text-secondary">{addressText(order.shippingAddress) || '—'}</p>
            {order.note && (
              <p className="rounded-control bg-surface-muted p-3 text-text-secondary">
                <span className="font-medium">Ghi chú:</span> {order.note}
              </p>
            )}
          </div>

          <div className="card space-y-2 p-5 text-sm">
            <h2 className="font-medium">Thanh toán</h2>
            <div className="flex justify-between gap-3">
              <span className="text-text-muted">Phương thức</span>
              <span className="font-medium">{paymentMethod}</span>
            </div>
            {paymentStatus && (
              <div className="flex justify-between gap-3">
                <span className="text-text-muted">Trạng thái</span>
                <span className="font-medium">{paymentStatus}</span>
              </div>
            )}
          </div>

          {order.statusHistory.length > 0 && (
            <div className="card space-y-3 p-5 text-sm">
              <h2 className="font-medium">Lịch sử trạng thái</h2>
              <ul className="space-y-2">
                {order.statusHistory.map((entry, index) => (
                  <li key={index} className="flex justify-between gap-3">
                    <OrderStatusBadge status={entry.status} />
                    <span className="text-text-muted">{formatDateTime(entry.time ?? entry.changedAt ?? entry.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        tone="primary"
        title={next ? `Chuyển đơn sang "${ORDER_STATUS_LABELS[next]}"?` : ''}
        message="Không thể quay lại bước trước sau khi chuyển."
        confirmLabel="Chuyển trạng thái"
        busy={saving}
        onConfirm={handleAdvance}
        onCancel={() => setConfirming(false)}
      />
      {status !== 'CANCELLED' && (
        <PrintSheet
          title="Hóa đơn"
          code={`Đơn ${order.code}`}
          date={order.createdAt && new Date(order.createdAt).toLocaleDateString('vi-VN')}
          info={[
            ['Khách hàng', order.shippingAddress.recipientName ?? order.shippingAddress.receiverName ?? order.customerName],
            ['Điện thoại', order.shippingAddress.phone ?? order.customerPhone],
            ['Giao tới', addressText(order.shippingAddress)],
            ['Thanh toán', [paymentMethod, paymentStatus].filter(Boolean).join(', ')],
          ]}
          rows={order.items.map((item) => ({ ...item, total: item.subtotal }))}
          sums={[
            ...(order.discount > 0 ? [['Tạm tính', order.subtotal], ['Giảm giá', -order.discount]] : []),
            ['Tổng cộng', order.total],
          ]}
          foot="Phiếu này không thay cho hóa đơn giá trị gia tăng."
        />
      )}
    </section>
  )
}

function BackLink() {
  return (
    <Link to="/staff/orders" className="btn-ghost -ml-3 inline-flex">
      <ChevronLeftIcon className="size-4" />
      <span>Danh sách đơn hàng</span>
    </Link>
  )
}
