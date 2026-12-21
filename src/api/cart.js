import { apiClient } from './client'

export const COUPON_TYPES = Object.freeze(['PERCENTAGE', 'FIXED_AMOUNT'])

const unwrap = (response) => response.data?.data ?? response.data

function toNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function normalizeCartItem(raw = {}) {
  const product = raw.product ?? {}
  const quantity = toNumber(raw.quantity, 1)
  const unitPrice = toNumber(raw.unitPrice ?? raw.unit_price ?? raw.price ?? product.price)

  return {
    ...raw,
    id: raw.cartItemId ?? raw.cart_item_id ?? raw.id,
    itemType: String(raw.itemType ?? raw.item_type ?? 'PRODUCT').toUpperCase(),
    itemId: raw.itemId ?? raw.item_id ?? raw.productId ?? raw.product_id ?? product.id,
    name: raw.productName ?? raw.product_name ?? raw.name ?? product.name ?? 'Sản phẩm',
    imageUrl: raw.imageUrl ?? raw.image_url ?? product.imageUrl ?? product.image_url ?? '',
    stockQuantity: toNumber(raw.stockQuantity ?? raw.stock_quantity ?? product.stockQuantity, Infinity),
    unitPrice,
    quantity,
    subtotal: toNumber(raw.subtotal ?? raw.totalPrice ?? raw.total_price, unitPrice * quantity),
  }
}

// Enum chuẩn của DB là PERCENTAGE / FIXED_AMOUNT; map thêm PERCENT / FIXED của prototype cũ.
const LEGACY_COUPON_TYPES = { PERCENT: 'PERCENTAGE', FIXED: 'FIXED_AMOUNT' }

export function normalizeCouponType(value) {
  const type = String(value ?? '').trim().toUpperCase()
  const mapped = LEGACY_COUPON_TYPES[type] ?? type
  return COUPON_TYPES.includes(mapped) ? mapped : null
}

// Response của POST /coupons/validate: chấp nhận coupon lồng trong { coupon } hoặc phẳng.
export function normalizeCoupon(raw, fallbackCode = '') {
  if (!raw || typeof raw !== 'object') return null
  const source = raw.coupon && typeof raw.coupon === 'object' ? { ...raw, ...raw.coupon } : raw
  const amount = source.discountAmount ?? source.discount_amount ?? source.discount

  return {
    code: String(source.code ?? source.couponCode ?? fallbackCode).toUpperCase(),
    discountType: normalizeCouponType(source.discountType ?? source.discount_type ?? source.type),
    discountValue: toNumber(source.discountValue ?? source.discount_value ?? source.value),
    maxDiscount: toNumber(source.maxDiscountAmount ?? source.max_discount_amount ?? source.maxDiscount, 0) || null,
    minOrderValue: toNumber(source.minOrderValue ?? source.min_order_value, 0),
    // Số tiền giảm backend đã tính cho orderTotal lúc validate (nếu có).
    validatedAmount: amount === undefined || amount === null ? null : toNumber(amount),
  }
}

// Giảm theo PERCENTAGE (chặn bởi max_discount_amount) hoặc FIXED_AMOUNT, không vượt tiền hàng.
export function calcDiscount(coupon, subtotal) {
  if (!coupon) return 0
  let discount
  if (coupon.discountType === 'PERCENTAGE') {
    discount = (subtotal * coupon.discountValue) / 100
    if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount)
  } else if (coupon.discountType === 'FIXED_AMOUNT') {
    discount = coupon.discountValue
  } else {
    discount = coupon.validatedAmount ?? 0
  }
  return Math.max(0, Math.min(Math.round(discount), subtotal))
}

export const EMPTY_CART = Object.freeze({
  items: [],
  coupon: null,
  subtotal: 0,
  discountAmount: 0,
  total: 0,
  totalQuantity: 0,
})

// Giỏ từ server chỉ gồm các dòng hàng; coupon do client giữ và gửi kèm khi đặt hàng.
export function normalizeCart(raw) {
  if (!raw || typeof raw !== 'object') return EMPTY_CART

  const rawItems = raw.items ?? raw.cartItems ?? raw.cart_items ?? []
  const items = Array.isArray(rawItems) ? rawItems.map(normalizeCartItem) : []
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0)

  return {
    ...EMPTY_CART,
    id: raw.id ?? raw.cartId,
    items,
    subtotal: toNumber(raw.subtotal ?? raw.subTotal, subtotal),
    total: toNumber(raw.subtotal ?? raw.subTotal, subtotal),
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
  }
}

// Tính lại giỏ ở client sau khi đổi items (dùng cho cập nhật lạc quan trước khi API trả về).
export function withItems(cart, items) {
  const next = items.map((item) => ({ ...item, subtotal: item.unitPrice * item.quantity }))
  const subtotal = next.reduce((sum, item) => sum + item.subtotal, 0)
  return {
    ...cart,
    items: next,
    subtotal,
    total: subtotal,
    totalQuantity: next.reduce((sum, item) => sum + item.quantity, 0),
  }
}

export function withCoupon(cart, coupon) {
  const discountAmount = calcDiscount(coupon, cart.subtotal)
  return { ...cart, coupon, discountAmount, total: cart.subtotal - discountAmount }
}

export const cartApi = {
  getCart: () => apiClient.get('/cart').then(unwrap),
  // Backend gộp trùng sản phẩm (UNIQUE cart_id, product_id). Gửi kèm itemType/itemId
  // theo spreadsheet; Jackson bỏ qua field thừa nên an toàn với cả hai bản.
  addItem: (productId, quantity = 1, itemType = 'PRODUCT') =>
    apiClient.post('/cart/items', { productId, itemType, itemId: productId, quantity }).then(unwrap),
  addBatch: (items) => apiClient.post('/cart/add-batch', { items }).then(unwrap),
  updateItem: (cartItemId, quantity) =>
    apiClient.patch(`/cart/items/${cartItemId}`, { quantity }).then(unwrap),
  removeItem: (cartItemId) => apiClient.delete(`/cart/items/${cartItemId}`).then(unwrap),
}

export const couponApi = {
  validate: (code, orderTotal) =>
    apiClient.post('/coupons/validate', { code, orderTotal }).then(unwrap),
}
