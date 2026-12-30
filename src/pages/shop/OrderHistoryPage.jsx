import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { orderApi } from '../../api/orders'
import { FormError } from '../../components/FormError'
import { OrderProgress } from '../../components/OrderProgress'
import { OrderStage } from '../../components/OrderStage'
import { artUrl } from '../../utils/partArt'
import { formatDong } from '../../utils/pcBuild'
import { ORDER_STATUS_LABELS, ORDER_STEPS, normalizeOrderStatus } from '../../utils/orderStatus'

// Cùng bộ trạng thái với trang chi tiết đơn và Staff Portal (utils/orderStatus).
const STATUSES = ['ALL', ...ORDER_STEPS, 'CANCELLED']

// Ảnh thùng máy ráp dần theo trạng thái đơn.
const POSTERS = { PENDING: 'st0', ASSEMBLING: 'st1', SHIPPING: 'st2', DELIVERED: 'st2', CANCELLED: 'st0' }

const LABELS = { ALL: 'Tất cả', ...ORDER_STATUS_LABELS }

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
    status: normalizeOrderStatus(raw.status) ?? String(raw.status ?? '').toUpperCase(),
    createdAt: raw.createdAt ?? raw.orderDate ?? null,
    totalAmount: Number(
      raw.finalPrice ?? raw.finalAmount ?? raw.totalAmount ?? raw.total ?? 0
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

  const hasNoOrders = !loading && !error && orders.length === 0 && status === 'ALL' && page === 0
  if (hasNoOrders) {
    return (
      <div className="status-page">
        <div>
          <h1>Chưa có đơn hàng nào</h1>
          <p className="lead">Khi bạn đặt máy, đơn sẽ hiện ở đây cùng tiến độ ráp máy.</p>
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
      <h1>Đơn hàng</h1>
      <div className="seg order-tabs" role="group" aria-label="Lọc theo trạng thái">
        {STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={status === s} onClick={() => handleStatusChange(s)}>
            {LABELS[s]}
          </button>
        ))}
      </div>

      {error && (
        <div className="my-6 max-w-xl space-y-3">
          <FormError message={error} />
          <button type="button" className="btn btn-line btn-small" onClick={() => setRetry((current) => current + 1)}>Thử tải lại</button>
        </div>
      )}

      {loading ? (
        <p role="status" className="lead mt-8">Đang tải đơn hàng...</p>
      ) : orders.length > 0 ? (
        <ul className="order-list">
          {orders.map((order) => (
            <li key={order.id}>
              <Link to={`/orders/${order.id}`}>
                <img src={artUrl(POSTERS[order.status] ?? 'st0')} alt="" />
                <span>
                  <span className="order-code">Đơn #{order.orderCode}</span>
                  {order.createdAt && <span className="muted block">Đặt ngày {new Date(order.createdAt).toLocaleDateString('vi-VN')}</span>}
                </span>
                {order.status === 'CANCELLED' ? <span className="muted">{LABELS.CANCELLED}</span> : <OrderProgress status={order.status} compact />}
                <span className="price">{formatDong(order.totalAmount)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        !error && <p className="lead mt-8">Không có đơn nào ở trạng thái này.</p>
      )}

      {totalPages > 1 && (
        <nav className="actions items-center" aria-label="Phân trang">
          <button type="button" className="btn btn-line btn-small" disabled={page <= 0 || loading} onClick={() => setPage((current) => current - 1)}>Trang trước</button>
          <span>Trang {page + 1} trên {totalPages}</span>
          <button type="button" className="btn btn-line btn-small" disabled={page + 1 >= totalPages || loading} onClick={() => setPage((current) => current + 1)}>Trang sau</button>
        </nav>
      )}
    </>
  )
}
