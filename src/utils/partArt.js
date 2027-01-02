// Hình minh họa và cấu hình mô hình 3D cho từng linh kiện, suy ra từ loại, thông số và tên sản phẩm.
// Không import gì để chạy được bằng `node --test`.

const PUBLIC_DIR = '/pc'
export const artUrl = (name) => `${PUBLIC_DIR}/${name}.webp`

const LONG_GPU_MM = 260
const isLongGpu = (part) => (part?.specs?.lengthMm ?? 0) >= LONG_GPU_MM
const isWhite = (name) => /white|trắng/i.test(name)

// Mẫu case có mô hình 3D riêng. Case khác dùng thùng hai khoang làm hình minh họa.
const CASE_MODELS = [
  [/air\s*100/i, 'air100'],
  [/air\s*903/i, 'air903'],
  [/\bxr\b/i, 'xr'],
  [/4000d/i, 'c4000d'],
  [/\bh5\b/i, 'h5'],
  [/lancool\s*216/i, 'lan216'],
  [/\bh9\b/i, 'h9'],
  [/\by70\b/i, 'y70'],
  [/cubi/i, 'cubi2'],
]
export const DEFAULT_CASE_MODEL = 'h9'
export const caseModelOf = (part) =>
  CASE_MODELS.find(([pattern]) => pattern.test(part?.name ?? ''))?.[1] ?? DEFAULT_CASE_MODEL

export function artOf(part) {
  const name = part?.name ?? ''
  const specs = part?.specs ?? {}
  switch (part?.slot) {
    case 'CPU':
      return /amd|ryzen/i.test(name) ? 'cpu_amd' : 'cpu_intel'
    case 'MAINBOARD':
      return specs.formFactor === 'ATX' ? 'board_atx' : 'board_matx'
    case 'RAM':
      if (/^1x/.test(specs.modules ?? '')) return 'ram_one'
      if (isWhite(name)) return 'ram_white'
      if (/trident/i.test(name)) return 'ram_silver'
      return specs.rgb ? 'ram_rgb' : 'ram_black'
    case 'GPU':
      if (/asrock|asus dual/i.test(name) || isWhite(name)) return 'gpu2w'
      if (!isLongGpu(part)) return 'gpu2'
      return /black|tuf/i.test(name) ? 'gpu3b' : 'gpu3'
    case 'PSU':
      return 'psu'
    case 'STORAGE':
      if (/kingston/i.test(name)) return 'ssd_blue'
      return /crucial/i.test(name) ? 'ssd_bare' : 'ssd_black'
    case 'COOLER':
      if (specs.radiatorSizeMm) return /kraken|lcd/i.test(name) ? 'aio_lcd' : 'aio'
      if (/black|dark/i.test(name)) return 'cool_black'
      return /đôi|dual/i.test(specs.coolerType ?? '') ? 'cool_dual' : 'cool_single'
    case 'CASE': {
      const model = caseModelOf(part)
      return model === 'xr' && isWhite(name) ? 'case_xrw' : `case_${model}`
    }
    default:
      return 'psu'
  }
}

// Ảnh trong dữ liệu mẫu là ảnh kho ngẫu nhiên của Unsplash, không đúng linh kiện, nên thay bằng hình dựng.
// Khi backend có ảnh sản phẩm thật thì dùng ảnh đó.
export function pictureOf(part, drawn = artOf(part)) {
  const url = part?.imageUrl
  return url && !/images\.unsplash\.com/.test(url) ? url : artUrl(drawn)
}

// Chữ khắc trên nắp CPU trong hình dựng.
export const cpuEngraving = (name) =>
  name.replace(/Intel Core |AMD Ryzen /, '').replace(/^(\d) /, 'Ryzen $1 ')

const RAM_COLOR = { ram_white: '#f4f8f4', ram_silver: '#a8a8a8' }
const GPU_COLOR = {
  gpu2: ['#262626', '#6f6f6f'],
  gpu2w: ['#f4f8f4', '#c6c6c6'],
  gpu3: ['#393939', '#8d8d8d'],
  gpu3b: ['#161616', '#525252'],
}
const SSD_COLOR = { ssd_blue: '#0f62fe', ssd_black: '#161616', ssd_bare: '#393939' }

// Phối màu mặc định của từng thùng: vỏ, đèn, dây.
const mix = (shell, light, cable) => ({ shell, light, cable })
export const DEFAULT_MIX = {
  air100: mix('den', 'la', 'la'),
  air903: mix('den', 'bien', 'bien'),
  xr: mix('den', 'keo', 'keo'),
  c4000d: mix('den', 'hoang', 'hoang'),
  h5: mix('den', 'keo', 'keo'),
  lan216: mix('den', 'hoang', 'hoang'),
  h9: mix('trang', 'bien', 'bien'),
  y70: mix('trang', 'keo', 'keo'),
  cubi2: mix('trang', 'bien', 'keo'),
}
const mixOf = (part, model) =>
  model === 'xr' && isWhite(part?.name ?? '') ? mix('trang', 'hoang', 'hoang') : DEFAULT_MIX[model]

// Cấu hình đưa vào mô hình 3D. `present` là các loại đã có trong máy, null khi máy đủ món.
export function modelConfig(build) {
  const model = caseModelOf(build.CASE)
  const { MAINBOARD: board, COOLER: cooler, GPU: gpu, RAM: ram, STORAGE: disk } = build
  const keys = Object.keys(build).filter((key) => build[key])
  const gpuColor = gpu ? GPU_COLOR[artOf(gpu)] : undefined
  return {
    case: model,
    mix: build.CASE?.mix ?? mixOf(build.CASE, model),
    present: keys.length === 8 ? null : keys,
    board: board && board.specs.formFactor !== 'ATX' ? 'boardm' : 'board',
    cooler: cooler && !cooler.specs.radiatorSizeMm
      ? /đôi|dual/i.test(cooler.specs.coolerType ?? '') ? 'tower2' : 'tower'
      : 'aio',
    gpu: isLongGpu(gpu) ? 'gpu3' : 'gpu2',
    ram: /^1x/.test(ram?.specs.modules ?? '') ? 1 : 2,
    colors: {
      ramGlow: Boolean(ram?.specs.rgb),
      ram: ram ? RAM_COLOR[artOf(ram)] ?? '#262626' : undefined,
      gpu: gpuColor?.[0],
      gpuAcc: gpuColor?.[1],
      ssd: disk ? SSD_COLOR[artOf(disk)] : undefined,
      board: /TOMAHAWK|MAX/.test(board?.name ?? '') ? '#3d3d42' : '#b9bcc2',
      fin: cooler && /black|dark/i.test(cooler.name) ? '#1b1b1e' : '#b9bcc2',
      coolGlow: !cooler || /RGB/i.test(cooler.name),
    },
  }
}

// Tên các khối trong mô hình 3D ứng với một loại linh kiện, dùng khi cho món bay vào thùng.
export function modelNodes(slotKey, build) {
  const config = modelConfig(build)
  switch (slotKey) {
    case 'CPU': return ['cpu']
    case 'RAM': return ['ram1', 'ram2']
    case 'STORAGE': return ['ssd']
    case 'PSU': return ['psu']
    case 'MAINBOARD': return [config.board]
    case 'GPU': return [config.gpu]
    case 'COOLER': return [config.cooler]
    case 'CASE': return [`glass_${config.case}`, `front_${config.case}`]
    default: return []
  }
}

// Ảnh chụp sẵn của cả máy chỉ đúng khi kho có mẫu case ưu tiên; dùng case khác thì lấy hình của chính case đó.
export const posterOf = (build, cases, poster) =>
  [artOf(build.CASE), caseModelOf(build.CASE)].includes(cases[0]) ? poster : artOf(build.CASE)
