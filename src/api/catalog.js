import { apiClient } from './client'

// Theo PLAN.md Mục 3.1 (#4, #5) + CategoryController / ReviewController:
// - GET /categories -> danh sách danh mục kèm số lượng sản phẩm
// - GET /products -> { totalItems, totalPages, products }
// - GET /products/{id} -> { productInfo, specs, reviews }
// - GET /products/{id}/reviews -> danh sách đánh giá sản phẩm
export const catalogApi = {
  getCategories: () => apiClient.get('/categories').then((r) => r.data),
  getProducts: (params) => apiClient.get('/products', { params }).then((r) => r.data),
  getProduct: (id) => apiClient.get(`/products/${id}`).then((r) => r.data),
  getReviews: (id) => apiClient.get(`/products/${id}/reviews`, { params: { size: 100 } }).then((r) => r.data),
}
