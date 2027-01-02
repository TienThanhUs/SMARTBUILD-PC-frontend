import { apiClient } from './client'
import { unwrapList } from '../utils/page'

// API cho Staff Portal theo sheet API (#35–#39). Các hàm normalize đọc nhiều
// tên field vì backend chưa chốt response (camelCase / snake_case).

const unwrap = (response) => response.data?.data ?? response.data

const pick = (...values) => values.find((v) => v !== undefined && v !== null && v !== '')

const cleanParams = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false))

function parseAddress(value) {
  if (!value) return {}
  if (typeof value === 'object') return value
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : { address: String(value) }
  } catch {
    return { address: String(value) }
  }
}

function normalizeItem(raw = {}) {
  const quantity = Number(pick(raw.quantity, 1))
  const price = Number(pick(raw.unitPrice, raw.unit_price, raw.price, raw.product?.price, 0))
  return {
    productId: pick(raw.productId, raw.product_id, raw.itemId, raw.product?.id),
    name: pick(raw.productName, raw.product_name, raw.name, raw.product?.name, 'Sản phẩm'),
    image: pick(raw.image, raw.productImageUrl, raw.imageUrl, raw.thumbnail, raw.product?.image, raw.product?.imageUrl) ?? null,
    price,
    quantity,
    subtotal: Number(pick(raw.subtotal, raw.totalPrice, raw.total_price, price * quantity)),
  }
}

export function normalizeStaffOrder(input) {
  const raw = input?.data ?? input?.order ?? input
  if (!raw || typeof raw !== 'object') return null

  const customer = typeof raw.customer === 'object' && raw.customer ? raw.customer : (raw.user ?? {})
  const items = pick(raw.items, raw.orderItems, raw.order_items) ?? []

  return {
    id: pick(raw.orderId, raw.id),
    code: pick(raw.orderCode, raw.order_code, raw.code, raw.orderId, raw.id),
    customerName: pick(
      typeof raw.customer === 'string' ? raw.customer : undefined,
      raw.customerName,
      raw.customer_name,
      customer.fullName,
      customer.name,
      raw.receiverName,
    ) ?? '',
    customerEmail: pick(raw.customerEmail, customer.email) ?? '',
    customerPhone: pick(raw.customerPhone, customer.phone) ?? '',
    createdAt: pick(raw.createdAt, raw.created_at, raw.orderDate) ?? null,
    total: Number(pick(raw.total, raw.finalPrice, raw.finalAmount, raw.final_amount, raw.totalAmount, 0)),
    subtotal: Number(pick(raw.subtotal, raw.subTotal, raw.totalAmount, 0)),
    discount: Number(pick(raw.discount, raw.discountAmount, raw.discount_amount, 0)),
    paymentMethod: String(pick(raw.paymentMethod, raw.payment_method, raw.payment?.method) ?? '').toUpperCase(),
    paymentStatus: String(pick(raw.paymentStatus, raw.payment_status, raw.payment?.status) ?? '').toUpperCase(),
    rawStatus: String(pick(raw.status, raw.orderStatus) ?? ''),
    statusHistory: Array.isArray(raw.statusHistory) ? raw.statusHistory : [],
    cancelReason: pick(raw.cancelReason, raw.cancel_reason, raw.reason) ?? '',
    items: Array.isArray(items) ? items.map(normalizeItem) : [],
    shippingAddress: parseAddress(
      pick(raw.address, raw.shippingAddressSnapshot, raw.shipping_address_snapshot, raw.shippingAddress),
    ),
    note: pick(raw.note) ?? '',
  }
}

export function normalizeInventoryItem(raw = {}) {
  const category = raw.category
  return {
    productId: pick(raw.productId, raw.product_id, raw.id),
    name: pick(raw.name, raw.productName, raw.product_name, 'Sản phẩm'),
    category: pick(typeof category === 'object' ? category?.name : category, raw.categoryName, raw.category_name) ?? '',
    image: pick(raw.image, raw.imageUrl, raw.thumbnail, Array.isArray(raw.images) ? raw.images[0] : undefined) ?? null,
    quantity: Number(pick(raw.stock, raw.stockQuantity, raw.stock_quantity, raw.quantity, 0)),
  }
}

export const staffApi = {
  async getOrders({ page = 0, size = 20, status, keyword, from, to } = {}) {
    const response = await apiClient.get('/staff/orders', {
      params: cleanParams({ page, size, status, keyword, from, to }),
    })
    return unwrapList(response.data, normalizeStaffOrder)
  },

  async getOrder(id) {
    const response = await apiClient.get(`/staff/orders/${id}`)
    return normalizeStaffOrder(unwrap(response))
  },

  // Sheet #37: body { status }, response { orderId, status }. Trả raw để trang
  // tự quyết định có cần tải lại chi tiết hay không.
  async updateOrderStatus(id, status) {
    const response = await apiClient.patch(`/staff/orders/${id}/status`, { status })
    return unwrap(response)
  },

  async getInventory({ page = 0, size = 20, categoryId, keyword, lowStock } = {}) {
    const response = await apiClient.get('/staff/inventory', {
      // backend lỗi 500 khi thiếu sortBy nên luôn gửi kèm
      params: cleanParams({ page, size, categoryId, keyword, lowStock, sortBy: lowStock ? 'stockQuantity' : 'id' }),
    })
    return unwrapList(response.data, normalizeInventoryItem)
  },

  async getCategories() {
    const response = await apiClient.get('/categories')
    const data = unwrap(response)
    const list = Array.isArray(data) ? data : (data?.items ?? data?.content ?? [])
    return list.map((c) => ({ id: pick(c.id, c.categoryId), name: pick(c.name, c.categoryName, c.code) ?? '' }))
  },

  // Sheet #39: body { change (±), reason }, response { productId, stock, change, reason }.
  async adjustStock(productId, { delta, reason }) {
    const response = await apiClient.post(`/staff/inventory/${productId}/adjust`, {
      change: delta,
      reason: reason.trim(),
    })
    return unwrap(response)
  },
}
