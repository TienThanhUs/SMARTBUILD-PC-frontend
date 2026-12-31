import { specFieldsOf } from './specForm.js'
import { formatSpec, specName } from './specLabels.js'

export const MAX_COMPARE = 3

const HIGHER = new Set([
  'cores', 'threads', 'ramSlots', 'maxRamGb', 'm2Slots', 'capacityGb', 'busSpeed', 'vramGb', 'wattage', 'readSpeed',
  'writeSpeed', 'maxGpuLengthMm', 'maxCpuCoolerHeightMm', 'includedFans', 'maxTdpSupport',
])
const LOWER = new Set(['tdp', 'casLatency', 'lengthMm', 'recommendedPsuWattage', 'slots', 'noiseLevelDb'])

// Bấm chọn / bỏ chọn một món. Món khác loại thì bắt đầu danh sách mới.
export function toggleCompare(list, part) {
  if (list.some((item) => item.id === part.id)) return list.filter((item) => item.id !== part.id)
  if (list.length && list[0].slot !== part.slot) return [part]
  return list.length < MAX_COMPARE ? [...list, part] : list
}

// Các dòng của bảng so sánh. bar (%) và best chỉ có ở thông số dạng số mà các món khác nhau.
export function compareRows(parts) {
  const slot = parts[0]?.slot
  return specFieldsOf(slot)
    .filter(({ key }) => !(slot === 'GPU' && key === 'chipset')) // đã có trong tên
    .map(({ key }) => {
      const values = parts.map((part) => part.specs[key])
      const rated = HIGHER.has(key) || LOWER.has(key)
      const measurable = rated && values.every((value) => typeof value === 'number') && new Set(values).size > 1
      const best = measurable && (HIGHER.has(key) ? Math.max(...values) : Math.min(...values))
      const peak = measurable && Math.max(...values)
      return {
        key,
        name: specName(key),
        filled: values.some((value) => value !== undefined && value !== null && value !== ''),
        cells: values.map((value) => ({
          text: formatSpec(key, value),
          best: measurable && value === best,
          bar: measurable ? (100 * value) / peak : null,
        })),
      }
    })
    .filter((row) => row.filled)
}
