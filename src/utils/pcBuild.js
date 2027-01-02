// Quy tắc lắp ráp: kiểm tra tương thích và chọn cấu hình theo ngân sách.
// File chỉ dùng dữ liệu truyền vào (không gọi API, không import gì) để chạy được bằng `node --test`.
//
// Một "máy" (build) là object theo loại linh kiện: { CPU: part, MAINBOARD: part, ... }, thiếu món nào thì bỏ trống.

// Thứ tự chọn: món sau dựa vào món trước (RAM và tản nhiệt theo mainboard, CPU; nguồn theo VGA; case sau cùng).
export const SLOTS = Object.freeze([
  { key: 'CPU', name: 'CPU', long: 'Vi xử lý' },
  { key: 'MAINBOARD', name: 'Mainboard', long: 'Bo mạch chủ' },
  { key: 'RAM', name: 'RAM', long: 'Bộ nhớ' },
  { key: 'COOLER', name: 'Tản nhiệt', long: 'Tản nhiệt CPU' },
  { key: 'STORAGE', name: 'SSD', long: 'Ổ cứng' },
  { key: 'GPU', name: 'VGA', long: 'Card đồ họa' },
  { key: 'PSU', name: 'Nguồn', long: 'Nguồn máy tính' },
  { key: 'CASE', name: 'Case', long: 'Vỏ máy' },
])

export const SLOT_BY_KEY = Object.freeze(Object.fromEntries(SLOTS.map((slot) => [slot.key, slot])))

const CATEGORY_ALIASES = { SSD: 'STORAGE', HDD: 'STORAGE', VGA: 'GPU', MOTHERBOARD: 'MAINBOARD', POWER: 'PSU' }

export function toSlotKey(category) {
  const code = String(category ?? '').trim().toUpperCase()
  const key = CATEGORY_ALIASES[code] ?? code
  return SLOT_BY_KEY[key] ? key : null
}

// Nhu cầu: tên hiển thị, chuỗi gửi cho API AI, và phần tiền ưu tiên cho VGA / CPU / RAM.
export const PURPOSES = Object.freeze({
  game: { label: 'Chơi game', api: 'Gaming 2K / 4K & Stream', weights: { gpu: 0.8, cpu: 0.12, ram: 0.08 } },
  studio: { label: 'Dựng phim, đồ họa', api: 'Đồ họa 3D / Render AI', weights: { gpu: 0.42, cpu: 0.36, ram: 0.22 } },
  work: { label: 'Học và làm việc', api: 'Văn phòng & Lập trình', weights: { gpu: 0.22, cpu: 0.48, ram: 0.3 } },
})

export const formatDong = (amount) => `${Number(amount || 0).toLocaleString('vi-VN')}đ`
export const formatTrieu = (amount) =>
  `${(amount / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`

export const totalPrice = (build) => SLOTS.reduce((sum, slot) => sum + (build[slot.key]?.price ?? 0), 0)
export const isComplete = (build) => SLOTS.every((slot) => build[slot.key])

const has = (...values) => values.every((value) => value !== undefined && value !== null && value !== '')
const list = (value) => (Array.isArray(value) ? value : has(value) ? String(value).split(/\s*,\s*/) : null)

// Két nước lớn nhất gắn được trên nóc case, đọc từ chuỗi như "360mm" hoặc "240/280mm".
export function maxTopRadiator(specs) {
  const sizes = String(specs?.radiatorSupportTop ?? '').match(/\d+/g)
  return sizes ? Math.max(...sizes.map(Number)) : null
}

// Trả về [{ slots, ok, warn, title, detail }].
// ok = false: không lắp được. warn = true: lắp được nhưng nên biết trước.
// Thiếu món hoặc thiếu thông số thì bỏ qua quy tắc đó, không đoán.
export function checkBuild(build) {
  const spec = (key) => build[key]?.specs
  const cpu = spec('CPU')
  const board = spec('MAINBOARD')
  const ram = spec('RAM')
  const gpu = spec('GPU')
  const psu = spec('PSU')
  const cooler = spec('COOLER')
  const chassis = spec('CASE')
  const disk = spec('STORAGE')
  const results = []

  const rule = (slots, title, ok, yes, no) => results.push({ slots, title, ok, warn: false, detail: ok ? yes : no })
  const note = (slots, title, detail) => results.push({ slots, title, ok: true, warn: true, detail })

  if (cpu && board && has(cpu.socket, board.socket)) {
    rule(['CPU', 'MAINBOARD'], 'Chân cắm CPU', cpu.socket === board.socket,
      `CPU và mainboard cùng ${cpu.socket}`,
      `CPU dùng chân ${cpu.socket}, mainboard là chân ${board.socket}, không cắm vào được`)
  }

  if (ram && board && has(ram.ramType, board.ramType)) {
    rule(['RAM', 'MAINBOARD'], 'Loại RAM', ram.ramType === board.ramType,
      `RAM và mainboard cùng ${ram.ramType}`,
      `RAM ${ram.ramType} không cắm vừa khe ${board.ramType} của mainboard`)
  }
  if (ram && board && has(board.ramSlots, board.maxRamGb)) {
    const sticks = Number.parseInt(ram.modules, 10) || 1
    if (sticks > board.ramSlots || ram.capacityGb > board.maxRamGb) {
      rule(['RAM', 'MAINBOARD'], 'Khe RAM', false, '', `Mainboard có ${board.ramSlots} khe, tối đa ${board.maxRamGb} GB`)
    }
  }
  const ramSupport = list(cpu?.ramSupport)
  if (ram && cpu && !board && ramSupport && has(ram.ramType)) {
    rule(['RAM', 'CPU'], 'Loại RAM', ramSupport.includes(ram.ramType),
      `CPU chạy được ${ram.ramType}`,
      `CPU này chỉ chạy ${ramSupport.join(', ')}, không chạy ${ram.ramType}`)
  }

  const sockets = list(cooler?.supportedSockets)
  if (cooler && cpu && sockets && has(cpu.socket)) {
    rule(['COOLER', 'CPU'], 'Ngàm tản nhiệt', sockets.includes(cpu.socket),
      `Tản có ngàm cho ${cpu.socket}`, `Tản không có ngàm cho chân ${cpu.socket}`)
  }
  if (cooler && cpu && has(cooler.maxTdpSupport, cpu.tdp)) {
    const text = `Tản chịu ${cooler.maxTdpSupport} W, CPU tỏa ${cpu.tdp} W`
    rule(['COOLER', 'CPU'], 'Sức tản nhiệt', cooler.maxTdpSupport >= cpu.tdp, text, text)
  }

  if (gpu && psu && has(gpu.recommendedPsuWattage, psu.wattage)) {
    rule(['GPU', 'PSU'], 'Công suất nguồn', psu.wattage >= gpu.recommendedPsuWattage,
      `Nguồn ${psu.wattage} W, VGA khuyến nghị từ ${gpu.recommendedPsuWattage} W`,
      `Nguồn ${psu.wattage} W là thiếu, VGA này khuyến nghị từ ${gpu.recommendedPsuWattage} W`)
  }

  const boards = list(chassis?.supportedMotherboards)
  if (board && chassis && boards && has(board.formFactor)) {
    rule(['MAINBOARD', 'CASE'], 'Cỡ mainboard', boards.includes(board.formFactor),
      `Case nhận bo ${board.formFactor}`,
      `Bo ${board.formFactor} lớn hơn case này, case chỉ nhận ${boards.join(', ')}`)
  }
  if (gpu && chassis && has(gpu.lengthMm, chassis.maxGpuLengthMm)) {
    rule(['GPU', 'CASE'], 'Chiều dài VGA', gpu.lengthMm <= chassis.maxGpuLengthMm,
      `VGA dài ${gpu.lengthMm} mm, case chứa tối đa ${chassis.maxGpuLengthMm} mm`,
      `VGA dài ${gpu.lengthMm} mm, dài hơn lòng case ${gpu.lengthMm - chassis.maxGpuLengthMm} mm`)
  }
  if (cooler && chassis) {
    const top = maxTopRadiator(chassis)
    if (cooler.radiatorSizeMm) {
      if (top !== null) {
        rule(['COOLER', 'CASE'], 'Két nước trên nóc', cooler.radiatorSizeMm <= top,
          `Két ${cooler.radiatorSizeMm} mm, nóc case lắp tối đa ${top} mm`,
          `Két ${cooler.radiatorSizeMm} mm không gắn được, nóc case chỉ lắp tới ${top} mm`)
      }
    } else if (has(cooler.heightMm, chassis.maxCpuCoolerHeightMm)) {
      rule(['COOLER', 'CASE'], 'Chiều cao tản nhiệt', cooler.heightMm <= chassis.maxCpuCoolerHeightMm,
        `Tản cao ${cooler.heightMm} mm, case chứa tối đa ${chassis.maxCpuCoolerHeightMm} mm`,
        `Tản cao ${cooler.heightMm} mm, chạm nắp vì case chỉ chứa ${chassis.maxCpuCoolerHeightMm} mm`)
    }
  }

  if (gpu && psu && /16-pin/.test(gpu.powerPin ?? '') && psu.pcie5Support === false) {
    note(['GPU', 'PSU'], 'Dây nguồn VGA', 'VGA dùng đầu 16 chân, nguồn này không có sẵn dây đó nên phải dùng đầu chuyển')
  }
  if (cpu && board && cpu.tdp > 100 && /H610|B450/.test(board.chipset ?? '')) {
    note(['CPU', 'MAINBOARD'], 'Mạch nguồn mainboard', `CPU tỏa ${cpu.tdp} W, bo ${board.chipset} dễ không giữ được xung cao`)
  }
  if (disk && board && /3\.0/.test(board.pcieGen ?? '') && /4\.0/.test(disk.interface ?? '')) {
    note(['STORAGE', 'MAINBOARD'], 'Tốc độ SSD', 'SSD chuẩn PCIe 4.0 lắp được nhưng chỉ chạy ở tốc độ PCIe 3.0')
  }
  return results
}

export const errorsOf = (build) => checkBuild(build).filter((item) => !item.ok)
export const warningsOf = (build) => checkBuild(build).filter((item) => item.warn)

// Lỗi khi đưa `part` vào máy (thay món cùng loại). Mảng rỗng nghĩa là lắp được.
export const conflictsOf = (part, build) =>
  errorsOf({ ...build, [part.slot]: part }).filter((item) => item.slots.includes(part.slot))

export function specLine(part) {
  const s = part?.specs ?? {}
  const join = (...items) => items.filter(Boolean).join(', ')
  const speed = (value) => Number(value).toLocaleString('vi-VN')
  switch (part?.slot) {
    case 'CPU':
      return join(s.socket, s.cores && `${s.cores} nhân ${s.threads} luồng`, s.tdp && `${s.tdp} W`)
    case 'MAINBOARD':
      return join(s.socket, s.ramType, s.formFactor, s.hasWifi && 'có Wi-Fi')
    case 'RAM':
      return join(s.ramType, s.modules, s.busSpeed && `${s.busSpeed} MHz`)
    case 'GPU':
      return join(s.vramGb && `${s.vramGb} GB ${s.vramType ?? ''}`.trim(), s.lengthMm && `dài ${s.lengthMm} mm`)
    case 'STORAGE':
      return join(s.readSpeed && `Đọc ${speed(s.readSpeed)} MB/s`, s.writeSpeed && `ghi ${speed(s.writeSpeed)} MB/s`)
    case 'PSU':
      return join(s.wattage && `${s.wattage} W`, s.efficiency)
    case 'CASE':
      return join(s.maxGpuLengthMm && `VGA tới ${s.maxGpuLengthMm} mm`, has(s.includedFans) && `${s.includedFans} quạt sẵn`)
    case 'COOLER':
      return join(
        s.radiatorSizeMm ? `Két ${s.radiatorSizeMm} mm` : s.heightMm && `Cao ${s.heightMm} mm`,
        s.maxTdpSupport && `chịu ${s.maxTdpSupport} W`,
      )
    default:
      return ''
  }
}

// Kho lớn thì chỉ xét tối đa chừng này món mỗi loại (rải đều theo giá) để việc chọn máy luôn nhanh.
const MAX_PER_SLOT = 14

function sample(parts) {
  if (parts.length <= MAX_PER_SLOT) return parts
  const step = (parts.length - 1) / (MAX_PER_SLOT - 1)
  return Array.from({ length: MAX_PER_SLOT }, (_, index) => parts[Math.round(index * step)])
}

// Bộ chọn cấu hình cho một danh sách linh kiện. Kết quả được nhớ lại để kéo ngân sách không bị giật.
export function createPicker(parts) {
  const bySlot = Object.fromEntries(
    SLOTS.map((slot) => [slot.key, parts.filter((part) => part.slot === slot.key).sort((a, b) => a.price - b.price)]),
  )
  const candidates = Object.fromEntries(Object.entries(bySlot).map(([key, items]) => [key, sample(items)]))
  const memo = new Map()

  // Duyệt CPU, mainboard, RAM, VGA khớp nhau; các món còn lại lấy loại rẻ nhất vừa máy, dư tiền thì nâng dần.
  // Từ 16 triệu trở lên chọn tản nước gắn trên nóc case. `fixed` là các món đã chọn, phải giữ nguyên.
  function search(budget, purpose, fixed) {
    const { gpu: gpuWeight, cpu: cpuWeight, ram: ramWeight } = PURPOSES[purpose].weights
    const all = (key) => (fixed[key] ? [fixed[key]] : candidates[key])
    const rest = {
      PSU: all('PSU'),
      CASE: all('CASE'),
      COOLER: all('COOLER').filter((part) => fixed.COOLER || budget < 16e6 || part.specs.radiatorSizeMm),
      STORAGE: all('STORAGE'),
    }
    const isGame = purpose === 'game'
    const ramFits = (part) => {
      if (fixed.RAM) return true
      const size = part.specs.capacityGb
      if (size < 16 && budget > 14e6) return false
      if (!isGame) return true
      return budget < 25e6 ? size <= 16 : size >= 32
    }

    for (const strict of [true, false]) {
      let best = null
      const fine = (build) =>
        !checkBuild(build).some((item) => !item.ok || (strict && item.warn && item.slots[0] !== 'STORAGE'))

      for (const cpu of all('CPU')) {
        if (!fixed.CPU && strict && isGame && budget >= 18e6 && cpu.specs.cores < 6) continue
        if (!fixed.CPU && strict && isGame && budget >= 40e6 && cpu.price < 4.5e6) continue
        for (const board of all('MAINBOARD')) {
          if (!fine({ CPU: cpu, MAINBOARD: board })) continue
          for (const ram of all('RAM')) {
            if (!ramFits(ram) || !fine({ MAINBOARD: board, RAM: ram })) continue
            for (const gpu of all('GPU')) {
              if (cpu.price + board.price + ram.price + gpu.price > budget) continue
              const build = { CPU: cpu, MAINBOARD: board, RAM: ram, GPU: gpu }
              for (const key of ['PSU', 'COOLER', 'CASE', 'STORAGE']) {
                build[key] = rest[key].find((part) => fine({ ...build, [key]: part }))
                if (!build[key]) break
              }
              if (!isComplete(build) || totalPrice(build) > budget) continue
              const score =
                gpuWeight * Math.log(gpu.price) +
                cpuWeight * Math.log(cpu.price) +
                ramWeight * Math.log(ram.price) +
                0.02 * Math.log(board.price)
              if (!best || score > best.score) best = { score, build }
            }
          }
        }
      }
      if (!best) continue

      const { build } = best
      const upgrades = { ...rest, MAINBOARD: all('MAINBOARD') }
      for (const key of ['STORAGE', 'COOLER', 'PSU', 'CASE', 'MAINBOARD']) {
        const better = [...upgrades[key]].reverse().find(
          (part) =>
            part.price > build[key].price &&
            totalPrice(build) - build[key].price + part.price <= budget &&
            fine({ ...build, [key]: part }),
        )
        if (better) build[key] = better
      }
      return build
    }
    return null
  }

  function pick(budget, purpose = 'game', fixed = {}) {
    const key = [budget, purpose, ...SLOTS.map((slot) => fixed[slot.key]?.id ?? '')].join('|')
    if (!memo.has(key)) memo.set(key, search(budget, purpose, fixed))
    return memo.get(key)
  }

  // Muốn dùng `part` thì phải đổi những món nào. Mỗi lượt đổi món đang vướng sang món gần giá nhất mà hợp.
  function fixFor(part, build) {
    let next = { ...build, [part.slot]: part }
    const kept = new Set([part.slot])
    for (let turn = 0; turn < SLOTS.length; turn++) {
      const problems = errorsOf(next)
      if (!problems.length) return [...kept].filter((key) => key !== part.slot).map((key) => next[key])
      const key = problems[0].slots.find((slot) => !kept.has(slot))
      if (!key) return null
      const keptParts = Object.fromEntries([...kept].map((slot) => [slot, next[slot]]))
      const distance = (item) => Math.abs(item.price - (build[key]?.price ?? 0))
      const trial = { ...next }
      const [swap] = bySlot[key]
        .filter((item) => !errorsOf({ ...keptParts, [key]: item }).length)
        .map((item) => ({ item, left: errorsOf({ ...trial, [key]: item }).length }))
        .sort((a, b) => a.left - b.left || distance(a.item) - distance(b.item))
      if (!swap) return null
      next = { ...next, [key]: swap.item }
      kept.add(key)
    }
    return null
  }

  // Gợi ý cho một bước tự ráp: món hợp nhất với các món đã chọn, kèm một món rẻ hơn và một món đắt hơn.
  function advise(slotKey, budget, purpose, build) {
    const others = { ...build, [slotKey]: undefined }
    const fitting = bySlot[slotKey].filter((part) => !conflictsOf(part, others).length)
    if (!fitting.length) return []
    let top = null
    for (const factor of [1, 1.15, 1.4, 2, 4]) {
      top = pick(budget * factor, purpose, others)?.[slotKey]
      if (top) break
    }
    const index = Math.max(0, fitting.indexOf(top))
    const around = [index - 1, index + 1, index + 2, index - 2]
      .map((position) => fitting[position])
      .filter(Boolean)
      .slice(0, 2)
      .sort((a, b) => a.price - b.price)
    return [fitting[index], ...around]
  }

  // Điền nốt các món còn thiếu, nới ngân sách dần khi các món đã chọn quá đắt.
  function fill(budget, purpose, build) {
    for (const factor of [1, 1.1, 1.25, 1.5, 2, 4]) {
      const found = pick(budget * factor, purpose, build)
      if (found) return found
    }
    return null
  }

  return { bySlot, pick, fixFor, advise, fill }
}
