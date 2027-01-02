import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { adminApi } from '../../api/admin'
import { useAuth } from '../../auth/AuthContext'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { XIcon } from '../../components/Icons'
import { Pagination } from '../../components/Pagination'
import { SpecFields } from '../../components/SpecFields'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { buildDateRange, fillTimeline, shortPeriod, toLocalInput, validateCoupon } from '../../utils/admin'
import { formatCurrencyVND, formatDateTime } from '../../utils/format'
import { ORDER_STATUS_LABELS } from '../../utils/orderStatus'
import { PAYMENT_METHOD_LABELS } from '../../utils/payment'
import { buildSpecs, missingSpecs, specInputName } from '../../utils/specForm'
import { specLabel } from '../../utils/specLabels'

const messageOf = (error) =>
  error?.response?.data?.message ?? error?.message ?? 'Đã xảy ra lỗi. Vui lòng thử lại.'

const listOf = (data) =>
  Array.isArray(data?.items)
    ? data.items
    : Array.isArray(data?.content)
      ? data.content
      : Array.isArray(data)
        ? data
        : []

// `query`: chuỗi đại diện cho bộ lọc và trang, đổi thì tải lại.
function useAdminList(load, query = '') {
  const [items, setItems] = useState([])
  const [pageInfo, setPageInfo] = useState({ totalPages: 1, totalElements: 0 })
  const [loadedQuery, setLoadedQuery] = useState(query)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  const refresh = useCallback(() => {
    setLoading(true)
    setError('')
    setReload((value) => value + 1)
  }, [])

  useEffect(() => {
    let active = true
    load()
      .then((result) => {
        if (active) {
          setItems(listOf(result))
          setPageInfo({ totalPages: result?.totalPages ?? 1, totalElements: result?.totalElements ?? 0 })
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(messageOf(err))
      })
      .finally(() => {
        if (active) {
          setLoading(false)
          setLoadedQuery(query)
        }
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, query])

  return { items, setItems, pageInfo, loading: loading || loadedQuery !== query, error, refresh }
}

function PageHeading({ title, description, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-medium text-ink">{title}</h1>
        {description && <p className="mt-1 text-sm text-text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

function Notice({ error, loading, retry }) {
  if (loading) {
    return <div className="card p-6 text-sm text-text-muted">Đang tải dữ liệu...</div>
  }
  if (error) {
    return (
      <div
        role="alert"
        className="card flex flex-wrap items-center justify-between gap-3 border-error-border bg-error-bg p-4 text-sm text-error-text"
      >
        <span>{error}</span>
        {retry && (
          <button type="button" className="btn-secondary" onClick={retry}>
            Thử lại
          </button>
        )}
      </div>
    )
  }
  return null
}

function DataTable({ columns, rows, empty = 'Chưa có dữ liệu.' }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[650px] text-left text-sm">
        <thead className="bg-surface-muted text-sm text-text-muted">
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className="px-4 py-3 font-medium">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.length ? (
            rows.map((row, index) => (
              <tr key={row.id ?? row.userId ?? row.productId ?? index} className="hover:bg-surface-muted/60">
                {columns.map((column) => (
                  <td key={column.key} className="px-4 py-3">
                    {column.render ? column.render(row) : (row[column.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-text-muted">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-text-secondary">{label}</span>
      {children}
    </label>
  )
}

const PRODUCT_PAGE_SIZE = 20
const USER_PAGE_SIZE = 20
const ROLE_LABELS = { CUSTOMER: 'Khách hàng', STAFF: 'Nhân viên', ADMIN: 'Quản trị' }

const PRODUCT_STATUS_LABELS = { ACTIVE: 'Đang bán', OUT_OF_STOCK: 'Hết hàng', INACTIVE: 'Tạm ẩn', DISCONTINUED: 'Ngừng bán' }

const inputClass =
  'min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100'

function Modal({ title, onClose, children }) {
  const ref = useRef(null)
  const titleId = useId()

  // <dialog> gốc: nền mờ phủ kín, giữ focus bên trong và đóng được bằng Esc.
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-card border border-border bg-surface p-0 text-ink shadow-xl open:animate-pop-in"
    >
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 id={titleId} className="text-lg font-medium text-ink">{title}</h2>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            className="inline-flex size-11 items-center justify-center rounded-control text-text-muted hover:bg-surface-muted"
            onClick={onClose}
          >
            <XIcon className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function AdminDashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [range, setRange] = useState('30')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    const query = buildDateRange(range)
    adminApi
      .getRevenue(query)
      .then((value) => {
        if (active) {
          setData(value)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(messageOf(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [range, reload])

  const handleRangeChange = (nextRange) => {
    setLoading(true)
    setError('')
    setRange(nextRange)
  }

  const handleRetry = () => {
    setLoading(true)
    setError('')
    setReload((value) => value + 1)
  }

  const revenue = Number(data?.totalRevenue ?? 0)
  const orders = Number(data?.totalOrders ?? 0)
  const average = Number(data?.averageOrderValue ?? (orders ? revenue / orders : 0))
  const series = fillTimeline(Array.isArray(data?.timeline) ? data.timeline : [], buildDateRange(range))
  const topProducts = Array.isArray(data?.topProducts) ? data.topProducts : []

  return (
    <div className="space-y-6">
      <PageHeading
        title="Doanh thu"
        action={
          <div className="w-full sm:w-52">
          <select
            aria-label="Khoảng thời gian"
            className={inputClass}
            value={range}
            onChange={(event) => handleRangeChange(event.target.value)}
          >
            <option value="7">7 ngày gần đây</option>
            <option value="30">30 ngày gần đây</option>
            <option value="90">90 ngày gần đây</option>
            <option value="365">12 tháng gần đây</option>
          </select>
          </div>
        }
      />

      <Notice error={error} loading={loading} retry={handleRetry} />

      {!loading && !error && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric title="Tổng doanh thu" value={formatCurrencyVND(revenue)} />
            <Metric title="Tổng đơn hàng" value={orders.toLocaleString('vi-VN')} />
            <Metric title="Giá trị đơn trung bình" value={formatCurrencyVND(average)} />
            <Metric title="Sản phẩm sắp hết hàng" value={Number(data?.lowStockCount ?? 0).toLocaleString('vi-VN')}>
              {Number(data?.lowStockCount) > 0 && (
                <Link to="/staff/inventory?lowStock=true" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 underline underline-offset-4">
                  Xem trong kho
                </Link>
              )}
            </Metric>
          </div>

          <RevenueChart series={series} />

          <div className="grid gap-4 lg:grid-cols-2">
            <BarList
              title="Đơn theo trạng thái"
              rows={Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => ({ label, value: Number(data?.ordersByStatus?.[key] ?? 0) }))}
              format={(value) => `${value.toLocaleString('vi-VN')} đơn`}
              empty="Chưa có đơn trong khoảng thời gian này."
            />
            <BarList
              title="Doanh thu theo cách thanh toán"
              rows={Object.entries(PAYMENT_METHOD_LABELS).map(([key, label]) => ({ label, value: Number(data?.revenueByPaymentMethod?.[key] ?? 0) }))}
              format={formatCurrencyVND}
              empty="Chưa có doanh thu trong khoảng thời gian này."
            />
          </div>

          {topProducts.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-medium text-ink">Sản phẩm bán chạy</h2>
              <DataTable
                rows={topProducts}
                columns={[
                  { key: 'productName', label: 'Sản phẩm' },
                  { key: 'categoryName', label: 'Danh mục' },
                  {
                    key: 'totalQuantitySold',
                    label: 'Số lượng bán',
                    render: (r) => Number(r.totalQuantitySold ?? 0).toLocaleString('vi-VN'),
                  },
                  {
                    key: 'totalRevenue',
                    label: 'Doanh thu',
                    render: (r) => formatCurrencyVND(Number(r.totalRevenue ?? 0)),
                  },
                ]}
              />
            </section>
          )}
        </>
      )}
    </div>
  )
}

function RevenueChart({ series }) {
  const [hovered, setHovered] = useState(null)
  const amountOf = (point) => Number(point.revenue ?? 0)
  const best = series.reduce((top, point) => (amountOf(point) > amountOf(top) ? point : top), series[0])
  const shown = hovered ?? best
  const hasSales = Boolean(best) && amountOf(best) > 0

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-medium text-ink">Doanh thu theo thời gian</h2>
        {hasSales && (
          <p className="text-sm tabular-nums text-text-muted">
            {hovered ? '' : 'Cao nhất '}
            {shortPeriod(shown.period)}: <span className="font-medium text-ink">{formatCurrencyVND(amountOf(shown))}</span>, {shown.orderCount ?? 0} đơn
          </p>
        )}
      </div>
      {hasSales ? (
        <div
          className={`mt-5 flex h-64 items-end border-b border-border ${series.length > 45 ? 'gap-px' : 'gap-0.5 sm:gap-1'}`}
          onMouseLeave={() => setHovered(null)}
        >
          {series.map((point, index) => (
            <div
              key={point.period}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
              onMouseEnter={() => setHovered(amountOf(point) ? point : null)}
            >
              <div
                className={`w-full max-w-12 rounded-t ${point === shown ? 'bg-brand-600' : 'bg-border-strong'}`}
                style={{ height: `${amountOf(point) ? Math.max(4, (amountOf(point) / amountOf(best)) * 210) : 0}px` }}
              />
              {/* Nhiều cột thì chỉ ghi vài mốc, nhãn dài hơn cột vẫn nằm trên một dòng. */}
              <span className="flex h-5 w-0 justify-center whitespace-nowrap text-xs text-text-muted">
                {index % Math.ceil(series.length / 6) === Math.floor(Math.ceil(series.length / 6) / 2) ? shortPeriod(point.period) : ''}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-5 rounded-control bg-surface-muted p-8 text-center text-sm text-text-muted">
          Chưa có doanh thu trong khoảng thời gian này.
        </p>
      )}
    </section>
  )
}

function BarList({ title, rows, format, empty }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  return (
    <section className="card p-5">
      <h2 className="font-medium text-ink">{title}</h2>
      {total > 0 ? (
        <ul className="mt-4 space-y-4 text-sm">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="flex justify-between gap-3">
                <span className="text-text-secondary">{row.label}</span>
                <span className="tabular-nums text-ink">
                  <span className="font-medium">{format(row.value)}</span>
                  <span className="ml-2 inline-block w-10 text-right text-text-muted">{Math.round((row.value / total) * 100)}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-sm bg-surface-muted">
                <div className="h-full rounded-sm bg-brand-600" style={{ width: `${(row.value / total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-control bg-surface-muted p-8 text-center text-sm text-text-muted">{empty}</p>
      )}
    </section>
  )
}

function Metric({ title, value, children }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-text-muted">{title}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{value}</p>
      {children}
    </div>
  )
}

export function AdminProductsPage() {
  const [filters, setFilters] = useState({ keyword: '', categoryId: '', status: '', page: 0 })
  const keyword = useDebouncedValue(filters.keyword.trim())
  const params = { ...filters, keyword, size: PRODUCT_PAGE_SIZE }
  const { items, pageInfo, loading, error, refresh } = useAdminList(
    () => adminApi.getProducts(params),
    JSON.stringify(params),
  )
  const [categories, setCategories] = useState([])
  const [editing, setEditing] = useState(null)
  const [formCategoryId, setFormCategoryId] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let active = true
    adminApi
      .getCategories({ page: 0, size: 100 })
      .then((res) => {
        if (active) setCategories(listOf(res))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Vừa xóa món cuối của trang cuối thì lùi về trang còn dữ liệu.
  const lastPage = Math.max(0, pageInfo.totalPages - 1)
  if (!loading && !error && filters.page > lastPage) setFilters({ ...filters, page: lastPage })

  const filter = (patch) => setFilters((current) => ({ ...current, ...patch, page: 0 }))
  const isFiltering = Boolean(filters.keyword || filters.categoryId || filters.status)
  const categoryCodeOf = (id) => categories.find((cat) => String(cat.id) === String(id))?.code
  // Danh mục chưa tải xong thì lấy mã có sẵn trong sản phẩm đang sửa.
  const formCategory =
    categoryCodeOf(formCategoryId) ??
    (String(editing?.categoryId ?? '') === String(formCategoryId) ? editing?.categoryCode : undefined)

  function openForm(product) {
    setActionError('')
    setFormCategoryId(product.categoryId ?? '')
    setEditing(product)
  }

  async function save(event) {
    event.preventDefault()
    setActionError('')
    const form = new FormData(event.currentTarget)
    const raw = Object.fromEntries(form.entries())
    const body = {
      categoryId: Number(raw.categoryId),
      name: raw.name?.trim(),
      brand: raw.brand?.trim() || null,
      price: Number(raw.price),
      stockQuantity: Number(raw.stockQuantity),
      status: raw.status,
      imageUrl: raw.imageUrl?.trim() || null,
      description: raw.description?.trim() || null,
      color: raw.color?.trim() || null,
      specs: buildSpecs({
        category: formCategory,
        oldCategory: editing?.categoryCode ?? formCategory,
        specs: editing?.specs,
        read: ({ key, type }) => {
          const name = specInputName(key)
          return type === 'list' ? form.getAll(name) : (form.get(name) ?? '')
        },
      }),
    }
    setBusy(true)
    try {
      if (editing?.id) await adminApi.updateProduct(editing.id, body)
      else await adminApi.createProduct(body)
      setEditing(null)
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function confirmRemoveProduct() {
    if (!confirmDelete) return
    setActionError('')
    setBusy(true)
    try {
      await adminApi.deleteProduct(confirmDelete.id)
      setConfirmDelete(null)
      refresh()
    } catch (err) {
      setConfirmDelete(null)
      setActionError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeading
        title="Sản phẩm"
        action={
          <button
            type="button"
            className="btn-primary"
            onClick={() => openForm({})}
          >
            + Thêm sản phẩm
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <Field label="Tìm sản phẩm">
            <input
              type="search"
              className={inputClass}
              placeholder="Tên hoặc hãng"
              value={filters.keyword}
              onChange={(event) => filter({ keyword: event.target.value })}
            />
          </Field>
        </div>
        <Field label="Danh mục">
          <select
            className={inputClass}
            value={filters.categoryId}
            onChange={(event) => filter({ categoryId: event.target.value })}
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Trạng thái">
          <select
            className={inputClass}
            value={filters.status}
            onChange={(event) => filter({ status: event.target.value })}
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(PRODUCT_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </Field>
      </div>

      {actionError && !editing && <Notice error={actionError} />}
      <Notice error={error} loading={loading} retry={refresh} />

      {(items.length > 0 || (!loading && !error)) && <DataTable
        rows={items}
        empty={isFiltering ? 'Không có sản phẩm nào khớp bộ lọc.' : undefined}
        columns={[
          {
            key: 'name',
            label: 'Sản phẩm',
            render: (r) => {
              const missing = missingSpecs(r.categoryCode, r.specs)
              return (
                <>
                  {r.name}
                  {missing.length > 0 && (
                    <span className="mt-1 block text-xs text-warning-text">
                      Thiếu thông số: {missing.map(specLabel).join(', ')}
                    </span>
                  )}
                </>
              )
            },
          },
          {
            key: 'categoryName',
            label: 'Danh mục',
            render: (r) => r.categoryName ?? r.categoryCode ?? '—',
          },
          {
            key: 'price',
            label: 'Giá bán',
            render: (r) => formatCurrencyVND(Number(r.price ?? 0)),
          },
          {
            key: 'stockQuantity',
            label: 'Tồn kho',
            render: (r) => r.stockQuantity ?? 0,
          },
          { key: 'status', label: 'Trạng thái', render: (r) => PRODUCT_STATUS_LABELS[r.status] ?? r.status ?? '—' },
          {
            key: 'actions',
            label: 'Thao tác',
            render: (r) => (
              <div className="flex gap-3">
                <button
                  type="button"
                  className="min-h-11 px-1 font-medium text-brand-700 hover:underline"
                  onClick={() => openForm(r)}
                >
                  Sửa
                </button>
                <button
                  type="button"
                  className="min-h-11 px-1 font-medium text-error-text hover:underline"
                  onClick={() => {
                    setActionError('')
                    setConfirmDelete(r)
                  }}
                >
                  Xóa
                </button>
              </div>
            ),
          },
        ]}
      />}

      {!error && (
        <div className="space-y-2">
          <p className="text-sm text-text-muted" aria-live="polite">
            {loading ? '' : `${pageInfo.totalElements.toLocaleString('vi-VN')} sản phẩm`}
          </p>
          <Pagination
            page={filters.page}
            totalPages={pageInfo.totalPages}
            disabled={loading}
            onChange={(page) => setFilters((current) => ({ ...current, page }))}
          />
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-3">
            {actionError && <Notice error={actionError} />}
            <Field label="Tên sản phẩm">
              <input required name="name" defaultValue={editing.name ?? ''} className={inputClass} />
            </Field>
            <Field label="Danh mục">
              <select
                required
                name="categoryId"
                value={formCategoryId}
                onChange={(event) => setFormCategoryId(event.target.value)}
                className={inputClass}
              >
                <option value="" disabled>
                  -- Chọn danh mục --
                </option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.code})
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Thương hiệu">
                <input name="brand" maxLength={100} defaultValue={editing.brand ?? ''} className={inputClass} />
              </Field>
              <Field label="Màu">
                <input name="color" maxLength={50} defaultValue={editing.color ?? ''} className={inputClass} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Giá bán (VND)">
                <input
                  required
                  min="0"
                  type="number"
                  name="price"
                  defaultValue={editing.price ?? 0}
                  className={inputClass}
                />
              </Field>
              <Field label="Tồn kho">
                <input
                  required
                  min="0"
                  type="number"
                  name="stockQuantity"
                  defaultValue={editing.stockQuantity ?? 0}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="Trạng thái">
              <select name="status" defaultValue={editing.status ?? 'ACTIVE'} className={inputClass}>
                <option value="ACTIVE">Đang bán (ACTIVE)</option>
                <option value="OUT_OF_STOCK">Hết hàng (OUT_OF_STOCK)</option>
                <option value="INACTIVE">Tạm ẩn (INACTIVE)</option>
                <option value="DISCONTINUED">Ngừng bán (DISCONTINUED)</option>
              </select>
            </Field>
            <Field label="URL ảnh">
              <input name="imageUrl" defaultValue={editing.imageUrl ?? ''} className={inputClass} />
            </Field>
            <Field label="Mô tả">
              <textarea name="description" rows="2" defaultValue={editing.description ?? ''} className={inputClass} />
            </Field>
            <SpecFields
              key={formCategory ?? 'none'}
              category={formCategory}
              oldCategory={editing.categoryCode}
              specs={editing.specs}
              inputClass={inputClass}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Hủy
              </button>
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? 'Đang lưu...' : 'Lưu sản phẩm'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Xác nhận xóa sản phẩm"
        message={confirmDelete ? `Ngừng kinh doanh / xóa sản phẩm "${confirmDelete.name}"?` : ''}
        confirmLabel="Xác nhận xóa"
        busy={busy}
        onConfirm={confirmRemoveProduct}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  )
}

export function AdminCategoriesPage() {
  const { items, loading, error, refresh } = useAdminList(() => adminApi.getCategories({ page: 0, size: 100 }))
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  async function save(event) {
    event.preventDefault()
    setActionError('')
    const body = Object.fromEntries(new FormData(event.currentTarget).entries())
    setBusy(true)
    try {
      if (editing.id) await adminApi.updateCategory(editing.id, body)
      else await adminApi.createCategory(body)
      setEditing(null)
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function confirmRemoveCategory() {
    if (!confirmDelete) return
    setActionError('')
    setBusy(true)
    try {
      await adminApi.deleteCategory(confirmDelete.id)
      setConfirmDelete(null)
      refresh()
    } catch (err) {
      setConfirmDelete(null)
      setActionError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeading
        title="Danh mục"
        action={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setActionError('')
              setEditing({})
            }}
          >
            + Thêm danh mục
          </button>
        }
      />
      {actionError && !editing && <Notice error={actionError} />}
      <Notice error={error} loading={loading} retry={refresh} />
      {(items.length > 0 || (!loading && !error)) && <DataTable
        rows={items}
        columns={[
          { key: 'name', label: 'Tên danh mục' },
          { key: 'code', label: 'Mã danh mục' },
          { key: 'description', label: 'Mô tả' },
          {
            key: 'actions',
            label: 'Thao tác',
            render: (r) => (
              <div className="flex gap-3">
                <button
                  type="button"
                  className="min-h-11 px-1 font-medium text-brand-700 hover:underline"
                  onClick={() => {
                    setActionError('')
                    setEditing(r)
                  }}
                >
                  Sửa
                </button>
                <button
                  type="button"
                  className="min-h-11 px-1 font-medium text-error-text hover:underline"
                  onClick={() => {
                    setActionError('')
                    setConfirmDelete(r)
                  }}
                >
                  Xóa
                </button>
              </div>
            ),
          },
        ]}
      />}
      {editing && (
        <Modal title={editing.id ? 'Sửa danh mục' : 'Thêm danh mục'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-3">
            {actionError && <Notice error={actionError} />}
            <Field label="Tên danh mục">
              <input name="name" required className={inputClass} defaultValue={editing.name ?? ''} />
            </Field>
            <Field label="Mã danh mục">
              <input name="code" required className={inputClass} defaultValue={editing.code ?? ''} />
            </Field>
            <Field label="Mô tả">
              <textarea name="description" rows="3" className={inputClass} defaultValue={editing.description ?? ''} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Hủy
              </button>
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? 'Đang lưu...' : 'Lưu danh mục'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Xác nhận xóa danh mục"
        message={confirmDelete ? `Xóa danh mục "${confirmDelete.name}"?` : ''}
        confirmLabel="Xác nhận xóa"
        busy={busy}
        onConfirm={confirmRemoveCategory}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  )
}

export function AdminCouponsPage() {
  const { items, loading, error, refresh } = useAdminList(() => adminApi.getCoupons({ page: 0, size: 100 }))
  const [editing, setEditing] = useState(null) // {} tạo mới, hoặc mã đang sửa
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  async function save(event) {
    event.preventDefault()
    setActionError('')
    const raw = Object.fromEntries(new FormData(event.currentTarget).entries())
    const invalid = validateCoupon(raw)
    if (invalid) {
      setActionError(invalid)
      return
    }
    const body = {
      code: raw.code?.trim().toUpperCase(),
      discountType: raw.discountType,
      discountValue: Number(raw.discountValue),
      minOrderValue: Number(raw.minOrderValue || 0),
      maxDiscountAmount: raw.maxDiscountAmount ? Number(raw.maxDiscountAmount) : null,
      usageLimit: Math.max(1, Number(raw.usageLimit || 1)),
      validFrom: new Date(raw.validFrom).toISOString(),
      validUntil: new Date(raw.validUntil).toISOString(),
      isActive: editing.isActive ?? true,
    }
    setBusy(true)
    try {
      if (editing.id) await adminApi.updateCoupon(editing.id, body)
      else await adminApi.createCoupon(body)
      setEditing(null)
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function removeCoupon() {
    setActionError('')
    setBusy(true)
    try {
      await adminApi.deleteCoupon(confirmDelete.id)
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    } finally {
      setConfirmDelete(null)
      setBusy(false)
    }
  }

  async function toggle(item) {
    setActionError('')
    try {
      await adminApi.updateCouponStatus(item.id, !item.isActive)
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    }
  }

  return (
    <div className="space-y-5">
      <PageHeading
        title="Mã giảm giá"
        action={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setActionError('')
              setEditing({})
            }}
          >
            + Tạo mã giảm giá
          </button>
        }
      />
      {actionError && !editing && <Notice error={actionError} />}
      <Notice error={error} loading={loading} retry={refresh} />
      {(items.length > 0 || (!loading && !error)) && <DataTable
        rows={items}
        columns={[
          { key: 'code', label: 'Mã' },
          {
            key: 'discountType',
            label: 'Loại giảm',
            render: (r) => (r.discountType === 'PERCENTAGE' ? 'Theo phần trăm' : 'Số tiền cố định'),
          },
          {
            key: 'discountValue',
            label: 'Giá trị',
            render: (r) =>
              r.discountType === 'PERCENTAGE'
                ? `${r.discountValue}%`
                : formatCurrencyVND(Number(r.discountValue ?? 0)),
          },
          {
            key: 'usedCount',
            label: 'Đã dùng',
            render: (r) => `${r.usedCount ?? 0}/${r.usageLimit ?? '∞'}`,
          },
          {
            key: 'validFrom',
            label: 'Bắt đầu',
            render: (r) => formatDateTime(r.validFrom),
          },
          {
            key: 'validUntil',
            label: 'Kết thúc',
            render: (r) => formatDateTime(r.validUntil),
          },
          {
            key: 'isActive',
            label: 'Trạng thái',
            render: (r) =>
              r.isActive ? (
                <span className="badge-success">Đang bật</span>
              ) : (
                <span className="badge-error">Đã tắt</span>
              ),
          },
          {
            key: 'actions',
            label: 'Thao tác',
            render: (r) => (
              <div className="flex gap-3">
                <button
                  type="button"
                  className="min-h-11 px-1 font-medium text-brand-700 hover:underline"
                  onClick={() => {
                    setActionError('')
                    setEditing(r)
                  }}
                >
                  Sửa
                </button>
                <button
                  type="button"
                  className="min-h-11 px-1 font-medium text-brand-700 hover:underline"
                  onClick={() => toggle(r)}
                >
                  {r.isActive ? 'Tắt' : 'Bật'}
                </button>
                {/* Mã đã có đơn dùng thì backend không cho xóa, chỉ tắt được. */}
                {!r.usedCount && (
                  <button
                    type="button"
                    className="min-h-11 px-1 font-medium text-error-text hover:underline"
                    onClick={() => {
                      setActionError('')
                      setConfirmDelete(r)
                    }}
                  >
                    Xóa
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />}
      {editing && (
        <Modal title={editing.id ? 'Sửa mã giảm giá' : 'Tạo mã giảm giá'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-3">
            {actionError && <Notice error={actionError} />}
            <Field label="Mã">
              <input required name="code" defaultValue={editing.code ?? ''} placeholder="VD: SUMMER2026" className={inputClass} />
            </Field>
            <Field label="Loại giảm giá">
              <select name="discountType" defaultValue={editing.discountType ?? 'PERCENTAGE'} className={inputClass}>
                <option value="PERCENTAGE">Theo phần trăm</option>
                <option value="FIXED_AMOUNT">Số tiền cố định</option>
              </select>
            </Field>
            <Field label="Giá trị giảm">
              <input required min="1" type="number" name="discountValue" defaultValue={editing.discountValue ?? ''} className={inputClass} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Đơn tối thiểu">
                <input min="0" type="number" name="minOrderValue" defaultValue={editing.minOrderValue ?? 0} className={inputClass} />
              </Field>
              <Field label="Giảm tối đa">
                <input min="0" type="number" name="maxDiscountAmount" defaultValue={editing.maxDiscountAmount ?? ''} className={inputClass} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ngày bắt đầu">
                <input required type="datetime-local" name="validFrom" defaultValue={toLocalInput(editing.validFrom)} className={inputClass} />
              </Field>
              <Field label="Ngày kết thúc">
                <input required type="datetime-local" name="validUntil" defaultValue={toLocalInput(editing.validUntil)} className={inputClass} />
              </Field>
            </div>
            <Field label="Giới hạn lượt dùng">
              <input required min={Math.max(1, editing.usedCount ?? 0)} type="number" name="usageLimit" defaultValue={editing.usageLimit ?? 100} className={inputClass} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Hủy
              </button>
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? 'Đang lưu...' : editing.id ? 'Lưu mã' : 'Tạo mã'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Xác nhận xóa mã giảm giá"
        message={confirmDelete ? `Xóa mã ${confirmDelete.code}?` : ''}
        confirmLabel="Xác nhận xóa"
        busy={busy}
        onConfirm={removeCoupon}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  )
}

export function AdminUsersPage() {
  const [filters, setFilters] = useState({ keyword: '', role: '', active: '', page: 0 })
  const keyword = useDebouncedValue(filters.keyword.trim())
  const params = { ...filters, keyword, size: USER_PAGE_SIZE }
  const { items, pageInfo, loading, error, refresh } = useAdminList(
    () => adminApi.getUsers(params),
    JSON.stringify(params),
  )
  const filter = (patch) => setFilters((current) => ({ ...current, ...patch, page: 0 }))
  const isFiltering = Boolean(filters.keyword || filters.role || filters.active)
  const [actionError, setActionError] = useState('')
  const [pending, setPending] = useState(null) // { user, role } đổi quyền | { user } khóa tài khoản
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const { user: me } = useAuth()
  // Đổi vai trò khi đang lọc có thể làm trang cuối hết người.
  const lastPage = Math.max(0, pageInfo.totalPages - 1)
  if (!loading && !error && filters.page > lastPage) setFilters({ ...filters, page: lastPage })

  // Tự khóa hoặc tự hạ quyền là mất luôn đường vào trang quản trị.
  const isMe = (r) => Boolean(me) && (r.id ?? r.userId) === (me.id ?? me.userId)

  async function changeRole(user, role) {
    setActionError('')
    try {
      await adminApi.updateUserRole(user.id ?? user.userId, role)
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    }
  }

  async function toggleStatus(user) {
    setActionError('')
    try {
      await adminApi.updateUserStatus(user.id ?? user.userId, !user.isActive)
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    }
  }

  async function createUser(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget).entries())
    if (body.password.length < 8) return setCreateError('Mật khẩu cần ít nhất 8 ký tự.')
    setCreateError('')
    setBusy(true)
    try {
      await adminApi.createUser({ ...body, isActive: true })
      setCreating(false)
      refresh()
    } catch (err) {
      setCreateError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function confirmPending() {
    setBusy(true)
    if (pending.role) await changeRole(pending.user, pending.role)
    else await toggleStatus(pending.user)
    setBusy(false)
    setPending(null)
  }

  return (
    <div className="space-y-5">
      <PageHeading
        title="Tài khoản"
        action={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setCreateError('')
              setCreating(true)
            }}
          >
            + Tạo tài khoản
          </button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <Field label="Tìm tài khoản">
            <input
              type="search"
              className={inputClass}
              placeholder="Tên, email hoặc số điện thoại"
              value={filters.keyword}
              onChange={(event) => filter({ keyword: event.target.value })}
            />
          </Field>
        </div>
        <Field label="Vai trò">
          <select className={inputClass} value={filters.role} onChange={(event) => filter({ role: event.target.value })}>
            <option value="">Tất cả vai trò</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </Field>
        <Field label="Trạng thái">
          <select className={inputClass} value={filters.active} onChange={(event) => filter({ active: event.target.value })}>
            <option value="">Tất cả trạng thái</option>
            <option value="true">Hoạt động</option>
            <option value="false">Đã khóa</option>
          </select>
        </Field>
      </div>
      {actionError && <Notice error={actionError} />}
      <Notice error={error} loading={loading} retry={refresh} />
      {(items.length > 0 || (!loading && !error)) && <DataTable
        rows={items}
        empty={isFiltering ? 'Không có tài khoản nào khớp bộ lọc.' : undefined}
        columns={[
          { key: 'fullName', label: 'Họ tên', render: (r) => r.fullName ?? r.name ?? '—' },
          { key: 'email', label: 'Email' },
          { key: 'phone', label: 'Số điện thoại' },
          {
            key: 'role',
            label: 'Vai trò',
            render: (r) => (
              <select
                aria-label={`Vai trò ${r.email ?? r.id}`}
                className={inputClass}
                value={r.role ?? 'CUSTOMER'}
                disabled={isMe(r)}
                onChange={(event) => setPending({ user: r, role: event.target.value })}
              >
                <option value="CUSTOMER">Khách hàng</option>
                <option value="STAFF">Nhân viên</option>
                <option value="ADMIN">Quản trị</option>
              </select>
            ),
          },
          {
            key: 'isActive',
            label: 'Trạng thái',
            render: (r) =>
              r.isActive ? (
                <span className="badge-success">Hoạt động</span>
              ) : (
                <span className="badge-error">Đã khóa</span>
              ),
          },
          {
            key: 'actions',
            label: 'Thao tác',
            render: (r) => isMe(r) ? (
              <span className="text-text-muted">Tài khoản của bạn</span>
            ) : (
              <button
                type="button"
                className="min-h-11 px-1 font-medium text-brand-700 hover:underline"
                onClick={() => (r.isActive ? setPending({ user: r }) : toggleStatus(r))}
              >
                {r.isActive ? 'Khóa tài khoản' : 'Mở khóa'}
              </button>
            ),
          },
        ]}
      />}
      {!error && (
        <div className="space-y-2">
          <p className="text-sm text-text-muted" aria-live="polite">
            {loading ? '' : `${pageInfo.totalElements.toLocaleString('vi-VN')} tài khoản`}
          </p>
          <Pagination
            page={filters.page}
            totalPages={pageInfo.totalPages}
            disabled={loading}
            onChange={(page) => setFilters((current) => ({ ...current, page }))}
          />
        </div>
      )}
      {creating && (
        <Modal title="Tạo tài khoản" onClose={() => setCreating(false)}>
          <form onSubmit={createUser} className="space-y-3">
            {createError && <Notice error={createError} />}
            <Field label="Họ tên">
              <input name="fullName" required maxLength={100} className={inputClass} />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required maxLength={150} autoComplete="off" className={inputClass} />
            </Field>
            <Field label="Số điện thoại">
              <input name="phone" type="tel" pattern="[0-9+\-\s]{8,20}" className={inputClass} />
            </Field>
            <Field label="Mật khẩu">
              <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
            </Field>
            <Field label="Vai trò">
              <select name="role" defaultValue="STAFF" className={inputClass}>
                <option value="STAFF">Nhân viên</option>
                <option value="ADMIN">Quản trị</option>
                <option value="CUSTOMER">Khách hàng</option>
              </select>
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setCreating(false)}>
                Hủy
              </button>
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? 'Đang tạo...' : 'Tạo tài khoản'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      <ConfirmDialog
        open={Boolean(pending)}
        title={pending?.role ? 'Xác nhận đổi vai trò' : 'Xác nhận khóa tài khoản'}
        message={
          pending
            ? pending.role
              ? `Đổi vai trò của ${pending.user.email} thành ${ROLE_LABELS[pending.role]}?`
              : `${pending.user.email} sẽ không đăng nhập được cho tới khi mở khóa.`
            : ''
        }
        confirmLabel={pending?.role ? 'Đổi vai trò' : 'Khóa'}
        tone={pending?.role ? 'primary' : 'danger'}
        busy={busy}
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />
    </div>
  )
}
