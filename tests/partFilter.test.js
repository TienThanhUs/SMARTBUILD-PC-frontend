import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesFilters, suggestParts } from '../src/utils/partFilter.js'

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

test('gợi ý tìm kiếm: theo tên, không cần dấu, tối đa 5 món', () => {
  const parts = ['Nguồn MSI 650W', 'VGA RTX 4060', 'VGA RTX 4060 Ti'].map((name) => part(name))
  assert.deepEqual(suggestParts(parts, 'nguon msi').map((item) => item.name), ['Nguồn MSI 650W'])
  assert.equal(suggestParts(parts, '4060').length, 2)
  assert.deepEqual(suggestParts(parts, '  '), [])
  assert.equal(suggestParts(Array(9).fill(parts[1]), 'rtx').length, 5)
})
