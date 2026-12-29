import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { orderApi } from '../../api/orders'
import { formatCurrencyVND } from '../../utils/format'

const STATUSES = [
  'ALL',
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPING',
  'DELIVERED',
  'CANCELLED',
]

const LABELS = {
  ALL: 'Tất cả',
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang xử lý',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã hủy',
}

function extractOrders(data) {
  if (Array.isArray(data)) return data

  if (Array.isArray(data?.orders)) return data.orders
  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.content)) return data.content

  return []
}

function normalizeOrder(raw) {
  const id = raw.id ?? raw.orderId

  return {
    id,
    orderCode: raw.orderCode ?? raw.code ?? id,
    status: String(raw.status ?? '').toUpperCase(),
    createdAt: raw.createdAt ?? raw.orderDate ?? null,
    totalAmount: Number(
      raw.totalAmount ?? raw.total ?? raw.finalAmount ?? 0
    ),
  }
}

export function OrderHistoryPage() {
  const [status, setStatus] = useState('ALL')
  const [page, setPage] = useState(0)
  const [orders, setOrders] = useState([])
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true

    async function fetchOrders() {
      setLoading(true)
      setError('')

      try {
        const params = {
          page,
          size: 10,
        }

        if (status !== 'ALL') {
          params.status = status
        }

        const data = await orderApi.getMyOrders(params)

        if (!active) return

        const normalizedOrders = extractOrders(data)
          .map(normalizeOrder)
          .filter(order => order.id != null)

        setOrders(normalizedOrders)

        setTotalPages(
          Math.max(1, Number(data?.totalPages ?? 1))
        )
      } catch (e) {
        if (!active) return

        setOrders([])
        setTotalPages(1)
        setError(e.response?.data?.message ?? e.message ?? 'Không thể tải lịch sử đơn hàng.')
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    fetchOrders()

    return () => {
      active = false
    }
  }, [status, page, retry])

  function handleStatusChange(newStatus) {
    setStatus(newStatus)
    setPage(0)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Đơn hàng của tôi</h1>
        <p className="mt-1 text-sm text-text-muted">
          Theo dõi trạng thái và lịch sử mua hàng.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUSES.map(s => (
          <button
            key={s}
            type="button"
            onClick={() => handleStatusChange(s)}
            className={`min-h-11 rounded-full px-4 py-2 text-sm font-medium transition ${
              status === s
                ? 'bg-brand-600 text-white'
                : 'border border-border bg-surface text-text-secondary hover:bg-surface-muted'
            }`}
          >
            {LABELS[s]}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-error-border bg-error-bg p-3 text-sm text-error-text"
        >
          <p>{error}</p>
          <button
            onClick={() => setRetry(current => current + 1)}
            className="mt-2 font-medium underline"
          >
            Thử tải lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="card animate-pulse p-8">
          Đang tải đơn hàng...
        </div>
      ) : orders.length > 0 ? (
        <div className="space-y-3">
          {orders.map(order => (
            <Link
              key={order.id}
              to={`/orders/${order.id}`}
              className="card flex flex-wrap items-center justify-between gap-4 p-5 transition hover:border-brand-300"
            >
              <div>
                <p className="font-bold">
                  Đơn hàng #{order.orderCode}
                </p>

                <p className="mt-1 text-sm text-text-muted">
                  {order.createdAt
                    ? new Date(order.createdAt).toLocaleString('vi-VN')
                    : ''}
                </p>

                <p className="mt-1 text-sm">
                  {LABELS[order.status] ?? order.status}
                </p>
              </div>

              <div className="text-right">
                <p className="font-bold text-brand-600">
                  {formatCurrencyVND(order.totalAmount)}
                </p>

                <span className="text-sm text-brand-700">
                  Xem chi tiết →
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        !error && (
          <div className="card p-10 text-center text-text-muted">
            Bạn chưa có đơn hàng nào ở trạng thái này.
          </div>
        )
      )}

      <div className="flex items-center justify-center gap-4">
        <button
          disabled={page <= 0 || loading}
          onClick={() => setPage(current => current - 1)}
          className="btn-ghost disabled:opacity-40"
        >
          Trước
        </button>

        <span className="text-sm">
          Trang {page + 1}/{Math.max(1, totalPages)}
        </span>

        <button
          disabled={page + 1 >= totalPages || loading}
          onClick={() => setPage(current => current + 1)}
          className="btn-ghost disabled:opacity-40"
        >
          Sau
        </button>
      </div>
    </div>
  )
}