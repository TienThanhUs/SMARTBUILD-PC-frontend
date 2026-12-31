import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesFilters } from '../src/utils/partFilter.js'

const part = (name, color) => ({ slot: 'CASE', name, price: 1, specs: {}, product: { color } })

test('lọc màu: nhiều màu là hoặc, không cần dấu, so theo cả từ', () => {
  const black = part('Case A', 'Đen')
  const white = part('Case B', 'Trắng')
  assert.equal(matchesFilters(black, { color: 'den' }), true)
  assert.equal(matchesFilters(white, { color: 'Đen' }), false)
  assert.equal(matchesFilters(white, { color: 'Đen, trắng' }), true)
  assert.equal(matchesFilters(part('Quạt Golden', null), { color: 'đen' }), false)
  assert.equal(matchesFilters(part('NZXT H9 Flow Đen', null), { color: 'đen' }), true)
  assert.equal(matchesFilters(white, {}), true)
})
