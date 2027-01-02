// Mở hộp thoại in. Tên trang là tên file khi khách chọn "Lưu dưới dạng PDF".
export function printPage(name) {
  const title = document.title
  document.title = name
  window.print()
  document.title = title
}
