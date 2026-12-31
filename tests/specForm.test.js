import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildSpecs, missingSpecs, specFieldsOf, toInput } from '../src/utils/specForm.js'

const items = JSON.parse(readFileSync(new URL('../public/smartbuild_components_60.json', import.meta.url)))
const untouched = (specs) => (field) => toInput(field, specs?.[field.key])
const typing = (specs, input) => (field) => input[field.key] ?? untouched(specs)(field)

test('mở form rồi lưu ngay thì thông số của 60 linh kiện không đổi', () => {
  for (const { category, specs } of items) {
    assert.deepEqual(buildSpecs({ category, specs, read: untouched(specs) }), specs)
    assert.deepEqual(missingSpecs(category, specs), [])
    const keys = specFieldsOf(category).map((field) => field.key)
    assert.deepEqual(Object.keys(specs).filter((key) => !keys.includes(key)), [])
  }
})

test('ô nhập được đổi về đúng kiểu dữ liệu', () => {
  const read = typing({}, { socket: ' AM5 ', tdp: '120', hasIgpu: 'false', ramSupport: ['DDR5'] })
  assert.deepEqual(buildSpecs({ category: 'CPU', specs: {}, read }), {
    socket: 'AM5', tdp: 120, ramSupport: ['DDR5'], hasIgpu: false,
  })
})

test('giữ khóa lạ và giá trị sai kiểu không sửa, xóa ô để trống', () => {
  const specs = { wattage: '650W', efficiency: '80 Plus Gold', warrantyYears: 5 }
  const read = typing(specs, { efficiency: '' })
  assert.deepEqual(buildSpecs({ category: 'PSU', specs, read }), { wattage: '650W', warrantyYears: 5 })
})

test('đổi danh mục thì bỏ thông số của loại cũ', () => {
  const specs = { socket: 'AM5', cores: 8, note: 'x' }
  const result = buildSpecs({ category: 'MAINBOARD', oldCategory: 'CPU', specs, read: untouched(specs) })
  assert.deepEqual(result, { socket: 'AM5', note: 'x' })
})

test('báo thông số còn thiếu; tản nhiệt chỉ cần chiều cao hoặc cỡ két', () => {
  assert.deepEqual(missingSpecs('GPU', { lengthMm: 240 }), ['recommendedPsuWattage'])
  assert.deepEqual(missingSpecs('COOLER', { supportedSockets: ['AM5'], maxTdpSupport: 200, radiatorSizeMm: 360 }), [])
  assert.deepEqual(missingSpecs('MONITOR', {}), [])
})
