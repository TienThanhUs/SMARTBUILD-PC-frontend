import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { artOf, caseModelOf, modelConfig, pictureOf } from '../src/utils/partArt.js'
import { shortNameOf, toPart } from '../src/utils/part.js'
import { matchesFilters } from '../src/utils/partFilter.js'
import {
  SLOTS, checkBuild, conflictsOf, createPicker, errorsOf, isComplete, toSlotKey, totalPrice,
} from '../src/utils/pcBuild.js'

const read = (file) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url)))
const parts = [...read('smartbuild_components_60.json'), ...read('smartbuild_cases_bo_sung.json')].map((item) => toPart(item))
const byId = new Map(parts.map((part) => [part.id, part]))
const picker = createPicker(parts)

test('nhận mã danh mục của backend lẫn của file JSON', () => {
  assert.equal(toSlotKey('SSD'), 'STORAGE')
  assert.equal(toSlotKey('Mainboard'), 'MAINBOARD')
  assert.equal(toSlotKey('khác'), null)
  assert.equal(parts.length, 62)
})

test('báo lỗi khi linh kiện không hợp nhau', () => {
  const intel = byId.get(2)
  const amdBoard = byId.get(16)
  assert.deepEqual(errorsOf({ CPU: intel, MAINBOARD: amdBoard }).map((item) => item.title), ['Chân cắm CPU'])
  // RAM DDR4 vào bo DDR5
  assert.equal(conflictsOf(byId.get(18), { MAINBOARD: amdBoard })[0].title, 'Loại RAM')
  // RTX 4080 SUPER 348 mm vào case chứa tối đa 330 mm
  assert.equal(conflictsOf(byId.get(31), { CASE: byId.get(47) })[0].title, 'Chiều dài VGA')
  // Két nước 360 mm vào case chỉ lắp 240 mm trên nóc
  assert.equal(conflictsOf(byId.get(58), { CASE: byId.get(47) })[0].title, 'Két nước trên nóc')
})

test('thiếu thông số thì bỏ qua, không báo lỗi sai', () => {
  const blank = (slot) => ({ id: slot, slot, name: slot, price: 1, specs: {} })
  assert.deepEqual(checkBuild(Object.fromEntries(SLOTS.map((slot) => [slot.key, blank(slot.key)]))), [])
})

test('máy chọn theo ngân sách đủ 8 món, không vượt tiền, không có lỗi', () => {
  for (const purpose of ['game', 'studio', 'work']) {
    for (const budget of [16, 20, 25, 30, 45, 60]) {
      const build = picker.pick(budget * 1e6, purpose)
      assert.ok(build && isComplete(build), `${purpose} ${budget} triệu`)
      assert.ok(totalPrice(build) <= budget * 1e6)
      assert.deepEqual(errorsOf(build), [])
    }
  }
  assert.equal(picker.pick(3e6), null)
})

test('giữ nguyên món đã chọn và đề xuất cách sửa khi vướng', () => {
  const fixed = { CASE: byId.get(53) }
  assert.equal(picker.pick(30e6, 'game', fixed).CASE.id, 53)
  const build = picker.pick(20e6)
  const part = byId.get(build.CPU.specs.socket === 'AM5' ? 2 : 8)
  const swaps = picker.fixFor(part, build)
  assert.ok(swaps.length > 0)
  const after = { ...build, [part.slot]: part, ...Object.fromEntries(swaps.map((item) => [item.slot, item])) }
  assert.deepEqual(errorsOf(after), [])
})

test('tên ngắn, hình và mô hình 3D theo sản phẩm', () => {
  assert.equal(shortNameOf('Nguồn máy tính MSI MAG A650BN 650W 80 Plus Bronze'), 'MSI MAG A650BN 650W')
  assert.equal(caseModelOf(byId.get(53)), 'h9')
  assert.equal(artOf(byId.get(61)), 'case_xrw')
  assert.equal(modelConfig({ CASE: byId.get(62) }).case, 'y70')
  assert.equal(pictureOf(byId.get(1)), '/pc/cpu_intel.webp')
  assert.equal(pictureOf({ ...byId.get(1), imageUrl: 'https://cdn.example/a.png' }), 'https://cdn.example/a.png')
})

test('lọc linh kiện theo cùng tham số với API', () => {
  const count = (params) => parts.filter((part) => matchesFilters(part, params)).length
  assert.equal(count({}), 62)
  assert.equal(count({ category: 'STORAGE' }), 7)
  assert.equal(count({ category: 'MAINBOARD', socket: 'AM5' }), 1)
  assert.equal(count({ keyword: 'nguon corsair', maxPrice: 2700000 }), 2)
})
