import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { staffApi } from '../../api/staff'
import { FormError } from '../../components/FormError'
import { OrderStatusBadge } from '../../components/OrderStatusBadge'
import { Pagination } from '../../components/Pagination'
import { SearchIcon } from '../../components/Icons'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { dayEndIso, dayStartIso, formatCurrencyVND, formatDateTime } from '../../utils/format'
import { ORDER_STATUS_LABELS, ORDER_STEPS, toApiOrderStatus } from '../../utils/orderStatus'
import { PAYMENT_METHOD_LABELS } from '../../utils/payment'

const PAGE_SIZE = 20
const TABS = [{ value: '', label: 'Tất cả' }, ...[...ORDER_STEPS, 'CANCELLED'].map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] }))]

export function StaffOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') || ''
  const from = searchParams.get('from') || ''
  const to = searchParams.get('to') || ''
  const page = Math.max(0, Number(searchParams.get('page')) || 0)

  const [keywordInput, setKeywordInput] = useState(searchParams.get('q') || '')
  const keyword = useDebouncedValue(keywordInput.trim(), 400)

  // Kết quả gắn với bộ lọc đã tạo ra nó: lệch bộ lọc hiện tại nghĩa là đang tải.
  const queryKey = JSON.stringify({ status, keyword, from, to, page })
  const [result, setResult] = useState({ key: null, data: null, error: '' })
  const [reloadTick, setReloadTick] = useState(0)
  const loading = result.key !== `${queryKey}#${reloadTick}`

  const updateParams = (changes, resetPage = true) => {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, String(v)) : next.delete(k)))
    if (resetPage) next.delete('page')
    setSearchParams(next, { replace: true })
  }

  // Đồng bộ từ khóa (đã debounce) lên URL.
  useEffect(() => {
    if ((searchParams.get('q') || '') === keyword) return
    const next = new URLSearchParams(searchParams)
    if (keyword) next.set('q', keyword)
    else next.delete('q')
    next.delete('page')
    setSearchParams(next, { replace: true })
  }, [keyword, searchParams, setSearchParams])

  useEffect(() => {
    let active = true
    const key = `${queryKey}#${reloadTick}`
    staffApi
      .getOrders({
        page,
        size: PAGE_SIZE,
        // Sheet API dùng mã tiếng Việt (CHO_XAC_NHAN...).
        status: status ? toApiOrderStatus(status, 'CHO_XAC_NHAN') : undefined,
        keyword,
        from: dayStartIso(from),
        to: dayEndIso(to),
      })
      .then((data) => active && setResult({ key, data, error: '' }))
      .catch((err) => active && setResult({ key, data: null, error: err.message || 'Không tải được danh sách đơn hàng.' }))
    return () => {
      active = false
    }
  }, [queryKey, reloadTick, page, status, keyword, from, to])

  const data = result.data
  const orders = data?.items ?? []

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Quản lý đơn hàng</h1>
        <p className="mt-1 text-sm text-text-muted">Xem và xử lý đơn hàng của khách.</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Lọc theo trạng thái">
        {TABS.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            role="tab"
            aria-selected={status === tab.value}
            className={`min-h-11 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
              status === tab.value
                ? 'border-brand-600 bg-brand-600 text-on-brand'
                : 'border-border bg-surface text-text-secondary hover:border-border-strong'
            }`}
            onClick={() => updateParams({ status: tab.value })}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto]">
        <label className="relative block">
          <span className="sr-only">Tìm theo mã đơn hoặc khách hàng</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            className="input pl-9"
            placeholder="Tìm theo mã đơn, tên khách..."
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-text-muted">
          Từ
          <input type="date" className="input" value={from} max={to || undefined} onChange={(e) => updateParams({ from: e.target.value })} />
        </label>
        <label className="flex items-center gap-2 text-sm text-text-muted">
          Đến
          <input type="date" className="input" value={to} min={from || undefined} onChange={(e) => updateParams({ to: e.target.value })} />
        </label>
      </div>

      {result.error && !loading && (
        <div className="card space-y-3 p-5">
          <FormError message={result.error} />
          <button type="button" className="btn-secondary" onClick={() => setReloadTick((t) => t + 1)}>
            Thử lại
          </button>
        </div>
      )}

      {loading && (
        <div className="card space-y-3 p-5" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-muted" />
          ))}
        </div>
      )}

      {!loading && !result.error && orders.length === 0 && (
        <div className="card p-10 text-center text-sm text-text-muted">Không có đơn hàng nào phù hợp.</div>
      )}

      {!loading && !result.error && orders.length > 0 && (
        <>
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Danh sách đơn hàng của khách hàng</caption>
              <thead className="border-b border-border text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Mã đơn</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Khách hàng</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Ngày đặt</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Thanh toán</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Tổng tiền</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((order) => (
                  <tr key={order.id} className="transition hover:bg-surface-muted">
                    <td className="px-4 py-3 font-semibold">
                      <Link to={`/staff/orders/${order.id}`} className="text-brand-600 hover:underline">
                        #{order.code}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{order.customerName || '—'}</td>
                    <td className="px-4 py-3 text-text-muted">{formatDateTime(order.createdAt)}</td>
                    <td className="px-4 py-3">{PAYMENT_METHOD_LABELS[order.paymentMethod] ?? (order.paymentMethod || '—')}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrencyVND(order.total)}</td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.rawStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {orders.map((order) => (
              <li key={order.id}>
                <Link to={`/staff/orders/${order.id}`} className="card block space-y-2 p-4 transition hover:border-border-strong">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-brand-600">#{order.code}</span>
                    <OrderStatusBadge status={order.rawStatus} />
                  </div>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-text-secondary">{order.customerName || '—'}</span>
                    <strong>{formatCurrencyVND(order.total)}</strong>
                  </div>
                  <p className="text-xs text-text-muted">
                    {formatDateTime(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod] ?? (order.paymentMethod || '—')}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {!result.error && data && (
        <Pagination
          page={page}
          totalPages={data.totalPages}
          disabled={loading}
          onChange={(p) => updateParams({ page: p || '' }, false)}
        />
      )}
    </section>
  )
}
