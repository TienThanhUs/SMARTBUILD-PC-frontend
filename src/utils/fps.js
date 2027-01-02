import { CPUS, GAMES, GPUS } from '../data/fpsData.js'
import { errorsOf } from './pcBuild.js'

export const SMOOTH = 60
const WORTH_IT = 1.1 // đổi món phải nhanh hơn ít nhất 10% mới gợi ý
const REFERENCE = '4060Ti' // VGA có số đo ở mọi game

const nameOf = (part) => part?.name ?? ''
export const gpuOf = (part) => GPUS.find((gpu) => gpu.match.test(nameOf(part))) ?? null
export const cpuOf = (part) => CPUS.find((cpu) => cpu.match.test(nameOf(part))) ?? null
export const gameOf = (key) => GAMES.find((game) => game.key === key) ?? GAMES[0]

// Chưa có số đo cho VGA này thì nhân số của RTX 4060 Ti với tỉ lệ sức mạnh trung bình của hai VGA.
export function scaledFps(game, gpu, resolution) {
  const reference = GPUS.find((item) => item.key === REFERENCE)
  return (game.fps[REFERENCE][resolution] * gpu.average[resolution]) / reference.average[resolution]
}

// FPS của một máy: VGA vẽ được bao nhiêu, nhưng không vượt mức CPU theo kịp. null khi chưa có số của VGA hoặc CPU.
export function estimateFps(build, game, resolution) {
  const gpu = gpuOf(build?.GPU)
  const cpu = cpuOf(build?.CPU)
  if (!gpu || !cpu) return null
  const measured = game.fps[gpu.key]?.[resolution]
  const fromGpu = measured ?? scaledFps(game, gpu, resolution)
  const fromCpu = game.cpuLimit * cpu.speed
  const limit = fromCpu < fromGpu ? 'CPU' : 'GPU'
  return { fps: Math.round(Math.min(fromGpu, fromCpu)), limit, measured: Boolean(measured) && limit === 'GPU' }
}

export const feelOf = (fps) => (fps >= 100 ? 'Rất mượt' : fps >= SMOOTH ? 'Mượt' : fps >= 30 ? 'Chơi được' : 'Giật')

// Đổi đúng một món (CPU hoặc VGA) lắp vừa máy để nhanh hơn rõ rệt, chọn cách tốn ít tiền nhất.
export function upgradeFor(build, parts, game, resolution) {
  const now = estimateFps(build, game, resolution)
  if (!now) return null
  return (
    parts
      .filter((part) => (part.slot === 'CPU' || part.slot === 'GPU') && part.available && part.price > build[part.slot].price)
      .map((part) => ({ part, extra: part.price - build[part.slot].price, next: { ...build, [part.slot]: part } }))
      .map((item) => ({ ...item, from: now.fps, to: estimateFps(item.next, game, resolution)?.fps ?? 0 }))
      .filter((item) => item.to >= now.fps * WORTH_IT && !errorsOf(item.next).length)
      .sort((a, b) => a.extra - b.extra || b.to - a.to)[0] ?? null
  )
}
