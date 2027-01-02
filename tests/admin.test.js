import assert from 'node:assert/strict'
import test from 'node:test'
import { buildDateRange, fillTimeline, shortPeriod, validateCoupon } from '../src/utils/admin.js'

test('khoảng ngày của dashboard tính theo giờ máy, không lùi sang hôm trước', () => {
  const range = buildDateRange(7, new Date(2027, 0, 3, 1, 30))
  assert.deepEqual(range, { from: '2026-12-28', to: '2027-01-03', groupBy: 'DAY' })
  assert.equal(buildDateRange(365, new Date(2027, 0, 3)).groupBy, 'MONTH')
})

test('mã giảm giá: chặn quá 100% và ngày kết thúc trước ngày bắt đầu', () => {
  const ok = { discountType: 'PERCENTAGE', discountValue: '10', validFrom: '2027-01-01T00:00', validUntil: '2027-02-01T00:00' }
  assert.equal(validateCoupon(ok), '')
  assert.match(validateCoupon({ ...ok, discountValue: '150' }), /100%/)
  assert.equal(validateCoupon({ ...ok, discountType: 'FIXED_AMOUNT', discountValue: '50000' }), '')
  assert.match(validateCoupon({ ...ok, validUntil: '2026-12-01T00:00' }), /sau ngày bắt đầu/)
})

test('biểu đồ doanh thu có đủ cả ngày và tháng không có đơn', () => {
  const sale = { period: '2026-12-31', revenue: 5, orderCount: 1 }
  const days = fillTimeline([sale], { from: '2026-12-30', to: '2027-01-02', groupBy: 'DAY' })
  assert.deepEqual(days.map((d) => [d.period, d.revenue]), [['2026-12-30', 0], ['2026-12-31', 5], ['2027-01-01', 0], ['2027-01-02', 0]])
  const months = fillTimeline([{ period: '2026-12', revenue: 9 }], { from: '2026-10-31', to: '2027-01-02', groupBy: 'MONTH' })
  assert.deepEqual(months.map((m) => [m.period, m.revenue]), [['2026-10', 0], ['2026-11', 0], ['2026-12', 9], ['2027-01', 0]])
})

test('nhãn trục ngày của biểu đồ', () => {
  assert.equal(shortPeriod('2026-12-30'), '30/12')
  assert.equal(shortPeriod('2026-12'), '12/2026')
  assert.equal(shortPeriod('Tuần 1'), 'Tuần 1')
})
