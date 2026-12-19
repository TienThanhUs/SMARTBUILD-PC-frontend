
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { orderApi } from '../../api/orders'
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
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)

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

  const cancel = async () => {
    if (busy || order?.status !== 'PENDING') return

    const confirmed = window.confirm(
      'Bạn chắc chắn muốn hủy đơn hàng này?'
    )

    if (!confirmed) return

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

      setMessage('Đã hủy đơn hàng thành công.')
    } catch (err) {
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

      {message && (
        <p
          role="status"
          className="text-sm text-brand-700"
        >
          {message}
        </p>
      )}

      {status === 'PENDING' && (
        <button
          type="button"
          disabled={busy}
          onClick={cancel}
          className="rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {busy ? 'Đang hủy...' : 'Hủy đơn hàng'}
        </button>
      )}
    </div>
  )
}
