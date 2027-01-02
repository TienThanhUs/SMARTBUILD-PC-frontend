import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { GAMES, GPUS, RESOLUTIONS } from '../src/data/fpsData.js'
import { cpuOf, estimateFps, gameOf, gpuOf, scaledFps, upgradeFor } from '../src/utils/fps.js'
import { toPart } from '../src/utils/part.js'
import { createPicker, errorsOf } from '../src/utils/pcBuild.js'

const read = (file) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url)))
const parts = [...read('smartbuild_components_60.json'), ...read('smartbuild_cases_bo_sung.json')].map((item) => toPart(item))
const picker = createPicker(parts)
const find = (slot, text) => parts.find((part) => part.slot === slot && part.name.includes(text))

test('mọi CPU và VGA đang bán đều nhận ra được, không lẫn bản Ti với bản thường', () => {
  for (const part of parts) {
    if (part.slot === 'GPU') assert.ok(gpuOf(part), part.name)
    if (part.slot === 'CPU') assert.ok(cpuOf(part), part.name)
  }
  assert.equal(gpuOf({ name: 'RTX 4060 Ti 8GB' }).key, '4060Ti')
  assert.equal(gpuOf({ name: 'RTX 4070 Ti SUPER' }).key, '4070TiS')
  assert.equal(gpuOf({ name: 'RTX 5090' }), null)
})

test('có số đo thì dùng, chưa có thì ước tính', () => {
  const CPU = find('CPU', '7800X3D')
  const cyberpunk = gameOf('cyberpunk')
  assert.deepEqual(estimateFps({ CPU, GPU: find('GPU', '4070 SUPER') }, cyberpunk, 1), { fps: 92, limit: 'GPU', measured: true })
  assert.equal(estimateFps({ CPU, GPU: find('GPU', '4080 SUPER') }, cyberpunk, 1).measured, false)
  assert.equal(estimateFps({ CPU, GPU: { name: 'RTX 5090' } }, cyberpunk, 1), null)
})

test('CPU yếu giới hạn VGA mạnh', () => {
  const GPU = find('GPU', '4080 SUPER')
  const weak = estimateFps({ CPU: find('CPU', '12100F'), GPU }, gameOf('cs2'), 0)
  const strong = estimateFps({ CPU: find('CPU', '7800X3D'), GPU }, gameOf('cs2'), 0)
  assert.equal(weak.limit, 'CPU')
  assert.equal(strong.limit, 'GPU')
  assert.ok(weak.fps < strong.fps)
})

test('sai số khi ước tính từ RTX 4060 Ti: dưới 15% ở 1080p và 2K', (t) => {
  RESOLUTIONS.forEach((name, resolution) => {
    const errors = []
    for (const game of GAMES.filter((item) => item.key !== 'average')) {
      for (const gpu of GPUS.filter((item) => item.key !== '4060Ti')) {
        const real = game.fps[gpu.key]?.[resolution]
        if (real) errors.push(Math.abs(scaledFps(game, gpu, resolution) / real - 1) * 100)
      }
    }
    const mean = errors.reduce((sum, value) => sum + value, 0) / errors.length
    t.diagnostic(`${name}: ${errors.length} phép thử, lệch trung bình ${mean.toFixed(1)}%, lớn nhất ${Math.max(...errors).toFixed(1)}%`)
    if (resolution < 2) assert.ok(mean < 15)
  })
})

test('gợi ý nâng cấp lắp vừa máy và nhanh hơn ít nhất 10%', () => {
  for (const budget of [16, 20, 30, 45]) {
    const build = picker.pick(budget * 1e6)
    for (const game of GAMES) {
      const tip = upgradeFor(build, parts, game, 1)
      if (!tip) continue
      assert.ok(tip.to >= tip.from * 1.1 && tip.extra > 0)
      assert.deepEqual(errorsOf(tip.next), [])
    }
  }
})

test('máy 45 triệu dùng VGA mạnh hơn máy 30 triệu', () => {
  const y70 = find('CASE', 'Y70')
  const fps = (build) => estimateFps(build, gameOf('average'), 1).fps
  assert.ok(fps(picker.pick(45e6, 'game', { CASE: y70 })) > fps(picker.pick(30e6)))
})
