// Tên tiếng Việt và đơn vị cho các thông số trong `specs` của linh kiện.
const LABELS = {
  socket: 'Socket', cores: 'Số nhân', threads: 'Số luồng', baseClock: 'Xung cơ bản', boostClock: 'Xung tối đa',
  tdp: 'Công suất tỏa nhiệt', ramSupport: 'RAM hỗ trợ', hasIgpu: 'Đồ họa tích hợp', chipset: 'Chipset',
  formFactor: 'Kích thước', ramType: 'Loại RAM', ramSlots: 'Khe RAM', maxRamGb: 'RAM tối đa', pcieGen: 'PCIe',
  m2Slots: 'Khe M.2', hasWifi: 'Wi-Fi', capacityGb: 'Dung lượng', modules: 'Bộ kit', busSpeed: 'Tốc độ',
  casLatency: 'Độ trễ CAS', voltage: 'Điện áp', rgb: 'Đèn RGB', vramGb: 'Bộ nhớ', vramType: 'Loại bộ nhớ',
  lengthMm: 'Chiều dài', recommendedPsuWattage: 'Nguồn khuyến nghị', powerPin: 'Chân nguồn', slots: 'Số khe chiếm',
  wattage: 'Công suất', efficiency: 'Hiệu suất', modularity: 'Kiểu dây', pcie5Support: 'Hỗ trợ PCIe 5',
  interface: 'Giao tiếp', readSpeed: 'Tốc độ đọc', writeSpeed: 'Tốc độ ghi', dramCache: 'DRAM cache',
  supportedMotherboards: 'Bo mạch lắp được', maxGpuLengthMm: 'VGA dài tối đa',
  maxCpuCoolerHeightMm: 'Tản nhiệt cao tối đa', radiatorSupportTop: 'Két nước ở nóc', sidePanel: 'Mặt hông',
  includedFans: 'Quạt đi kèm', coolerType: 'Kiểu tản nhiệt', heightMm: 'Chiều cao', radiatorSizeMm: 'Cỡ két nước',
  fanRpm: 'Tốc độ quạt', noiseLevelDb: 'Độ ồn', maxTdpSupport: 'Chịu nhiệt tối đa', supportedSockets: 'Socket hỗ trợ',
  description: 'Mô tả',
}

const UNITS = {
  tdp: 'W', maxRamGb: 'GB', capacityGb: 'GB', busSpeed: 'MHz', vramGb: 'GB', lengthMm: 'mm', recommendedPsuWattage: 'W',
  wattage: 'W', readSpeed: 'MB/s', writeSpeed: 'MB/s', maxGpuLengthMm: 'mm', maxCpuCoolerHeightMm: 'mm', heightMm: 'mm',
  radiatorSizeMm: 'mm', fanRpm: 'vòng/phút', noiseLevelDb: 'dB', maxTdpSupport: 'W',
}

export const specLabel = (key) => (UNITS[key] ? `${LABELS[key] ?? key} (${UNITS[key]})` : LABELS[key] ?? key)

function formatValue(value) {
  if (typeof value === 'boolean') return value ? 'Có' : 'Không'
  if (typeof value === 'number') return value.toLocaleString('vi-VN')
  if (Array.isArray(value)) return value.map(formatValue).join(', ')
  if (value && typeof value === 'object') {
    return Object.entries(value).map(([key, item]) => `${LABELS[key] ?? key}: ${formatValue(item)}`).join(', ')
  }
  return String(value)
}

export const specName = (key) => LABELS[key] ?? key

export function formatSpec(key, value) {
  if (value === null || value === undefined || value === '') return '—'
  return formatValue(value) + (UNITS[key] && typeof value === 'number' ? ` ${UNITS[key]}` : '')
}

// Trả về [[tên, giá trị]]. Thông số chưa có tên tiếng Việt (quản trị tự thêm) vẫn hiện với tên gốc.
export function specRows(specs) {
  return Object.entries(specs ?? {})
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => [specName(key), formatSpec(key, value)])
}
