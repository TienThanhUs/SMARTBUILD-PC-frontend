// Quy sản phẩm từ API /products (hoặc file JSON mẫu) về dạng linh kiện dùng để ráp máy.
import { toSlotKey } from './pcBuild.js'

export const DEMO_ID_PREFIX = 'mau-'
export const isDemoId = (id) => String(id).startsWith(DEMO_ID_PREFIX)
export const DEMO_MESSAGE = 'Đây là dữ liệu mẫu vì chưa lấy được linh kiện từ máy chủ, nên chưa đặt mua được.'

const PREFIX = /^(Mainboard|RAM|VGA|CPU|Nguồn máy tính|Ổ cứng SSD|Vỏ Case|Tản nhiệt khí|Tản nhiệt nước AIO|Tản nhiệt nước|Tản nhiệt)\s+/i
const NOISE = [
  /\s*\((Up to|Kèm|Bể cá|Màn hình|\d{4} Edition)[^)]*\)/gi,
  /\s+80 Plus.*$/i,
  /\s+M\.2 2280.*$/i,
]

// "Nguồn máy tính MSI MAG A650BN 650W 80 Plus Bronze" → "MSI MAG A650BN 650W"
export function shortNameOf(name) {
  const text = String(name ?? '').trim()
  const short = NOISE.reduce((value, pattern) => value.replace(pattern, ''), text.replace(PREFIX, '')).trim()
  return short || text
}

const nameKey = (name) => shortNameOf(name).toLowerCase().replace(/\s+/g, ' ')

// Bảng thông số lấy từ file mẫu của dự án, dùng khi API danh sách không trả `specs`.
export const indexSpecs = (rawItems) => new Map(rawItems.map((item) => [nameKey(item.name), item.specs]))

const hasSpecs = (specs) => specs && typeof specs === 'object' && Object.keys(specs).length > 0

export function toPart(product, specsByName) {
  const slot = toSlotKey(product.categoryCode || product.category)
  if (!slot || product.id === undefined || product.id === null) return null
  const known = specsByName?.get(nameKey(product.name))
  const soldOut =
    product.status === 'OUT_OF_STOCK' ||
    product.status === 'DISCONTINUED' ||
    (product.status === 'ACTIVE' && !(Number(product.stockQuantity) > 0))
  return {
    id: product.id,
    slot,
    name: product.name,
    shortName: shortNameOf(product.name),
    price: Number(product.price) || 0,
    imageUrl: product.imageUrl || product.image_url || '',
    specs: hasSpecs(product.specs) ? { ...known, ...product.specs } : known ?? {},
    available: !soldOut,
    product,
  }
}
