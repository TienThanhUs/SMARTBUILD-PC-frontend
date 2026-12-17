import { apiClient } from './client'

export async function buildPcWithAi(payload) {
  const { data } = await apiClient.post('/ai/build-pc', payload)
  return data
}

export async function checkBuildCompatibility(componentIds) {
  const { data } = await apiClient.post('/ai/check-compatibility', { componentIds })
  return data
}
