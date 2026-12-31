// Lọc linh kiện ở phía trình duyệt với cùng tham số như GET /products.
// Dùng khi cần lọc theo máy đang ráp, việc mà API phân trang không làm được.
import { toSlotKey } from './pcBuild.js'

// Bỏ dấu tiếng Việt để "nguon" cũng tìm thấy "Nguồn".
export const plainText = (text) =>
  String(text ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')

const supports = (value, wanted) => (Array.isArray(value) ? value.includes(wanted) : value === wanted)

export function matchesFilters(part, params) {
  const { category, keyword, minPrice, maxPrice, color, socket, formFactor, ramType } = params
  if (category && part.slot !== toSlotKey(category)) return false
  if (minPrice !== undefined && part.price < minPrice) return false
  if (maxPrice !== undefined && part.price > maxPrice) return false
  if (socket && !supports(part.specs.socket, socket) && !supports(part.specs.supportedSockets, socket)) return false
  if (formFactor && part.specs.formFactor !== formFactor) return false
  if (ramType && !supports(part.specs.ramType, ramType) && !supports(part.specs.ramSupport, ramType)) return false

  const text = plainText(`${part.name} ${part.product?.color ?? ''} ${JSON.stringify(part.specs)}`)
  const words = plainText(keyword).split(/[\s,]+/).filter(Boolean)
  return words.every((word) => text.includes(word)) && matchesColor(part, color)
}

// "Đen, trắng" là đen hoặc trắng. So theo cả từ để "đen" không khớp "Golden";
// món chưa ghi màu thì tìm trong tên.
function matchesColor(part, color) {
  const wanted = plainText(color).split(',').map((text) => text.trim()).filter(Boolean)
  if (!wanted.length) return true
  const words = ` ${plainText(part.product?.color || part.name).split(/[^a-z0-9]+/).join(' ')} `
  return wanted.some((text) => words.includes(` ${text.split(/\s+/).join(' ')} `))
}
