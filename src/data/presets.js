// Máy ráp sẵn: ngân sách (triệu), tên máy, mẫu case muốn dùng (theo thứ tự ưu tiên, mã trong utils/partArt).
// Kho không có mẫu case đó thì lấy mẫu kế tiếp, hết danh sách thì để bộ chọn tự lấy case vừa tiền.
// `poster` là ảnh hiện trong lúc chờ mô hình 3D, `mix` là phối màu riêng thay cho màu gốc của case.
const AIR903 = ['air903']
const XR_WHITE = ['case_xrw', 'xr']
const H9 = ['h9']
const Y70 = ['y70', 'lan216']
const LANCOOL = ['lan216']

export const BUDGET_LEVELS = [
  { budget: 16, cases: AIR903 },
  { budget: 20, cases: ['h5'], poster: 'case_h5' },
  { budget: 30, cases: XR_WHITE, poster: 'may-trang-chu', mix: { shell: 'trang', light: 'bien', cable: 'keo' } },
  { budget: 45, cases: Y70 },
]
export const DEFAULT_LEVEL = 30

export const READY_SETS = {
  game: [
    { budget: 16, title: 'Game nhẹ, Full HD', cases: AIR903 },
    { budget: 20, title: 'Game Full HD', cases: XR_WHITE },
    { budget: 30, title: 'Game nặng, 2K', cases: H9 },
    { budget: 45, title: 'Game nặng, 4K', cases: Y70 },
  ],
  studio: [
    { budget: 20, title: 'Dựng phim Full HD', cases: XR_WHITE },
    { budget: 30, title: 'Dựng phim 4K', cases: AIR903 },
    { budget: 45, title: 'Đồ họa 3D', cases: H9 },
    { budget: 60, title: 'Dựng hình cả ngày', cases: Y70 },
  ],
  work: [
    { budget: 16, title: 'Học và văn phòng', cases: XR_WHITE },
    { budget: 20, title: 'Lập trình, mở nhiều cửa sổ', cases: AIR903 },
    { budget: 25, title: 'Chạy máy ảo, xử lý dữ liệu', cases: LANCOOL },
  ],
}

export const DEFAULT_SET_INDEX = 2

// Lời khuyên ở mỗi bước tự ráp, có thể khác nhau theo nhu cầu.
export const STEP_HINTS = {
  CPU: {
    game: 'Game cần 6 nhân là ổn. Phần tiền còn lại để dành cho VGA.',
    studio: 'Nhiều nhân giúp xuất phim và dựng hình nhanh hơn.',
    work: 'Từ 4 tới 6 nhân là đủ cho văn phòng, học online và lập trình nhẹ.',
  },
  MAINBOARD: 'Phải cùng chân cắm với CPU. Loại RAM cũng do mainboard quyết định.',
  RAM: {
    game: '16 GB là mức nên có. Lấy 32 GB nếu hay mở nhiều thứ cùng lúc.',
    studio: 'Nên từ 32 GB, dựng phim dài rất tốn RAM.',
    work: '16 GB là đủ, chạy máy ảo thì lấy 32 GB.',
  },
  COOLER: 'Phải chịu được nhiệt CPU tỏa ra. Tản nước 360 mm gắn trên nóc case nên cần case đủ chỗ.',
  STORAGE: {
    game: 'Nhiều game nặng cả trăm GB, nên lấy 1 TB nếu đủ tiền.',
    studio: 'Nên từ 1 TB và ghi nhanh, vì tệp phim rất lớn.',
    work: '500 GB là đủ cho hệ điều hành và tài liệu.',
  },
  GPU: {
    game: 'Món quyết định game chạy mượt tới đâu, nên dồn tiền nhiều nhất vào đây.',
    studio: 'Nên từ 12 GB bộ nhớ nếu dựng 4K hoặc 3D.',
    work: 'Không cần card mạnh. CPU có đồ họa tích hợp thì bỏ qua được.',
  },
  PSU: 'Lấy theo mức VGA khuyến nghị trở lên.',
  CASE: 'Chọn sau cùng để biết VGA dài bao nhiêu, bo cỡ nào và tản nước bao nhiêu mm.',
}
export const hintFor = (slotKey, purpose) =>
  typeof STEP_HINTS[slotKey] === 'string' ? STEP_HINTS[slotKey] : STEP_HINTS[slotKey][purpose]
