# Thanh toán VNPay + Staff Portal — thiết kế

Ngày: 2026-12-20 · Nhánh: `feature/staff-portal-vnpay` (tách từ `feature/cart-checkout`)

## Mục đích

Phần việc frontend của Quỳnh theo phân công: hoàn thiện Thanh toán (thêm VNPay bên cạnh COD đã có) và dựng giao diện Staff Portal (quản lý đơn, chi tiết đơn, tồn kho). API thật do backend làm song song; FE dựng theo danh sách API, viết lớp `src/api/*` chịu được vài dạng response, ghép thật sau.

## Mục tiêu / không làm

- Có: chọn COD hoặc VNPay ở Checkout; trang `/checkout/result`; ba trang `/staff/orders`, `/staff/orders/:id`, `/staff/inventory`.
- Không: trang Admin (của Long), `/orders` lịch sử đơn (của Long), không sửa backend.
- Thất bại nếu: staff bấm được chuyển trạng thái không hợp lệ; người dùng trả tiền VNPay xong mà không biết đơn ra sao.

## Cách tiếp cận

Đã cân nhắc hai kiểu backend VNPay; **chưa chốt nên FE hỗ trợ cả hai** (quyết định của Quỳnh):

- (a) `POST /orders` với `paymentMethod: 'VNPAY'` trả luôn `paymentUrl` → FE `window.location.assign(paymentUrl)`.
- (b) `POST /orders` chỉ tạo đơn (không có `paymentUrl`) → FE gọi tiếp `POST /payments { orderId, method: 'VNPAY', returnUrl }` lấy `paymentUrl`.

Logic: tạo đơn; nếu response có `paymentUrl`/`payUrl`/`redirectUrl` thì dùng, không thì gọi (b). `returnUrl` = `${origin}/checkout/result`.

Trang kết quả: đọc query `vnp_ResponseCode`, `vnp_TxnRef`, `vnp_Amount`. Gửi toàn bộ query cho backend xác minh chữ ký (thử `GET /payments/vnpay-return?<query>`); nếu backend lỗi/chưa có, hiển thị theo `vnp_ResponseCode` (`00` = thành công) kèm ghi chú "đang chờ xác nhận". Không có tham số VNPay → báo không có giao dịch.

## Thiết kế

**Checkout:** khối "Phương thức thanh toán" (radio COD / VNPay). VNPay: nút "Thanh toán qua VNPay", sau khi tạo đơn thì chuyển trang; không xóa giỏ ở client trước khi chuyển (backend đã xóa giỏ khi tạo đơn; giỏ sẽ được tải lại).

**Kết quả thanh toán:** ba trạng thái Thành công / Thất bại / Đang xác nhận; nút xem đơn (`/orders/:id`) và về giỏ / trang chủ.

**Quản lý đơn (`GET /staff/orders`):** bảng mã đơn, khách, ngày, tổng, phương thức thanh toán, trạng thái; lọc trạng thái (tab), tìm theo mã, phân trang (`page`, `size`, `status`, `keyword`). Mobile: dạng thẻ.

**Chi tiết đơn (`GET /staff/orders/{id}`, `PATCH /staff/orders/{id}/status { status, note? }`):** sản phẩm, địa chỉ snapshot, thanh toán, tiến trình. Chỉ hiện bước kế tiếp hợp lệ:
PENDING→CONFIRMED, CONFIRMED→PROCESSING, PROCESSING→SHIPPING, SHIPPING→DELIVERED; hủy được khi PENDING/CONFIRMED/PROCESSING. Hủy / chuyển trạng thái qua `ConfirmDialog` có sẵn.

**Tồn kho (`GET /staff/inventory`, `POST /staff/inventory/{productId}/adjust { quantity, reason }`):** bảng sản phẩm, danh mục, tồn; huy hiệu "Sắp hết" (≤5) / "Hết hàng" (0); lọc danh mục, tìm tên, chỉ hàng sắp hết; nút "Điều chỉnh" mở dialog nhập số ± và lý do bắt buộc, không cho tồn âm.

**Dùng chung:** tách nhãn/bước trạng thái đơn thành `src/utils/orderStatus.js`, `OrderDetailPage` phía khách dùng lại.

## Để người làm tự quyết

Bố cục chi tiết, tên component, cách chuẩn hóa response (theo pattern `normalize*` đang có trong repo).

## Câu hỏi gửi backend

- VNPay theo kiểu (a) hay (b); tên field `paymentUrl`; endpoint xác minh return.
- Danh sách trạng thái đơn và chuyển trạng thái nào hợp lệ; staff hủy đơn đã thanh toán VNPay thì hoàn tiền thế nào.
- Body của `adjust`: số chênh lệch (±) hay số tồn mới.
