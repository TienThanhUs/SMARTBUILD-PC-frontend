import assert from 'node:assert/strict'
import test from 'node:test'
import { compareRows, toggleCompare } from '../src/utils/compare.js'
import { priceBars } from '../src/utils/priceBars.js'

const gpu = (id, specs = {}) => ({ id, slot: 'GPU', specs })

test('chọn so sánh: bỏ chọn, tối đa 3, khác loại thì bắt đầu lại', () => {
  const [a, b, c, d] = [1, 2, 3, 4].map((id) => gpu(id))
  assert.deepEqual(toggleCompare([a, b], a), [b])
  assert.deepEqual(toggleCompare([a, b, c], d), [a, b, c])
  const ram = { id: 9, slot: 'RAM', specs: {} }
  assert.deepEqual(toggleCompare([a, b], ram), [ram])
})

test('bảng so sánh: đánh dấu món tốt nhất theo chiều của từng thông số', () => {
  const rows = compareRows([gpu(1, { vramGb: 8, lengthMm: 227, slots: 2 }), gpu(2, { vramGb: 16, lengthMm: 308, slots: 2 })])
  const best = (key) => rows.find((row) => row.key === key).cells.map((cell) => cell.best)
  assert.deepEqual(best('vramGb'), [false, true])
  assert.deepEqual(best('lengthMm'), [true, false])
  assert.deepEqual(best('slots'), [false, false])
  assert.equal(rows.some((row) => row.key === 'powerPin'), false)
})

test('thiếu số ở một món thì không chấm món tốt nhất', () => {
  const [row] = compareRows([gpu(1, { vramGb: 8 }), gpu(2, {})])
  assert.deepEqual(row.cells.map((cell) => [cell.text, cell.best]), [['8 GB', false], ['—', false]])
})

test('cột giá: mỗi món nằm trong đúng một cột', () => {
  const bars = priceBars([0, 1, 18, 18], 18)
  assert.equal(bars.length, 18)
  assert.equal(bars[17].height, 100)
  assert.equal(bars[0].height, 100)
  assert.equal(bars[9].height, 0)
})
