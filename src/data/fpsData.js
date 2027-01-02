// Số đo FPS trung bình theo [1080p, 2K, 4K]. Tom's Hardware: trung bình 11 game. HWCooling: Cyberpunk, F1, Satisfactory, sức mạnh CPU.
export const SOURCES = [
  { name: "Tom's Hardware", url: 'https://www.tomshardware.com/reviews/gpu-hierarchy,4388.html' },
  { name: 'HWCooling', url: 'https://www.hwcooling.net/en/gigabyte-geforce-rtx-5050-gaming-oc-review-budget-tier/4/' },
  { name: 'ComputerBase', url: 'https://www.computerbase.de/2024-04/counter-strike-2-benchmark-test-2024/' },
]
export const RESOLUTIONS = ['1080p', '2K', '4K']

// Xếp từ mạnh tới yếu. Tên nào khớp trước thì lấy, nên bản Ti và SUPER phải đứng trước bản thường.
export const GPUS = [
  { key: '4080S', name: 'RTX 4080 SUPER', match: /RTX\s*4080\s*SUPER/i, average: [158.9, 118.6, 69.4] },
  { key: '4070TiS', name: 'RTX 4070 Ti SUPER', match: /RTX\s*4070\s*Ti\s*SUPER/i, average: [141.2, 104, 58.5] },
  { key: '4070S', name: 'RTX 4070 SUPER', match: /RTX\s*4070\s*SUPER/i, average: [126.7, 91.2, 49.2] },
  { key: '4060Ti', name: 'RTX 4060 Ti', match: /RTX\s*4060\s*Ti/i, average: [88, 58.9, 23.9] },
  { key: '4060', name: 'RTX 4060', match: /RTX\s*4060(?!\s*Ti)/i, average: [71.5, 47.6, 17.4] },
  { key: '3060', name: 'RTX 3060', match: /RTX\s*3060(?!\s*Ti)/i, average: [61.5, 41.9, 22.2] },
  { key: '6600', name: 'RX 6600', match: /RX\s*6600(?!\s*XT)/i, average: [51.9, 24.8, 14.5] },
]

// Sức mạnh chơi game so với Ryzen 7 7800X3D: trung bình nhân của F1 2020 và CS:GO ở 720p thấp (HWCooling, bài i5-14400F), tối đa 1.
export const CPUS = [
  { name: 'Ryzen 7 7800X3D', match: /7800X3D/i, speed: 1 },
  { name: 'Core i7-14700K', match: /14700K/i, speed: 1 },
  { name: 'Core i5-13600K', match: /13600K/i, speed: 0.93 },
  { name: 'Ryzen 5 5600', match: /Ryzen 5 5600(?!X|G)/i, speed: 0.72 },
  { name: 'Core i5-12400F', match: /12400/i, speed: 0.66 },
  { name: 'Core i5-13400F', match: /13400/i, speed: 0.66 },
  { name: 'Core i5-14400F', match: /14400/i, speed: 0.66 },
  { name: 'Core i3-12100F', match: /12100/i, speed: 0.58 },
]

// `cpuLimit`: FPS cao nhất từng đo được ở 1080p với CPU đầu bảng, coi là mức CPU đó còn theo kịp.
export const GAMES = [
  {
    key: 'cs2', name: 'Counter-Strike 2', level: 'Rất cao', cpuLimit: 396,
    fps: {
      '4080S': [365.9, 258.8, 171], '4070TiS': [330.5, 222.5, 147.2], '4070S': [282.9, 187.1, 121.2], '4060Ti': [176, 118.4, 76.6],
      4060: [157.4, 104.6, 65.9], 3060: [126, 84.8, 54.7], 6600: [103.1, 66.9, null],
    },
  },
  {
    key: 'cyberpunk', name: 'Cyberpunk 2077', level: 'Ultra', cpuLimit: 284,
    fps: { '4070S': [151.5, 92.2, 39.2], '4060Ti': [98.2, 57.8, 22.5], 4060: [77.8, 44.1, 17.7], 3060: [69.6, 41.1, 17.5] },
  },
  {
    key: 'f1', name: 'F1 24', level: 'Cao', cpuLimit: 390,
    fps: { '4070S': [228.3, 186.3, 121], '4060Ti': [172, 134.7, 78], 4060: [134, 103.7, 61], 3060: [116.3, 90, 55] },
  },
  {
    key: 'satisfactory', name: 'Satisfactory', level: 'Ultra', cpuLimit: 186,
    fps: { '4060Ti': [68, 48.2, 23.9], 3060: [null, 33.3, 17.4] },
  },
  {
    key: 'average', name: 'Trung bình 11 game nặng', level: 'Ultra', cpuLimit: 204,
    fps: Object.fromEntries(GPUS.map((gpu) => [gpu.key, gpu.average])),
  },
]
