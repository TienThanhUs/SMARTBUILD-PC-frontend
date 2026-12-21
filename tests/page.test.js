import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unwrapList } from '../src/utils/page.js'

const double = (x) => ({ v: x.v * 2 })

test('unwrapList: plain array', () => {
  const r = unwrapList([{ v: 1 }, { v: 2 }], double)
  assert.deepEqual(r.items, [{ v: 2 }, { v: 4 }])
  assert.equal(r.page, 0)
  assert.equal(r.totalPages, 1)
  assert.equal(r.totalElements, 2)
})

test('unwrapList: Spring page', () => {
  const r = unwrapList({ content: [{ v: 1 }], totalPages: 2, number: 1, size: 20, totalElements: 21 }, double)
  assert.deepEqual(r.items, [{ v: 2 }])
  assert.equal(r.page, 1)
  assert.equal(r.totalPages, 2)
  assert.equal(r.totalElements, 21)
})

test('unwrapList: sheet shape wrapped in data', () => {
  const r = unwrapList({ data: { items: [{ v: 3 }], page: 0, totalPages: 1, totalElements: 1 } }, double)
  assert.deepEqual(r.items, [{ v: 6 }])
  assert.equal(r.totalPages, 1)
})

test('unwrapList: empty / null', () => {
  const r = unwrapList(null, double)
  assert.deepEqual(r.items, [])
  assert.equal(r.totalPages, 1)
})
