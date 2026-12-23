import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../../api/admin'
import { formatCurrencyVND, formatDateTime } from '../../utils/format'

const messageOf = (error) => error?.response?.data?.message ?? error?.message ?? 'Đã xảy ra lỗi. Vui lòng thử lại.'
const listOf = (data) => Array.isArray(data?.items) ? data.items : (Array.isArray(data?.content) ? data.content : (Array.isArray(data) ? data : []))

function useAdminList(load, deps = []) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const refresh = useCallback(() => setReload((value) => value + 1), [])
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    load().then((result) => { if (active) setItems(listOf(result)) })
      .catch((err) => { if (active) setError(messageOf(err)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [...deps, reload])
  return { items, setItems, loading, error, refresh }
}

function PageHeading({ title, description, action }) {
  return <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">{title}</h1><p className="mt-1 text-sm text-slate-500">{description}</p></div>{action}</div>
}
function Notice({ error, loading, retry }) {
  if (loading) return <div className="card p-6 text-sm text-slate-500">Đang tải dữ liệu...</div>
  if (error) return <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-red-700">{error}<button className="btn-ghost" onClick={retry}>Thử lại</button></div>
  return null
}
function DataTable({ columns, rows, empty = 'Chưa có dữ liệu.' }) {
  return <div className="card overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.length ? rows.map((row, index) => <tr key={row.id ?? row.userId ?? row.productId ?? index} className="hover:bg-slate-50">{columns.map((column) => <td key={column.key} className="px-4 py-3">{column.render ? column.render(row) : (row[column.key] ?? '—')}</td>)}</tr>) : <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-slate-500">{empty}</td></tr>}</tbody></table></div>
}
function Field({ label, children }) { return <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">{label}</span>{children}</label> }
const inputClass = 'min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
function Modal({ title, onClose, children }) { return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button type="button" className="rounded-lg px-3 py-1 text-slate-500 hover:bg-slate-100" onClick={onClose}>✕</button></div>{children}</section></div> }

export function AdminDashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [range, setRange] = useState('30')
  const [reload, setReload] = useState(0)
  useEffect(() => { let active = true; setLoading(true); setError(''); adminApi.getRevenue({ period: range }).then((value) => { if (active) setData(value) }).catch((err) => { if (active) setError(messageOf(err)) }).finally(() => { if (active) setLoading(false) }); return () => { active = false } }, [range, reload])
  const revenue = Number(data?.totalRevenue ?? data?.revenue ?? data?.total ?? 0)
  const orders = Number(data?.totalOrders ?? data?.orders ?? 0)
  const average = Number(data?.averageOrderValue ?? data?.averageOrder ?? (orders ? revenue / orders : 0))
  const series = data?.dailyRevenue ?? data?.revenueByDate ?? data?.chart ?? []
  return <div className="space-y-6"><PageHeading title="Dashboard doanh thu" description="Tổng quan kết quả kinh doanh của SmartBuild PC." action={<select aria-label="Khoảng thời gian" className={inputClass + ' w-auto'} value={range} onChange={(event) => setRange(event.target.value)}><option value="7">7 ngày gần đây</option><option value="30">30 ngày gần đây</option><option value="90">90 ngày gần đây</option><option value="365">12 tháng gần đây</option></select>} /><Notice error={error} loading={loading} retry={() => setReload((value) => value + 1)} />{!loading && !error && <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><Metric title="Tổng doanh thu" value={formatCurrencyVND(revenue)} /><Metric title="Tổng đơn hàng" value={orders.toLocaleString('vi-VN')} /><Metric title="Giá trị đơn trung bình" value={formatCurrencyVND(average)} /></div><section className="card p-5"><h2 className="font-bold">Doanh thu theo thời gian</h2>{series.length ? <div className="mt-5 flex h-64 items-end gap-2 border-b border-slate-200 px-2">{series.map((point, index) => { const amount = Number(point.revenue ?? point.amount ?? point.total ?? 0); const max = Math.max(...series.map((entry) => Number(entry.revenue ?? entry.amount ?? entry.total ?? 0)), 1); return <div key={point.date ?? point.label ?? index} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><span className="hidden text-[10px] text-slate-500 group-hover:block">{formatCurrencyVND(amount)}</span><div title={`${point.date ?? point.label ?? ''}: ${formatCurrencyVND(amount)}`} className="w-full max-w-12 rounded-t bg-brand-500" style={{ height: `${Math.max(3, amount / max * 190)}px` }} /><span className="max-w-full truncate text-[10px] text-slate-500">{point.date ?? point.label ?? ''}</span></div> })}</div> : <p className="mt-5 rounded-lg bg-slate-50 p-8 text-center text-sm text-slate-500">Chưa có dữ liệu biểu đồ trong phản hồi API.</p>}</section></>}</div>
}
function Metric({ title, value }) { return <div className="card p-5"><p className="text-sm text-slate-500">{title}</p><p className="mt-2 text-2xl font-bold text-ink">{value}</p></div> }

export function AdminProductsPage() {
  const { items, loading, error, refresh } = useAdminList(() => adminApi.getProducts({ page: 0, size: 50 }))
  const [keyword, setKeyword] = useState('')
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const rows = items.filter((item) => `${item.name ?? ''} ${item.sku ?? ''}`.toLowerCase().includes(keyword.toLowerCase()))
  async function save(event) { event.preventDefault(); const form = new FormData(event.currentTarget); const body = Object.fromEntries(form.entries()); body.price = Number(body.price); body.stockQuantity = Number(body.stockQuantity); setBusy(true); try { if (editing?.id) await adminApi.updateProduct(editing.id, body); else await adminApi.createProduct(body); setEditing(null); refresh() } catch (err) { window.alert(messageOf(err)) } finally { setBusy(false) } }
  async function remove(item) { if (!window.confirm(`Xóa sản phẩm "${item.name}"?`)) return; try { await adminApi.deleteProduct(item.id); refresh() } catch (err) { window.alert(messageOf(err)) } }
  return <div className="space-y-5"><PageHeading title="Quản lý sản phẩm" description="Tạo mới, cập nhật và xóa sản phẩm trong cửa hàng." action={<button className="btn-primary" onClick={() => setEditing({})}>+ Thêm sản phẩm</button>} /><div className="max-w-sm"><input className={inputClass} placeholder="Tìm theo tên hoặc SKU..." value={keyword} onChange={(event) => setKeyword(event.target.value)} /></div><Notice error={error} loading={loading} retry={refresh} /><DataTable rows={rows} columns={[{ key: 'name', label: 'Sản phẩm' }, { key: 'sku', label: 'SKU' }, { key: 'categoryName', label: 'Danh mục', render: (r) => r.categoryName ?? r.category?.name ?? r.categoryCode ?? '—' }, { key: 'price', label: 'Giá bán', render: (r) => formatCurrencyVND(Number(r.price ?? 0)) }, { key: 'stockQuantity', label: 'Tồn kho', render: (r) => r.stockQuantity ?? r.stock ?? 0 }, { key: 'status', label: 'Trạng thái' }, { key: 'actions', label: 'Thao tác', render: (r) => <div className="flex gap-3"><button className="font-medium text-brand-700" onClick={() => setEditing(r)}>Sửa</button><button className="font-medium text-red-600" onClick={() => remove(r)}>Xóa</button></div> }]} />{editing && <Modal title={editing.id ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm'} onClose={() => setEditing(null)}><form onSubmit={save} className="space-y-3"><Field label="Tên sản phẩm"><input required name="name" defaultValue={editing.name ?? ''} className={inputClass} /></Field><Field label="SKU"><input name="sku" defaultValue={editing.sku ?? ''} className={inputClass} /></Field><Field label="Mã danh mục"><input required name="categoryCode" defaultValue={editing.categoryCode ?? ''} placeholder="CPU, GPU, RAM..." className={inputClass} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Giá bán (VND)"><input required min="0" type="number" name="price" defaultValue={editing.price ?? 0} className={inputClass} /></Field><Field label="Tồn kho"><input min="0" type="number" name="stockQuantity" defaultValue={editing.stockQuantity ?? 0} className={inputClass} /></Field></div><Field label="Trạng thái"><select name="status" defaultValue={editing.status ?? 'ACTIVE'} className={inputClass}><option value="ACTIVE">Đang bán</option><option value="OUT_OF_STOCK">Hết hàng</option><option value="DISCONTINUED">Ngừng kinh doanh</option></select></Field><div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Hủy</button><button disabled={busy} className="btn-primary">{busy ? 'Đang lưu...' : 'Lưu sản phẩm'}</button></div></form></Modal>}</div>
}

export function AdminCategoriesPage() {
  const { items, loading, error, refresh } = useAdminList(() => adminApi.getCategories({ page: 0, size: 100 }))
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  async function save(event) { event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget).entries()); setBusy(true); try { if (editing.id) await adminApi.updateCategory(editing.id, body); else await adminApi.createCategory(body); setEditing(null); refresh() } catch (err) { window.alert(messageOf(err)) } finally { setBusy(false) } }
  async function remove(item) { if (!window.confirm(`Xóa danh mục "${item.name}"?`)) return; try { await adminApi.deleteCategory(item.id); refresh() } catch (err) { window.alert(messageOf(err)) } }
  return <div className="space-y-5"><PageHeading title="Quản lý danh mục" description="Quản lý các nhóm linh kiện trong cửa hàng." action={<button className="btn-primary" onClick={() => setEditing({})}>+ Thêm danh mục</button>} /><Notice error={error} loading={loading} retry={refresh} /><DataTable rows={items} columns={[{ key: 'name', label: 'Tên danh mục' }, { key: 'code', label: 'Mã danh mục' }, { key: 'description', label: 'Mô tả' }, { key: 'actions', label: 'Thao tác', render: (r) => <div className="flex gap-3"><button className="text-brand-700" onClick={() => setEditing(r)}>Sửa</button><button className="text-red-600" onClick={() => remove(r)}>Xóa</button></div> }]} />{editing && <Modal title={editing.id ? 'Sửa danh mục' : 'Thêm danh mục'} onClose={() => setEditing(null)}><form onSubmit={save} className="space-y-3"><Field label="Tên danh mục"><input name="name" required className={inputClass} defaultValue={editing.name ?? ''} /></Field><Field label="Mã danh mục"><input name="code" required className={inputClass} defaultValue={editing.code ?? ''} /></Field><Field label="Mô tả"><textarea name="description" rows="3" className={inputClass} defaultValue={editing.description ?? ''} /></Field><div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Hủy</button><button disabled={busy} className="btn-primary">{busy ? 'Đang lưu...' : 'Lưu danh mục'}</button></div></form></Modal>}</div>
}

export function AdminCouponsPage() {
  const { items, loading, error, refresh } = useAdminList(() => adminApi.getCoupons({ page: 0, size: 100 }))
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  async function save(event) { event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget).entries()); body.discountValue = Number(body.discountValue); body.maxDiscount = body.maxDiscount ? Number(body.maxDiscount) : null; body.minOrderValue = Number(body.minOrderValue || 0); body.usageLimit = Number(body.usageLimit || 0); setBusy(true); try { await adminApi.createCoupon(body); setEditing(false); refresh() } catch (err) { window.alert(messageOf(err)) } finally { setBusy(false) } }
  async function toggle(item) { const status = String(item.status).toUpperCase() === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'; try { await adminApi.updateCouponStatus(item.id, status); refresh() } catch (err) { window.alert(messageOf(err)) } }
  return <div className="space-y-5"><PageHeading title="Quản lý coupon" description="Tạo mã giảm giá và bật/tắt chương trình khuyến mãi." action={<button className="btn-primary" onClick={() => setEditing(true)}>+ Tạo coupon</button>} /><Notice error={error} loading={loading} retry={refresh} /><DataTable rows={items} columns={[{ key: 'code', label: 'Mã coupon' }, { key: 'discountType', label: 'Loại giảm' }, { key: 'discountValue', label: 'Giá trị', render: (r) => r.discountType === 'PERCENTAGE' ? `${r.discountValue}%` : formatCurrencyVND(Number(r.discountValue ?? 0)) }, { key: 'startDate', label: 'Bắt đầu', render: (r) => formatDateTime(r.startDate) }, { key: 'endDate', label: 'Kết thúc', render: (r) => formatDateTime(r.endDate) }, { key: 'status', label: 'Trạng thái' }, { key: 'actions', label: 'Thao tác', render: (r) => <button className="font-medium text-brand-700" onClick={() => toggle(r)}>{String(r.status).toUpperCase() === 'ACTIVE' ? 'Tắt' : 'Bật'}</button> }]} />{editing && <Modal title="Tạo coupon" onClose={() => setEditing(false)}><form onSubmit={save} className="space-y-3"><Field label="Mã coupon"><input required name="code" className={inputClass} /></Field><Field label="Loại giảm giá"><select name="discountType" className={inputClass}><option value="PERCENTAGE">Theo phần trăm</option><option value="FIXED_AMOUNT">Số tiền cố định</option></select></Field><Field label="Giá trị giảm"><input required min="1" type="number" name="discountValue" className={inputClass} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Đơn tối thiểu"><input min="0" type="number" name="minOrderValue" defaultValue="0" className={inputClass} /></Field><Field label="Giảm tối đa"><input min="0" type="number" name="maxDiscount" className={inputClass} /></Field></div><div className="grid grid-cols-2 gap-3"><Field label="Ngày bắt đầu"><input required type="datetime-local" name="startDate" className={inputClass} /></Field><Field label="Ngày kết thúc"><input required type="datetime-local" name="endDate" className={inputClass} /></Field></div><Field label="Giới hạn lượt dùng"><input min="0" type="number" name="usageLimit" defaultValue="0" className={inputClass} /></Field><div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Hủy</button><button disabled={busy} className="btn-primary">{busy ? 'Đang tạo...' : 'Tạo coupon'}</button></div></form></Modal>}</div>
}

export function AdminUsersPage() {
  const { items, loading, error, refresh } = useAdminList(() => adminApi.getUsers({ page: 0, size: 100 }))
  async function changeRole(user, role) { try { await adminApi.updateUserRole(user.id ?? user.userId, role); refresh() } catch (err) { window.alert(messageOf(err)) } }
  async function toggleStatus(user) { const status = String(user.status).toUpperCase() === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'; try { await adminApi.updateUserStatus(user.id ?? user.userId, status); refresh() } catch (err) { window.alert(messageOf(err)) } }
  return <div className="space-y-5"><PageHeading title="Quản lý tài khoản" description="Theo dõi người dùng và phân quyền CUSTOMER, STAFF, ADMIN." /><Notice error={error} loading={loading} retry={refresh} /><DataTable rows={items} columns={[{ key: 'fullName', label: 'Họ tên', render: (r) => r.fullName ?? r.name ?? '—' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Số điện thoại' }, { key: 'role', label: 'Vai trò', render: (r) => <select aria-label={`Vai trò ${r.email ?? r.id}`} className={inputClass} value={r.role ?? 'CUSTOMER'} onChange={(event) => changeRole(r, event.target.value)}><option value="CUSTOMER">CUSTOMER</option><option value="STAFF">STAFF</option><option value="ADMIN">ADMIN</option></select> }, { key: 'status', label: 'Trạng thái' }, { key: 'actions', label: 'Thao tác', render: (r) => <button className="font-medium text-brand-700" onClick={() => toggleStatus(r)}>{String(r.status).toUpperCase() === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa'}</button> }]} /></div>
}
