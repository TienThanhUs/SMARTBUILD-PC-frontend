import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { staffApi } from '../../api/staff'
import { AdjustStockDialog } from '../../components/AdjustStockDialog'
import { FormError } from '../../components/FormError'
import { SearchIcon } from '../../components/Icons'
import { Pagination } from '../../components/Pagination'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { LOW_STOCK_THRESHOLD, stockLevel } from '../../utils/inventory'

const PAGE_SIZE = 20

function StockBadge({ quantity }) {
  const level = stockLevel(quantity)
  if (level === 'out') return <span className="badge-error">Hết hàng</span>
  if (level === 'low') {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
        Sắp hết
      </span>
    )
  }
  return null
}

export function InventoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const categoryId = searchParams.get('categoryId') || ''
  const lowStock = searchParams.get('lowStock') === 'true'
  const page = Math.max(0, Number(searchParams.get('page')) || 0)

  const [keywordInput, setKeywordInput] = useState(searchParams.get('q') || '')
  const keyword = useDebouncedValue(keywordInput.trim(), 400)

  const [categories, setCategories] = useState([])
  const [result, setResult] = useState({ key: null, data: null, error: '' })
  const [reloadTick, setReloadTick] = useState(0)
  const [editing, setEditing] = useState(null)
  const [notice, setNotice] = useState('')

  const loadKey = `${JSON.stringify({ categoryId, lowStock, keyword, page })}#${reloadTick}`
  const loading = result.key !== loadKey

  const updateParams = (changes, resetPage = true) => {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, String(v)) : next.delete(k)))
    if (resetPage) next.delete('page')
    setSearchParams(next, { replace: true })
  }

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
    staffApi
      .getCategories()
      .then((list) => active && setCategories(list))
      .catch(() => {}) // Không có danh mục thì vẫn xem được kho, chỉ mất bộ lọc.
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    staffApi
      .getInventory({ page, size: PAGE_SIZE, categoryId, keyword, lowStock })
      .then((data) => active && setResult({ key: loadKey, data, error: '' }))
      .catch((err) => active && setResult({ key: loadKey, data: null, error: err.message || 'Không tải được tồn kho.' }))
    return () => {
      active = false
    }
  }, [loadKey, page, categoryId, keyword, lowStock])

  const handleSave = async ({ delta, reason }) => {
    const item = editing
    const response = await staffApi.adjustStock(item.productId, { delta, reason })
    const newStock = Number(response?.stock ?? response?.stockQuantity)
    const quantity = Number.isFinite(newStock) ? newStock : item.quantity + delta
    setResult((prev) => ({
      ...prev,
      data: prev.data && {
        ...prev.data,
        items: prev.data.items.map((row) => (row.productId === item.productId ? { ...row, quantity } : row)),
      },
    }))
    setNotice(`Đã cập nhật tồn kho "${item.name}": ${quantity}.`)
    setEditing(null)
  }

  const items = result.data?.items ?? []

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Tồn kho</h1>
        <p className="mt-1 text-sm text-text-muted">
          Theo dõi số lượng và điều chỉnh khi nhập hoặc xuất hàng. Sắp hết: còn {LOW_STOCK_THRESHOLD} trở xuống.
        </p>
      </div>

      <div className="card grid gap-3 p-4 sm:grid-cols-[1fr_14rem_auto] sm:items-center">
        <label className="relative block">
          <span className="sr-only">Tìm theo tên sản phẩm</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            className="input pl-9"
            placeholder="Tìm theo tên sản phẩm..."
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Danh mục</span>
          <select className="input" value={categoryId} onChange={(e) => updateParams({ categoryId: e.target.value })}>
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-text-secondary">
          <input
            type="checkbox"
            className="size-4 accent-brand-600"
            checked={lowStock}
            onChange={(e) => updateParams({ lowStock: e.target.checked ? 'true' : '' })}
          />
          Chỉ hàng sắp hết
        </label>
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-success-border bg-success-bg px-4 py-3 text-sm text-success-text">
          {notice}
        </p>
      )}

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
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-surface-muted" />
          ))}
        </div>
      )}

      {!loading && !result.error && items.length === 0 && (
        <div className="card p-10 text-center text-sm text-text-muted">Không có sản phẩm nào phù hợp.</div>
      )}

      {!loading && !result.error && items.length > 0 && (
        <ul className="card divide-y divide-border">
          {items.map((item) => (
            <li key={item.productId} className="flex flex-wrap items-center gap-4 px-4 py-3 text-sm sm:flex-nowrap">
              {item.image ? (
                <img src={item.image} alt="" className="size-12 shrink-0 rounded-lg border border-border object-contain" />
              ) : (
                <span className="size-12 shrink-0 rounded-lg bg-surface-muted" />
              )}
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-medium text-ink">{item.name}</span>
                {item.category && <span className="text-xs text-text-muted">{item.category}</span>}
              </span>
              <span className="flex items-center gap-2">
                <StockBadge quantity={item.quantity} />
                <span className="w-14 text-right text-base font-bold tabular-nums">{item.quantity}</span>
              </span>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setNotice('')
                  setEditing(item)
                }}
              >
                Điều chỉnh
              </button>
            </li>
          ))}
        </ul>
      )}

      {!result.error && result.data && (
        <Pagination
          page={page}
          totalPages={result.data.totalPages}
          disabled={loading}
          onChange={(p) => updateParams({ page: p || '' }, false)}
        />
      )}

      <AdjustStockDialog key={editing?.productId ?? 'none'} item={editing} onClose={() => setEditing(null)} onSave={handleSave} />
    </section>
  )
}
