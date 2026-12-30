// Bảng màu cho thùng máy: vỏ, đèn, dây. `css` là màu của nút chọn, `colors` là màu trong mô hình 3D.
export const SHELLS = {
  trang: { label: 'Trắng', css: '#f7f8fb', colors: ['#f7f8fb', '#f1f3f8', '#ffffff'] },
  den: { label: 'Đen', css: '#17181d', colors: ['#17181d', '#1b1c22', '#33353f'], dark: true },
  hong: { label: 'Hồng', css: '#ffc1d2', colors: ['#ffb9cc', '#ffc4d3', '#ffd9e3'] },
  bien: { label: 'Xanh biển', css: 'linear-gradient(135deg,#1a3dff,#14a8ff 55%,#4af0dc)', colors: ['#1a3dff', '#14a8ff', '#4af0dc'] },
  keo: { label: 'Tím hồng', css: 'linear-gradient(135deg,#7f6bff,#d58cff 50%,#ff9ccb)', colors: ['#7f6bff', '#d58cff', '#ff9ccb'] },
  dao: { label: 'Cam đào', css: 'linear-gradient(135deg,#ff7a4d,#ff9aa8 55%,#ffd0a6)', colors: ['#ff7a4d', '#ff9aa8', '#ffd0a6'] },
}

export const LIGHTS = {
  keo: { label: 'Kẹo', css: 'conic-gradient(#ff2f86,#8a3cff,#1f7bff,#19e0d2,#ff2f86)', colors: ['#ff2f86', '#8a3cff', '#1f7bff', '#19e0d2'] },
  bien: { label: 'Biển', css: 'conic-gradient(#0a5cff,#12c4ff,#3bffd9,#0a5cff)', colors: ['#0a5cff', '#12c4ff', '#3bffd9', '#1580ff'] },
  hoang: { label: 'Hoàng hôn', css: 'conic-gradient(#ff3d2e,#ff8a1f,#ff3f9b,#b13cff,#ff3d2e)', colors: ['#ff3d2e', '#ff8a1f', '#ff3f9b', '#b13cff'] },
  la: { label: 'Lá', css: 'conic-gradient(#22e06a,#b7f53a,#18d9a8,#22e06a)', colors: ['#22e06a', '#b7f53a', '#18d9a8', '#3affc0'] },
  trang: { label: 'Trắng', css: '#fff', colors: ['#ffffff', '#eaf2ff', '#ffffff', '#eaf2ff'] },
}

export const CABLES = {
  keo: { label: 'Hồng tím xanh', css: 'linear-gradient(135deg,#ff4f9a,#8f5bff 50%,#2ea8ff)', colors: ['#ff4f9a', '#8f5bff', '#2ea8ff'] },
  bien: { label: 'Xanh biển', css: 'linear-gradient(135deg,#2430f0,#1f6bff 50%,#2fc4ff)', colors: ['#2430f0', '#1f6bff', '#2fc4ff'] },
  hoang: { label: 'Cam hồng', css: 'linear-gradient(135deg,#ff9a2e,#ff4f6d 50%,#c04dff)', colors: ['#ff9a2e', '#ff4f6d', '#c04dff'] },
  la: { label: 'Xanh lá', css: 'linear-gradient(135deg,#c4f53a,#2fe07c 50%,#14c9b8)', colors: ['#c4f53a', '#2fe07c', '#14c9b8'] },
  bac: { label: 'Trắng bạc', css: 'linear-gradient(135deg,#fff,#c9d6ee 60%,#fff)', colors: ['#ffffff', '#c9d6ee', '#ffffff'] },
}

export const LOOK_GROUPS = [
  { key: 'shell', label: 'Vỏ', options: SHELLS },
  { key: 'light', label: 'Đèn', options: LIGHTS },
  { key: 'cable', label: 'Dây', options: CABLES },
]
