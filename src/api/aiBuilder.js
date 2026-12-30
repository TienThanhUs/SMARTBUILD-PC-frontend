import { apiClient } from './client'

export async function buildPcWithAi(payload) {
  const { data } = await apiClient.post('/ai/build-pc', payload)
  // Backend có thể bọc kết quả trong { success, data } như các API khác.
  return data?.data ?? data
}

export async function checkBuildCompatibility(componentIds) {
  const { data } = await apiClient.post('/ai/check-compatibility', { componentIds })
  return data?.data ?? data
}
