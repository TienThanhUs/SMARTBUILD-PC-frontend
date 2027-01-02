// Cấu hình đã lưu và link chia sẻ. Không import gì để chạy được bằng `node --test`.

export const MAX_SAVED = 20

// Cùng các món thì cùng một mã, không phụ thuộc thứ tự chọn.
export const buildCode = (build) => Object.values(build).map((part) => String(part.id)).sort().join('.')

// Mã trong link → máy. `missing`: số món không còn trong cửa hàng.
export function readBuildCode(code, byId) {
  const ids = [...new Set(String(code ?? '').split('.').filter(Boolean))].slice(0, 20)
  const parts = ids.map((id) => byId.get(id)).filter(Boolean)
  return {
    build: Object.fromEntries(parts.map((part) => [part.slot, part])),
    missing: ids.length - parts.length,
  }
}

export function addSaved(list, entry) {
  return [entry, ...list.filter((item) => item.code !== entry.code)].slice(0, MAX_SAVED)
}

export function parseSaved(text) {
  try {
    const list = JSON.parse(text)
    return Array.isArray(list) ? list.filter((item) => item && item.code && item.name) : []
  } catch {
    return []
  }
}
