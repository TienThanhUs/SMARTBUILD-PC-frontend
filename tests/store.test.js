import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrapPage } from '../src/types/store.js'

test('GET /products: lấy tổng số món từ totalItems, không phải số món của trang', () => {
  const products = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, name: `Món ${index + 1}`, price: 1000 }))
  const page = unwrapPage({ totalItems: 60, totalPages: 5, products })
  assert.equal(page.totalElements, 60)
  assert.equal(page.totalPages, 5)
  assert.equal(page.items.length, 12)
})
