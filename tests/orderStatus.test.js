import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ORDER_STEPS,
  ORDER_STATUS_LABELS,
  normalizeOrderStatus,
  toApiOrderStatus,
  nextStatus,
} from '../src/utils/orderStatus.js'

test('steps follow the API sheet: 3 steps', () => {
  assert.deepEqual(ORDER_STEPS, ['PENDING', 'ASSEMBLING', 'DELIVERED'])
  assert.equal(ORDER_STATUS_LABELS.ASSEMBLING, 'Đang lắp ráp')
  assert.equal(ORDER_STATUS_LABELS.CANCELLED, 'Đã hủy')
})

test('normalizeOrderStatus accepts Vietnamese and English codes', () => {
  assert.equal(normalizeOrderStatus('cho_xac_nhan'), 'PENDING')
  assert.equal(normalizeOrderStatus('PENDING'), 'PENDING')
  assert.equal(normalizeOrderStatus('PROCESSING'), 'ASSEMBLING')
  assert.equal(normalizeOrderStatus('DANG_LAP_RAP'), 'ASSEMBLING')
  assert.equal(normalizeOrderStatus('DA_GIAO'), 'DELIVERED')
  assert.equal(normalizeOrderStatus('DA_HUY'), 'CANCELLED')
  assert.equal(normalizeOrderStatus(' cancelled '), 'CANCELLED')
  assert.equal(normalizeOrderStatus('xyz'), null)
  assert.equal(normalizeOrderStatus(undefined), null)
})

test('nextStatus moves one step forward only', () => {
  assert.equal(nextStatus('PENDING'), 'ASSEMBLING')
  assert.equal(nextStatus('ASSEMBLING'), 'DELIVERED')
  assert.equal(nextStatus('SHIPPING'), 'DELIVERED')
  assert.equal(nextStatus('DELIVERED'), null)
  assert.equal(nextStatus('CANCELLED'), null)
  assert.equal(nextStatus(null), null)
})

test('toApiOrderStatus mirrors the code style the backend returned', () => {
  assert.equal(toApiOrderStatus('ASSEMBLING', 'CHO_XAC_NHAN'), 'DANG_LAP_RAP')
  assert.equal(toApiOrderStatus('DELIVERED', 'dang_lap_rap'), 'DA_GIAO')
  assert.equal(toApiOrderStatus('ASSEMBLING', 'PENDING'), 'ASSEMBLING')
  assert.equal(toApiOrderStatus('ASSEMBLING', undefined), 'ASSEMBLING')
})
