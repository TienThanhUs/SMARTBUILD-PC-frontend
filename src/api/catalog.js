import { apiClient } from './client'

// Theo PLAN.md Mục 3.1 (#4, #5):
// - GET /products -> { totalItems, totalPages, products }
// - GET /products/{id} -> { productInfo, specs, reviews }
export const catalogApi = {
  getProducts: (params) => apiClient.get('/products', { params }).then((r) => r.data),
  getProduct: (id) => apiClient.get(`/products/${id}`).then((r) => r.data),
}
