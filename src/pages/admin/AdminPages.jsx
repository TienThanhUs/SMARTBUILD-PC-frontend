import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../../api/admin'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { formatCurrencyVND, formatDateTime } from '../../utils/format'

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

function useAdminList(load) {
  const [items, setItems] = useState([])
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload])

  return { items, setItems, loading, error, refresh }
}

function PageHeading({ title, description, action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        <p className="mt-1 text-sm text-text-muted">{description}</p>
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
        <thead className="bg-surface-muted text-xs uppercase text-text-muted">
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className="px-4 py-3 font-semibold">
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

const inputClass =
  'min-h-11 w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100'

function Modal({ title, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-surface p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            className="inline-flex size-11 items-center justify-center rounded-xl text-text-muted hover:bg-surface-muted"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

function toIsoDate(date) {
  return date.toISOString().slice(0, 10)
}

function buildDateRange(days) {
  const to = new Date()
  const from = new Date(to)
  from.setDate(from.getDate() - Math.max(1, Number(days) - 1))
  return { from: toIsoDate(from), to: toIsoDate(to), groupBy: Number(days) > 90 ? 'MONTH' : 'DAY' }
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
  const series = Array.isArray(data?.timeline) ? data.timeline : []
  const topProducts = Array.isArray(data?.topProducts) ? data.topProducts : []

  return (
    <div className="space-y-6">
      <PageHeading
        title="Dashboard doanh thu"
        description="Tổng quan kết quả kinh doanh của SmartBuild PC."
        action={
          <select
            aria-label="Khoảng thời gian"
            className={`${inputClass} w-auto`}
            value={range}
            onChange={(event) => handleRangeChange(event.target.value)}
          >
            <option value="7">7 ngày gần đây</option>
            <option value="30">30 ngày gần đây</option>
            <option value="90">90 ngày gần đây</option>
            <option value="365">12 tháng gần đây</option>
          </select>
        }
      />

      <Notice error={error} loading={loading} retry={handleRetry} />

      {!loading && !error && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Metric title="Tổng doanh thu" value={formatCurrencyVND(revenue)} />
            <Metric title="Tổng đơn hàng" value={orders.toLocaleString('vi-VN')} />
            <Metric title="Giá trị đơn trung bình" value={formatCurrencyVND(average)} />
          </div>

          <section className="card p-5">
            <h2 className="font-bold text-ink">Doanh thu theo thời gian</h2>
            {series.length ? (
              <div className="mt-5 flex h-64 items-end gap-2 border-b border-border px-2">
                {series.map((point, index) => {
                  const amount = Number(point.revenue ?? 0)
                  const max = Math.max(...series.map((entry) => Number(entry.revenue ?? 0)), 1)
                  const label = point.period ?? ''
                  return (
                    <div
                      key={label || index}
                      className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2"
                    >
                      <span className="hidden text-[10px] text-text-muted group-hover:block">
                        {formatCurrencyVND(amount)}
                      </span>
                      <div
                        title={`${label}: ${formatCurrencyVND(amount)} (${point.orderCount ?? 0} đơn)`}
                        className="w-full max-w-12 rounded-t bg-brand-600"
                        style={{ height: `${Math.max(4, (amount / max) * 190)}px` }}
                      />
                      <span className="max-w-full truncate text-[10px] text-text-muted">{label}</span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="mt-5 rounded-lg bg-surface-muted p-8 text-center text-sm text-text-muted">
                Chưa có dữ liệu biểu đồ trong khoảng thời gian này.
              </p>
            )}
          </section>

          {topProducts.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-bold text-ink">Sản phẩm bán chạy</h2>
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

function Metric({ title, value }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-text-muted">{title}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{value}</p>
    </div>
  )
}

export function AdminProductsPage() {
  const { items, loading, error, refresh } = useAdminList(() => adminApi.getProducts({ page: 0, size: 100 }))
  const [categories, setCategories] = useState([])
  const [keyword, setKeyword] = useState('')
  const [editing, setEditing] = useState(null)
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

  const rows = items.filter((item) =>
    `${item.name ?? ''} ${item.brand ?? ''} ${item.categoryCode ?? ''}`
      .toLowerCase()
      .includes(keyword.toLowerCase()),
  )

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
        title="Quản lý sản phẩm"
        description="Tạo mới, cập nhật và ngừng kinh doanh sản phẩm trong cửa hàng."
        action={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setActionError('')
              setEditing({})
            }}
          >
            + Thêm sản phẩm
          </button>
        }
      />

      <div className="max-w-sm">
        <label className="sr-only" htmlFor="admin-product-search">
          Tìm sản phẩm
        </label>
        <input
          id="admin-product-search"
          className={inputClass}
          placeholder="Tìm theo tên, hãng hoặc danh mục..."
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
      </div>

      {actionError && !editing && <Notice error={actionError} />}
      <Notice error={error} loading={loading} retry={refresh} />

      <DataTable
        rows={rows}
        columns={[
          { key: 'name', label: 'Sản phẩm' },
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
          { key: 'status', label: 'Trạng thái' },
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
      />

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
                defaultValue={editing.categoryId ?? ''}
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
            <Field label="Thương hiệu">
              <input name="brand" defaultValue={editing.brand ?? ''} className={inputClass} />
            </Field>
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
                <option value="INACTIVE">Ẩn / Ngừng bán (INACTIVE)</option>
              </select>
            </Field>
            <Field label="URL ảnh">
              <input name="imageUrl" defaultValue={editing.imageUrl ?? ''} className={inputClass} />
            </Field>
            <Field label="Mô tả">
              <textarea name="description" rows="2" defaultValue={editing.description ?? ''} className={inputClass} />
            </Field>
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
        title="Quản lý danh mục"
        description="Quản lý các nhóm linh kiện trong cửa hàng."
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
      <DataTable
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
      />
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
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  async function save(event) {
    event.preventDefault()
    setActionError('')
    const raw = Object.fromEntries(new FormData(event.currentTarget).entries())
    const body = {
      code: raw.code?.trim().toUpperCase(),
      discountType: raw.discountType,
      discountValue: Number(raw.discountValue),
      minOrderValue: Number(raw.minOrderValue || 0),
      maxDiscountAmount: raw.maxDiscountAmount ? Number(raw.maxDiscountAmount) : null,
      usageLimit: Math.max(1, Number(raw.usageLimit || 1)),
      validFrom: new Date(raw.validFrom).toISOString(),
      validUntil: new Date(raw.validUntil).toISOString(),
      isActive: true,
    }
    setBusy(true)
    try {
      await adminApi.createCoupon(body)
      setEditing(false)
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  async function toggle(item) {
    setActionError('')
    try {
      await adminApi.updateCouponStatus(item.id, !Boolean(item.isActive))
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    }
  }

  return (
    <div className="space-y-5">
      <PageHeading
        title="Quản lý coupon"
        description="Tạo mã giảm giá và bật/tắt chương trình khuyến mãi."
        action={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setActionError('')
              setEditing(true)
            }}
          >
            + Tạo coupon
          </button>
        }
      />
      {actionError && !editing && <Notice error={actionError} />}
      <Notice error={error} loading={loading} retry={refresh} />
      <DataTable
        rows={items}
        columns={[
          { key: 'code', label: 'Mã coupon' },
          { key: 'discountType', label: 'Loại giảm' },
          {
            key: 'discountValue',
            label: 'Giá trị',
            render: (r) =>
              r.discountType === 'PERCENTAGE'
                ? `${r.discountValue}%`
                : formatCurrencyVND(Number(r.discountValue ?? 0)),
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
              <button
                type="button"
                className="min-h-11 px-1 font-medium text-brand-700 hover:underline"
                onClick={() => toggle(r)}
              >
                {r.isActive ? 'Tắt' : 'Bật'}
              </button>
            ),
          },
        ]}
      />
      {editing && (
        <Modal title="Tạo coupon" onClose={() => setEditing(false)}>
          <form onSubmit={save} className="space-y-3">
            {actionError && <Notice error={actionError} />}
            <Field label="Mã coupon">
              <input required name="code" placeholder="VD: SUMMER2026" className={inputClass} />
            </Field>
            <Field label="Loại giảm giá">
              <select name="discountType" className={inputClass}>
                <option value="PERCENTAGE">Theo phần trăm</option>
                <option value="FIXED_AMOUNT">Số tiền cố định</option>
              </select>
            </Field>
            <Field label="Giá trị giảm">
              <input required min="1" type="number" name="discountValue" className={inputClass} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Đơn tối thiểu">
                <input min="0" type="number" name="minOrderValue" defaultValue="0" className={inputClass} />
              </Field>
              <Field label="Giảm tối đa">
                <input min="0" type="number" name="maxDiscountAmount" className={inputClass} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ngày bắt đầu">
                <input required type="datetime-local" name="validFrom" className={inputClass} />
              </Field>
              <Field label="Ngày kết thúc">
                <input required type="datetime-local" name="validUntil" className={inputClass} />
              </Field>
            </div>
            <Field label="Giới hạn lượt dùng">
              <input required min="1" type="number" name="usageLimit" defaultValue="100" className={inputClass} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>
                Hủy
              </button>
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? 'Đang tạo...' : 'Tạo coupon'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

export function AdminUsersPage() {
  const { items, loading, error, refresh } = useAdminList(() => adminApi.getUsers({ page: 0, size: 100 }))
  const [actionError, setActionError] = useState('')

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
      await adminApi.updateUserStatus(user.id ?? user.userId, !Boolean(user.isActive))
      refresh()
    } catch (err) {
      setActionError(messageOf(err))
    }
  }

  return (
    <div className="space-y-5">
      <PageHeading
        title="Quản lý tài khoản"
        description="Theo dõi người dùng và phân quyền CUSTOMER, STAFF, ADMIN."
      />
      {actionError && <Notice error={actionError} />}
      <Notice error={error} loading={loading} retry={refresh} />
      <DataTable
        rows={items}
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
                onChange={(event) => changeRole(r, event.target.value)}
              >
                <option value="CUSTOMER">CUSTOMER</option>
                <option value="STAFF">STAFF</option>
                <option value="ADMIN">ADMIN</option>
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
            render: (r) => (
              <button
                type="button"
                className="min-h-11 px-1 font-medium text-brand-700 hover:underline"
                onClick={() => toggleStatus(r)}
              >
                {r.isActive ? 'Khóa tài khoản' : 'Mở khóa'}
              </button>
            ),
          },
        ]}
      />
    </div>
  )
}
