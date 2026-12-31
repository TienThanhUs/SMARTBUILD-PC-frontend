import { catalogApi } from '../api/catalog'
import { unwrapPage } from '../types/store'
import { DEMO_ID_PREFIX, indexSpecs, toPart } from '../utils/part'
import { SLOTS } from '../utils/pcBuild'

// Danh sách linh kiện dùng để ráp máy.
// - Bình thường lấy từ backend (GET /products), có giá và tồn kho thật.
// - Backend chưa chạy hoặc chưa đủ 8 loại linh kiện thì dùng file JSON mẫu để vẫn xem được giao diện (source = 'demo').
//   Mã món mẫu có tiền tố "mau-" để không bao giờ trùng mã sản phẩm thật, nhờ vậy không thể mua nhầm.
// Backend từ chối size trên 50 (lỗi 400), khi đó cả trang sẽ rơi về dữ liệu mẫu.
const PAGE_SIZE = 50
const MAX_PAGES = 20
// Cần thứ tự cố định, nếu không các trang có thể lặp món này và sót món kia.
const SORT = { sortBy: 'id', sortDir: 'asc' }

const readJson = (url) =>
  fetch(url)
    .then((res) => (res.ok ? res.json() : []))
    .catch(() => [])

async function fetchFromApi() {
  const first = unwrapPage(await catalogApi.getProducts({ page: 0, size: PAGE_SIZE, ...SORT }))
  const rest = await Promise.all(
    Array.from({ length: Math.min(first.totalPages, MAX_PAGES) - 1 }, (_, index) =>
      catalogApi.getProducts({ page: index + 1, size: PAGE_SIZE, ...SORT }).then((data) => unwrapPage(data).items),
    ),
  )
  return [first.items, ...rest].flat()
}

const enough = (parts) => SLOTS.every((slot) => parts.some((part) => part.slot === slot.key))

export async function loadParts() {
  const [apiResult, base, extra] = await Promise.all([
    fetchFromApi().catch((error) => error),
    readJson('/smartbuild_components_60.json'),
    readJson('/smartbuild_cases_bo_sung.json'),
  ])
  const sample = [...base, ...extra]
  const specsByName = indexSpecs(sample)

  if (Array.isArray(apiResult)) {
    const parts = apiResult.map((item) => toPart(item, specsByName)).filter(Boolean)
    if (enough(parts)) return { source: 'api', parts }
  }
  return { source: 'demo', parts: sample.map((item) => toPart({ ...item, id: `${DEMO_ID_PREFIX}${item.id}` })).filter(Boolean) }
}
