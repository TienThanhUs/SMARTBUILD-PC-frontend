
export const PRODUCT_CATEGORIES = Object.freeze([
  'CPU',
  'MAINBOARD',
  'RAM',
  'GPU',
  'PSU',
  'STORAGE',
  'CASE',
  'COOLER',
])

export const STOCK_STATUSES = Object.freeze([
  'ACTIVE',
  'OUT_OF_STOCK',
  'DISCONTINUED',
])

function toNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') {
    return fallback
  }

  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function normalizeCategory(raw = {}) {
  const category =
    raw.categoryCode ??
    raw.category_code ??
    raw.category?.code ??
    raw.category?.categoryCode ??
    (typeof raw.category === 'string' ? raw.category : '')

  return String(category).trim().toUpperCase()
}

export function parseSpecs(specs) {
  if (!specs) return {}

  if (typeof specs === 'object') {
    return !Array.isArray(specs) ? specs : {}
  }

  if (typeof specs === 'string') {
    try {
      const parsed = JSON.parse(specs)

      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed
      }

      return {}
    } catch {
      return { description: specs }
    }
  }

  return {}
}

export function normalizeProduct(raw = {}) {
  const category = normalizeCategory(raw)

  const status = String(
    raw.status ?? raw.stockStatus ?? raw.stock_status ?? ''
  ).trim().toUpperCase()

  const price = toNumber(raw.price ?? raw.salePrice ?? raw.sale_price)

  return {
    ...raw,

    id: raw.id ?? raw.productId ?? raw.product_id,

    name: raw.name ?? raw.productName ?? raw.product_name ?? '',

    category,
    categoryCode: category,

    categoryName:
      raw.categoryName ??
      raw.category_name ??
      raw.category?.name ??
      raw.category?.displayName ??
      category,

    price,

    originalPrice: toNumber(
      raw.originalPrice ??
      raw.original_price ??
      raw.listPrice ??
      raw.list_price,
      price
    ),

    imageUrl:
      raw.imageUrl ??
      raw.image_url ??
      raw.thumbnailUrl ??
      raw.thumbnail_url ??
      '',

    stockQuantity: toNumber(
      raw.stockQuantity ??
      raw.stock_quantity
    ),

    status: STOCK_STATUSES.includes(status) ? status : null,

    specs: parseSpecs(raw.specs),

    avgRating: toNumber(
      raw.avgRating ??
      raw.averageRating ??
      raw.average_rating
    ),

    reviewCount: toNumber(
      raw.reviewCount ??
      raw.review_count
    ),
  }
}

export function unwrapPage(data) {
  if (Array.isArray(data)) {
    const items = data.map(normalizeProduct)

    return {
      items,
      page: 0,
      size: items.length,
      totalPages: 1,
      totalElements: items.length,
    }
  }

  const source = data ?? {}

  const rawItems =
    source.items ??
    source.content ??
    source.products ??
    source.data ??
    []

  const items = Array.isArray(rawItems)
    ? rawItems.map(normalizeProduct)
    : []

  const page = toNumber(
    source.page ?? source.number
  )

  const totalElements = toNumber(
    source.totalElements ?? source.totalItems ?? source.total,
    items.length
  )

  const size = toNumber(
    source.size,
    items.length
  )

  const totalPages = toNumber(
    source.totalPages,
    size > 0
      ? Math.ceil(totalElements / size)
      : 1
  )

  return {
    ...source,
    items,
    page,
    size,
    totalPages,
    totalElements,
  }
}
