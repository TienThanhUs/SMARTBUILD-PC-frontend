import { apiClient } from './client'

const unwrap = (response) => response.data?.data ?? response.data

export const EMPTY_ADDRESS = Object.freeze({
  receiverName: '',
  phone: '',
  province: '',
  district: '',
  ward: '',
  street: '',
  isDefault: false,
})

export function normalizeAddress(raw = {}) {
  return {
    id: raw.id ?? raw.addressId,
    receiverName: raw.recipientName ?? raw.receiverName ?? raw.fullName ?? '',
    phone: raw.phone ?? raw.phoneNumber ?? '',
    province: raw.city ?? raw.province ?? '',
    district: raw.district ?? '',
    ward: raw.ward ?? '',
    street: raw.street ?? raw.addressLine ?? '',
    isDefault: Boolean(raw.isDefault ?? raw.default ?? raw.is_default),
  }
}

export const formatAddress = (a) =>
  [a.street, a.ward, a.district, a.province].filter(Boolean).join(', ')

// Backend (Spring Boot) dùng recipientName + city; spreadsheet dùng receiverName + province.
// Gửi cả hai tên trường: Jackson bỏ qua field thừa.
const toBody = (a) => {
  const recipientName = a.receiverName.trim()
  const city = a.province.trim()
  return {
    recipientName,
    receiverName: recipientName,
    phone: a.phone.replace(/\s+/g, ''),
    city,
    province: city,
    district: a.district.trim(),
    ward: a.ward.trim(),
    street: a.street.trim(),
    isDefault: Boolean(a.isDefault),
  }
}

const idOf = (data) => data?.id ?? data?.addressId

export const addressApi = {
  async list() {
    const data = await apiClient.get('/addresses').then(unwrap)
    const items = Array.isArray(data) ? data : (data?.items ?? data?.content ?? [])
    return items.map(normalizeAddress)
  },
  // Mỗi user tối đa 1 địa chỉ mặc định; đặt mặc định qua endpoint riêng.
  setDefault: (id) => apiClient.put(`/addresses/${id}/default`).then(unwrap),

  async create(address) {
    const created = await apiClient.post('/addresses', toBody(address)).then(unwrap)
    if (address.isDefault && idOf(created)) await addressApi.setDefault(idOf(created))
    return created
  },

  async update(id, address, wasDefault = false) {
    const updated = await apiClient.put(`/addresses/${id}`, toBody(address)).then(unwrap)
    if (address.isDefault && !wasDefault) await addressApi.setDefault(id)
    return updated
  },

  remove: (id) => apiClient.delete(`/addresses/${id}`).then(unwrap),
}
