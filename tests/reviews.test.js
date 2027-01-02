import assert from 'node:assert/strict'
import test from 'node:test'
import { toLocalInput } from '../src/utils/admin.js'
import { countByStar, normalizeReviews } from '../src/utils/reviews.js'
import { MAX_SAVED, addSaved, buildCode, parseSaved, readBuildCode } from '../src/utils/savedBuilds.js'

const cpu = { id: 12, slot: 'CPU' }
const gpu = { id: 7, slot: 'GPU' }
const byId = new Map([['12', cpu], ['7', gpu]])

test('điểm trung bình lấy từ backend, không có thì tự tính', () => {
  const list = [{ rating: 5 }, { rating: 4 }]
  assert.deepEqual(normalizeReviews({ data: { averageRating: 4.3, totalReviews: 30, content: list } }), { list, total: 30, average: 4.3 })
  assert.deepEqual(normalizeReviews(list), { list, total: 2, average: 4.5 })
  assert.deepEqual(normalizeReviews(null), { list: [], total: 0, average: 0 })
  assert.deepEqual(countByStar(list).map((row) => row.count), [1, 1, 0, 0, 0])
})

test('link máy đọc lại đúng các món, món không còn bán thì đếm riêng', () => {
  const code = buildCode({ GPU: gpu, CPU: cpu })
  assert.equal(code, buildCode({ CPU: cpu, GPU: gpu }))
  assert.deepEqual(readBuildCode(code, byId), { build: { CPU: cpu, GPU: gpu }, missing: 0 })
  assert.deepEqual(readBuildCode('12.999.12', byId), { build: { CPU: cpu }, missing: 1 })
  assert.deepEqual(readBuildCode(null, byId), { build: {}, missing: 0 })
})

test('lưu lại cùng một máy thì thay bản cũ, tối đa 20 máy', () => {
  const list = addSaved(addSaved([], { code: '1', name: 'A' }), { code: '1', name: 'B' })
  assert.deepEqual(list, [{ code: '1', name: 'B' }])
  const many = Array.from({ length: 25 }, (_, i) => ({ code: `${i}`, name: 'x' }))
  assert.equal(many.reduce(addSaved, []).length, MAX_SAVED)
  assert.deepEqual(parseSaved('hỏng'), [])
})

test('giờ trong form sửa mã giảm giá là giờ máy', () => {
  const date = new Date(2026, 11, 5, 8, 3)
  assert.equal(toLocalInput(date.toISOString()), '2026-12-05T08:03')
  assert.equal(toLocalInput(null), '')
})
