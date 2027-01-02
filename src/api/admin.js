import { apiClient } from './client'
import { unwrapList } from '../utils/page'

const unwrap = (response) => response.data?.data ?? response.data
const clean = (params) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null),
  )

export const adminApi = {
  async getRevenue(params = {}) {
    return unwrap(await apiClient.get('/admin/dashboard/revenue', { params: clean(params) }))
  },
  async getProducts(params = {}) {
    const response = await apiClient.get('/admin/products', { params: clean(params) })
    return unwrapList(response.data)
  },
  async createProduct(body) {
    return unwrap(await apiClient.post('/admin/products', body))
  },
  async updateProduct(id, body) {
    return unwrap(await apiClient.put(`/admin/products/${id}`, body))
  },
  async deleteProduct(id) {
    return unwrap(await apiClient.delete(`/admin/products/${id}`))
  },
  async getCategories(params = {}) {
    const response = await apiClient.get('/admin/categories', { params: clean(params) })
    return unwrapList(response.data)
  },
  async createCategory(body) {
    return unwrap(await apiClient.post('/admin/categories', body))
  },
  async updateCategory(id, body) {
    return unwrap(await apiClient.put(`/admin/categories/${id}`, body))
  },
  async deleteCategory(id) {
    return unwrap(await apiClient.delete(`/admin/categories/${id}`))
  },
  async getCoupons(params = {}) {
    const response = await apiClient.get('/admin/coupons', { params: clean(params) })
    return unwrapList(response.data)
  },
  async createCoupon(body) {
    return unwrap(await apiClient.post('/admin/coupons', body))
  },
  async updateCoupon(id, body) {
    return unwrap(await apiClient.put(`/admin/coupons/${id}`, body))
  },
  async deleteCoupon(id) {
    return unwrap(await apiClient.delete(`/admin/coupons/${id}`))
  },
  async updateCouponStatus(id, isActive) {
    return unwrap(await apiClient.patch(`/admin/coupons/${id}/status`, { isActive }))
  },
  async getUsers(params = {}) {
    const response = await apiClient.get('/admin/users', { params: clean(params) })
    return unwrapList(response.data)
  },
  async createUser(body) {
    return unwrap(await apiClient.post('/admin/users', clean(body)))
  },
  async updateUserRole(id, role) {
    return unwrap(await apiClient.patch(`/admin/users/${id}/role`, { role }))
  },
  async updateUserStatus(id, isActive) {
    return unwrap(await apiClient.patch(`/admin/users/${id}/status`, { isActive }))
  },
}
