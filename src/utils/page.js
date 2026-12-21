// Chuẩn hóa response dạng danh sách có phân trang. Nhận được mảng thuần,
// Spring Page ({content, number, ...}) và dạng của sheet API ({items, page, ...}),
// có hoặc không bọc trong {data}. Không import gì để chạy được bằng `node --test`.

const toInt = (value, fallback) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function unwrapList(data, normalize = (x) => x) {
  if (Array.isArray(data)) {
    return { items: data.map(normalize), page: 0, size: data.length, totalPages: 1, totalElements: data.length }
  }

  const source = data && typeof data === 'object' && data.data && !Array.isArray(data.data) ? data.data : (data ?? {})
  const rawItems = Array.isArray(source)
    ? source
    : (source.items ?? source.content ?? (Array.isArray(data?.data) ? data.data : []))
  const items = (Array.isArray(rawItems) ? rawItems : []).map(normalize)

  return {
    items,
    page: toInt(source.page ?? source.number, 0),
    size: toInt(source.size, items.length),
    totalPages: Math.max(1, toInt(source.totalPages, 1)),
    totalElements: toInt(source.totalElements ?? source.totalItems, items.length),
  }
}
