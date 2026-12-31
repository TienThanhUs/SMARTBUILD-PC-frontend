// Các ô thông số trong form sản phẩm của Admin, theo loại linh kiện.
// Tên khóa và kiểu dữ liệu giống `specs` trong database, để kiểm tra tương thích đọc được ngay.
import { toSlotKey } from './pcBuild.js'

const text = (key, options) => ({ key, type: 'text', options })
const number = (key) => ({ key, type: 'number' })
const yesNo = (key) => ({ key, type: 'boolean' })
const many = (key, options) => ({ key, type: 'list', options })

const SOCKETS = ['LGA1200', 'LGA1700', 'LGA1851', 'AM4', 'AM5']
const RAM_TYPES = ['DDR4', 'DDR5']
const BOARD_SIZES = ['E-ATX', 'ATX', 'Micro-ATX', 'Mini-ITX']

const FIELDS = {
  CPU: [
    text('socket', SOCKETS), number('tdp'), many('ramSupport', RAM_TYPES), number('cores'), number('threads'),
    text('baseClock'), text('boostClock'), yesNo('hasIgpu'),
  ],
  MAINBOARD: [
    text('socket', SOCKETS), text('formFactor', BOARD_SIZES), text('ramType', RAM_TYPES), number('ramSlots'),
    number('maxRamGb'), text('chipset'), text('pcieGen', ['PCIe 3.0', 'PCIe 4.0', 'PCIe 5.0']), number('m2Slots'),
    yesNo('hasWifi'),
  ],
  RAM: [
    text('ramType', RAM_TYPES), number('capacityGb'), text('modules', ['1x8GB', '2x8GB', '1x16GB', '2x16GB', '2x32GB']),
    number('busSpeed'), number('casLatency'), text('voltage'), yesNo('rgb'),
  ],
  GPU: [
    number('lengthMm'), number('recommendedPsuWattage'), text('chipset'), number('vramGb'), text('vramType'),
    text('powerPin', ['1x 8-pin', '2x 8-pin', '1x 16-pin (12VHPWR)']), number('slots'),
  ],
  PSU: [
    number('wattage'), text('efficiency', ['80 Plus Bronze', '80 Plus Gold', '80 Plus Platinum']),
    text('modularity', ['Non-Modular', 'Semi-Modular', 'Fully Modular']), text('formFactor', ['ATX', 'SFX']),
    yesNo('pcie5Support'),
  ],
  STORAGE: [
    number('capacityGb'), text('formFactor', ['M.2 2280', '2.5 inch', '3.5 inch']),
    text('interface', ['PCIe 3.0 x4 NVMe', 'PCIe 4.0 x4 NVMe', 'PCIe 5.0 x4 NVMe', 'SATA III']),
    number('readSpeed'), number('writeSpeed'), yesNo('dramCache'),
  ],
  CASE: [
    many('supportedMotherboards', BOARD_SIZES), number('maxGpuLengthMm'), number('maxCpuCoolerHeightMm'),
    text('radiatorSupportTop', ['240mm', '280mm', '360mm']), text('formFactor'), text('sidePanel'), number('includedFans'),
  ],
  COOLER: [
    many('supportedSockets', SOCKETS), number('maxTdpSupport'), number('heightMm'), number('radiatorSizeMm'),
    text('coolerType'), number('fanRpm'), number('noiseLevelDb'),
  ],
}

// Thông số mà checkBuild() trong pcBuild.js cần. Mảng con: chỉ cần có một trong các khóa.
const NEEDED = {
  CPU: ['socket', 'tdp', 'ramSupport'],
  MAINBOARD: ['socket', 'formFactor', 'ramType', 'ramSlots', 'maxRamGb'],
  RAM: ['ramType', 'capacityGb', 'modules'],
  GPU: ['lengthMm', 'recommendedPsuWattage'],
  PSU: ['wattage'],
  CASE: ['supportedMotherboards', 'maxGpuLengthMm', 'maxCpuCoolerHeightMm', 'radiatorSupportTop'],
  COOLER: ['supportedSockets', 'maxTdpSupport', ['heightMm', 'radiatorSizeMm']],
}

// Tên ô nhập trong form.
export const specInputName = (key) => `spec.${key}`

const filled = (value) => (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && value !== '')

export const specFieldsOf = (category) => FIELDS[toSlotKey(category)] ?? []

export const isNeededSpec = (category, key) => (NEEDED[toSlotKey(category)] ?? []).flat().includes(key)

// Các khóa còn thiếu để kiểm tra tương thích, mỗi nhóm "một trong các khóa" tính là một.
export const missingSpecs = (category, specs) =>
  (NEEDED[toSlotKey(category)] ?? [])
    .map((need) => [need].flat())
    .filter((keys) => !keys.some((key) => filled(specs?.[key])))
    .map((keys) => keys[0])

// Giá trị đang có → giá trị của ô nhập.
export function toInput(field, value) {
  if (field.type === 'list') return Array.isArray(value) ? value.map(String) : filled(value) ? String(value).split(/\s*,\s*/) : []
  return filled(value) ? String(value) : ''
}

function fromInput(field, input) {
  if (field.type === 'list') return input
  const value = String(input ?? '').trim()
  if (value === '') return ''
  if (field.type === 'number') return Number.isFinite(Number(value)) ? Number(value) : value
  if (field.type === 'boolean') return value === 'true'
  return value
}

// Thông số không có ô nhập trong form (do nhập từ nơi khác).
export function extraSpecs(specs, category, oldCategory = category) {
  const known = new Set([...specFieldsOf(category), ...specFieldsOf(oldCategory)].map((field) => field.key))
  return Object.fromEntries(Object.entries(specs ?? {}).filter(([key]) => !known.has(key)))
}

// Gộp ô nhập vào `specs` cũ. Backend ghi đè cả object nên phải gửi lại cả khóa lạ;
// ô không sửa thì giữ nguyên giá trị cũ, để trống thì bỏ khóa, đổi danh mục thì bỏ thông số của loại cũ.
export function buildSpecs({ category, oldCategory = category, specs, read }) {
  const result = extraSpecs(specs, category, oldCategory)
  for (const field of specFieldsOf(category)) {
    const input = read(field)
    const old = specs?.[field.key]
    const same = JSON.stringify(input) === JSON.stringify(toInput(field, old))
    const value = same ? old : fromInput(field, input)
    if (filled(value)) result[field.key] = value
  }
  return result
}
