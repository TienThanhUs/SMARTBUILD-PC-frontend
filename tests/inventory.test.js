import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LOW_STOCK_THRESHOLD, stockLevel, validateAdjustment } from '../src/utils/inventory.js'

test('stockLevel', () => {
  assert.equal(LOW_STOCK_THRESHOLD, 5)
  assert.equal(stockLevel(0), 'out')
  assert.equal(stockLevel(5), 'low')
  assert.equal(stockLevel(6), 'ok')
})

test('validateAdjustment rejects bad input', () => {
  assert.ok(validateAdjustment({ current: 3, delta: 0, reason: 'x' }))
  assert.ok(validateAdjustment({ current: 3, delta: -4, reason: 'x' }))
  assert.ok(validateAdjustment({ current: 3, delta: 1, reason: '  ' }))
  assert.ok(validateAdjustment({ current: 3, delta: 1.5, reason: 'x' }))
  assert.ok(validateAdjustment({ current: 3, delta: Number.NaN, reason: 'x' }))
})

test('validateAdjustment accepts valid input', () => {
  assert.equal(validateAdjustment({ current: 3, delta: -3, reason: 'Kiểm kê' }), null)
  assert.equal(validateAdjustment({ current: 0, delta: 10, reason: 'Nhập hàng' }), null)
})
