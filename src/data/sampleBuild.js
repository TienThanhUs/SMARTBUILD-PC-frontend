// Máy minh họa cho các trang không có máy cụ thể (đăng nhập, giỏ trống, đơn hàng thiếu món).
// Chỉ gồm những thông số mà mô hình 3D cần, không phải sản phẩm để bán.
const part = (slot, name, specs = {}) => ({ id: `mau-${slot}`, slot, name, shortName: name, price: 0, specs })

export const SAMPLE_BUILD = Object.freeze({
  CPU: part('CPU', 'CPU'),
  MAINBOARD: part('MAINBOARD', 'Mainboard', { formFactor: 'ATX' }),
  RAM: part('RAM', 'RAM', { modules: '2x16GB', rgb: true }),
  COOLER: part('COOLER', 'Tản nước RGB', { radiatorSizeMm: 360 }),
  STORAGE: part('STORAGE', 'SSD'),
  GPU: part('GPU', 'VGA White', { lengthMm: 281 }),
  PSU: part('PSU', 'Nguồn'),
  CASE: part('CASE', 'NZXT H9 Flow White', { formFactor: 'ATX Dual-Chamber' }),
})
