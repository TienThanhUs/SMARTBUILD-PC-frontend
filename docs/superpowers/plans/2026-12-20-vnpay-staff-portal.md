# VNPay Checkout + Staff Portal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm VNPay vào Checkout (hỗ trợ cả hai kiểu backend), trang `/checkout/result`, và ba trang Staff Portal (danh sách đơn, chi tiết đơn, tồn kho).

**Architecture:** Logic thuần (chuyển trạng thái đơn, đọc kết quả VNPay, chọn link thanh toán, chuẩn hóa response) nằm trong `src/utils/*.js` không import gì, test bằng `node --test`. Lớp `src/api/*` gọi axios và dùng các util đó. Trang React chỉ ghép UI, kiểm tra bằng `npm run build`, `npm run lint` và chạy thử trong trình duyệt.

**Tech Stack:** React 19, React Router 8, Tailwind 4, axios, `node:test` (có sẵn trong Node 22, không cài thêm gói).

**Spec:** `docs/superpowers/specs/2026-12-20-vnpay-staff-portal-design.md`

**API nguồn:** sheet *SmartBuildPC_API_List*, tab "Danh sách API" (#24, #25, #35–#39).

## Global Constraints

- Không thêm dependency mới.
- Toàn bộ chữ trên UI bằng tiếng Việt, cùng giọng với các trang hiện có; tiền dùng `formatCurrencyVND` (`src/utils/format.js`).
- File trong `src/utils/` được test thì **không import file khác** (Node ESM cần đuôi file, Vite thì không), để `node --test` chạy trực tiếp.
- Hủy hoặc chuyển trạng thái phải qua `ConfirmDialog` (`src/components/ConfirmDialog.jsx`), không dùng `window.confirm`.
- Không đụng `/orders` (lịch sử đơn) hay trang Admin, vì hai phần đó của Long.
- Commit không có dòng Co-Authored-By/Generated with Claude. User tự push.

## Review Focus

- Bấm "Thanh toán qua VNPay" hai lần liên tiếp: chỉ được tạo một đơn (nút bị khóa khi đang gửi). Test: Task 3, bước kiểm tra tay.
- Tạo đơn VNPay xong nhưng không lấy được link (backend kiểu (b) báo lỗi): người dùng phải thấy lỗi kèm nút tới đơn vừa tạo, không bị đứng ở trang Checkout mà không biết đơn đã được tạo. Test: `resolvePaymentUrl` trong Task 1 cùng bước kiểm tra tay ở Task 3.
- `/checkout/result` mở trực tiếp khi không có query, hoặc `vnp_ResponseCode` lạ: báo "Không tìm thấy giao dịch" hoặc "Thất bại", không được báo thành công. Test: Task 1 `readVnpayReturn`.
- Staff đổi trạng thái trong lúc khách vừa hủy đơn hoặc đơn đã bị đổi ở nơi khác (backend trả 400/409): hiện lỗi và tải lại đơn, không cập nhật UI theo kiểu lạc quan. Test: Task 5, bước kiểm tra tay.
- Điều chỉnh tồn kho làm số tồn âm, số 0, hoặc lý do để trống: chặn ở form. Test: Task 1 `validateAdjustment`.

---

### Task 1: Logic thuần + test

**Files:**
- Create: `src/utils/orderStatus.js`, `src/utils/payment.js`, `src/utils/inventory.js`, `src/utils/page.js`
- Create: `tests/orderStatus.test.js`, `tests/payment.test.js`, `tests/inventory.test.js`, `tests/page.test.js`
- Modify: `package.json` (script `"test": "node --test tests/"`)

**Interfaces — Produces:**
- Trạng thái theo sheet API (#24, #28, #37). Mã nội bộ: `ORDER_STEPS = ['PENDING','ASSEMBLING','DELIVERED']` + `CANCELLED`
- `ORDER_STATUS_LABELS = { PENDING:'Chờ xác nhận', ASSEMBLING:'Đang lắp ráp', DELIVERED:'Đã giao', CANCELLED:'Đã hủy' }`
- `normalizeOrderStatus(raw) -> 'PENDING'|'ASSEMBLING'|'DELIVERED'|'CANCELLED'|null`: không phân biệt hoa/thường; `CHO_XAC_NHAN|PENDING` thành PENDING, `DANG_LAP_RAP|ASSEMBLING|PROCESSING|CONFIRMED` thành ASSEMBLING, `DA_GIAO|DELIVERED|COMPLETED|DA_HOAN_THANH` thành DELIVERED, `DA_HUY|CANCELLED|CANCELED` thành CANCELLED
- `toApiOrderStatus(status, rawSample) -> string`: nếu `rawSample` (mã backend đang trả cho đơn đó) là mã tiếng Việt (`CHO_XAC_NHAN`, `DANG_LAP_RAP`, `DA_GIAO`, `DA_HUY`) thì trả mã tiếng Việt tương ứng, không thì trả mã nội bộ
- `nextStatus(status) -> string|null`: PENDING thành ASSEMBLING, ASSEMBLING thành DELIVERED, còn lại `null`. **Staff không có thao tác hủy** (sheet #37)
- `PAYMENT_METHOD_LABELS = { COD: 'Khi nhận hàng (COD)', VNPAY: 'VNPay' }`
- `pickPaymentUrl(obj) -> string|null`: đọc `paymentUrl ?? payUrl ?? redirectUrl ?? data?.paymentUrl`, chỉ chấp nhận chuỗi bắt đầu bằng `https://` hoặc `http://`
- `async resolvePaymentUrl(order, requestPayment: (orderId) => Promise<object>) -> string`: trả `pickPaymentUrl(order)` nếu có. Nếu không có thì gọi `requestPayment(order.orderId ?? order.id)` rồi `pickPaymentUrl` kết quả. Không ra link thì throw `Error('Không lấy được liên kết thanh toán VNPay.')`
- `readVnpayReturn(searchParams: URLSearchParams) -> { status: 'none'|'success'|'failed', code, txnRef, amount }`: không có `vnp_ResponseCode` thì `'none'`; `'00'` (kèm `vnp_TransactionStatus` là `'00'` hoặc không có) thì `'success'`; còn lại `'failed'`; `amount = Number(vnp_Amount)/100`
- `LOW_STOCK_THRESHOLD = 5`; `stockLevel(qty) -> 'out'|'low'|'ok'`
- `validateAdjustment({ current, delta, reason }) -> string|null` (thông báo lỗi tiếng Việt hoặc null): delta phải là số nguyên khác 0, `current + delta >= 0`, reason trim không rỗng
- `unwrapList(data, normalize) -> { items, page, size, totalPages, totalElements }`: nhận mảng, `{content,...}` (Spring Page), `{data:{...}}`, `{items}`; giống `unwrapPage` trong `src/types/store.js` nhưng normalize được truyền vào

- [ ] **Step 1: Viết test.** Assert tối thiểu: `normalizeOrderStatus('cho_xac_nhan')==='PENDING'`, `normalizeOrderStatus('PROCESSING')==='ASSEMBLING'`, `normalizeOrderStatus('DA_HUY')==='CANCELLED'`, `normalizeOrderStatus('xyz')===null`; `nextStatus('PENDING')==='ASSEMBLING'`, `nextStatus('ASSEMBLING')==='DELIVERED'`, `nextStatus('DELIVERED')===null`, `nextStatus('CANCELLED')===null`; `toApiOrderStatus('ASSEMBLING','CHO_XAC_NHAN')==='DANG_LAP_RAP'`, `toApiOrderStatus('ASSEMBLING','PENDING')==='ASSEMBLING'`. `pickPaymentUrl({payUrl:'https://sandbox.vnpayment.vn/x'})` trả đúng link; `pickPaymentUrl({paymentUrl:'javascript:alert(1)'})===null`. `resolvePaymentUrl` kiểu (a) không gọi `requestPayment`; kiểu (b) gọi với `orderId` đúng; cả hai không có link thì reject đúng thông báo. `readVnpayReturn(new URLSearchParams(''))` cho `status==='none'`; `'vnp_ResponseCode=00&vnp_Amount=1500000000'` cho `success` và `amount===15000000`; `'vnp_ResponseCode=24'` cho `failed`; `'vnp_ResponseCode=00&vnp_TransactionStatus=02'` cho `failed`. `stockLevel(0)==='out'`, `stockLevel(5)==='low'`, `stockLevel(6)==='ok'`. `validateAdjustment` trả lỗi khi delta 0, khi `current:3, delta:-4`, khi reason `'  '`, khi delta 1.5; trả null khi `current:3, delta:-3, reason:'Kiểm kê'`. `unwrapList` với mảng, với `{content:[..],totalPages:2,number:1}`, với `{data:{items:[..]}}`.
- [ ] **Step 2:** Chạy `npm test`. Kỳ vọng: FAIL vì chưa có module.
- [ ] **Step 3:** Viết bốn file util theo đúng các chữ ký trên.
- [ ] **Step 4:** Chạy `npm test` (PASS hết) và `npm run lint` (không lỗi).
- [ ] **Step 5:** **Không** sửa `OrderDetailPage.jsx` phía khách vì `/orders` là phần của Long. Ghi chú cho Long ở Task 7.
- [ ] **Step 6: Commit:** `feat: order status, payment and inventory helpers with tests`

### Task 2: Lớp API

**Files:**
- Create: `src/api/payments.js`, `src/api/staff.js`
- Modify: `src/api/orders.js` (`checkout` nhận `paymentMethod: 'COD'|'VNPAY'` và gửi thêm `returnUrl` khi là VNPAY)

**Interfaces — Consumes:** `unwrapList` (Task 1), `apiClient`.
**Produces:**
- `paymentApi.createVnpay(orderId) -> Promise<object>`: `POST /payments { orderId, method: 'VNPAY', returnUrl: `${window.location.origin}/checkout/result` }`, trả `response.data?.data ?? response.data`
- `paymentApi.verifyVnpayReturn(queryString) -> Promise<{ success: boolean, orderId?: number|string } | null>`: `GET /payments/vnpay-return?${queryString}`. Đọc `success ?? (status === 'SUCCESS'|'PAID')`, `orderId`. Lỗi mạng hoặc 404 trả `null` (để UI dùng kết quả từ query); lỗi khác thì throw
- `staffApi.getOrders({ page, size, status, keyword, from, to }) -> Promise<Page<StaffOrder>>`: bỏ các tham số rỗng
- `staffApi.getOrder(id) -> Promise<StaffOrder>`; `staffApi.updateOrderStatus(id, status, note?) -> Promise<StaffOrder>` (`PATCH /staff/orders/{id}/status`)
- `staffApi.getInventory({ page, size, categoryId, keyword, lowStock }) -> Promise<Page<InventoryItem>>`; `staffApi.getCategories() -> Promise<{id,name}[]>` (`GET /categories`); `staffApi.adjustStock(productId, { delta, reason }) -> Promise<InventoryItem>` (`POST /staff/inventory/{productId}/adjust`, body `{ change: delta, reason }` theo sheet API #39; response `{ productId, stock, change, reason }`)
- `StaffOrder = { id, code, customerName, customerEmail, customerPhone, createdAt, total, paymentMethod, paymentStatus, status, items: [{ productId, name, image, price, quantity }], shippingAddress, note }`: chuẩn hóa trong `staff.js` bằng hàm `normalizeStaffOrder(raw)` đọc nhiều tên field (camelCase/snake_case, `orderCode`, `finalAmount`, `user.fullName`...), theo pattern của `normalizeOrder` trong `OrderDetailPage.jsx`
- `InventoryItem = { productId, name, category, image, quantity }`: `normalizeInventoryItem(raw)` đọc `stock ?? stockQuantity ?? quantity`

- [ ] **Step 1:** Viết hai file API và sửa `orders.js` theo chữ ký trên.
- [ ] **Step 2:** Chạy `npm run lint && npm run build`. Kỳ vọng: không lỗi.
- [ ] **Step 3: Commit:** `feat: payment and staff API clients`

### Task 3: Checkout chọn phương thức + VNPay

**Files:** Modify `src/pages/shop/CheckoutPage.jsx`, `src/components/OrderSummary.jsx` / `src/components/MobileCheckoutBar.jsx` (chỉ phần chữ nút, nếu nút nằm ở đó)

**Consumes:** `orderApi.checkout`, `paymentApi.createVnpay`, `resolvePaymentUrl`, `PAYMENT_METHOD_LABELS`.

- [ ] **Step 1:** Thêm state `paymentMethod` (mặc định `'COD'`) và khối "Phương thức thanh toán" gồm hai thẻ radio (dạng giống thẻ chọn địa chỉ đang có). Thẻ VNPay có mô tả "Thẻ ATM, Visa/Master, QR qua cổng VNPay".
- [ ] **Step 2:** Khi chọn VNPAY, chữ nút đổi thành "Thanh toán qua VNPay". Trong `handlePlaceOrder`, nhánh VNPAY làm như sau: `const order = await orderApi.checkout({...paymentMethod:'VNPAY'})` → `const url = await resolvePaymentUrl(order, paymentApi.createVnpay)` → `window.location.assign(url)`. Giữ `placing=true` (nút vẫn khóa) cho tới khi trang chuyển đi. Không gọi `clearCart()` ở nhánh này.
- [ ] **Step 3:** Nếu đơn đã tạo nhưng không lấy được link: hiện lỗi "Đơn #{code} đã được tạo nhưng chưa mở được VNPay." kèm link "Xem đơn hàng" tới `/orders/{id}`, đồng thời gọi `refreshCart()`. Nhánh COD giữ nguyên như cũ.
- [ ] **Step 4:** Chạy `npm run lint && npm run build`. Kiểm tra tay bằng `npm run dev`, mock lỗi trong DevTools hoặc chặn request: COD vẫn đặt được; VNPay với response có `paymentUrl` thì chuyển trang; bấm nhanh hai lần chỉ có một request `POST /orders`.
- [ ] **Step 5: Commit:** `feat: VNPay option in checkout`

### Task 4: Trang kết quả thanh toán

**Files:** Create `src/pages/shop/PaymentResultPage.jsx`; Modify `src/router.jsx` (`/checkout/result` dùng trang mới)

**Consumes:** `readVnpayReturn`, `paymentApi.verifyVnpayReturn`, `useCart().refreshCart`.

- [ ] **Step 1:** Khi mount: `local = readVnpayReturn(searchParams)`. Nếu `local.status==='none'` thì hiện "Không tìm thấy giao dịch" và nút về trang chủ. Nếu có giao dịch thì gọi `verifyVnpayReturn(location.search.slice(1))`. Có kết quả thì dùng `success` của backend; nhận `null` thì dùng `local.status` và thêm dòng "Đang chờ hệ thống xác nhận thanh toán". Luôn gọi `refreshCart()`.
- [ ] **Step 2:** Ba giao diện: Thành công (số tiền `amount`, mã `txnRef`, nút "Xem đơn hàng" tới `/orders/{orderId}` nếu có, không thì tới `/orders`), Thất bại ("Giao dịch không thành công hoặc đã bị hủy", nút "Xem đơn hàng" và "Về giỏ hàng"), Đang tải (skeleton). Bố cục giống khối "Đặt hàng thành công" đang có trong `CheckoutPage.jsx`.
- [ ] **Step 3:** `npm run lint && npm run build`. Kiểm tra tay các URL `/checkout/result`, `/checkout/result?vnp_ResponseCode=00&vnp_Amount=1500000000&vnp_TxnRef=123` và `?vnp_ResponseCode=24`.
- [ ] **Step 4: Commit:** `feat: VNPay payment result page`

### Task 5: Staff — danh sách đơn và chi tiết đơn

**Files:** Create `src/pages/staff/StaffOrdersPage.jsx`, `src/pages/staff/StaffOrderDetailPage.jsx`, `src/components/OrderStatusBadge.jsx`; Modify `src/router.jsx`

**Consumes:** `staffApi.*`, `ORDER_STATUS_LABELS`, `ORDER_STEPS`, `normalizeOrderStatus`, `toApiOrderStatus`, `nextStatus`, `PAYMENT_METHOD_LABELS`, `ConfirmDialog`.
**Produces:** `<OrderStatusBadge status />`: màu theo trạng thái (PENDING amber, ASSEMBLING blue, DELIVERED green, CANCELLED slate).

- [ ] **Step 1: Danh sách.** Bộ lọc lưu trên URL (`?status=&q=&page=`) để giữ được khi bấm Back. Tab "Tất cả" và một tab cho mỗi trạng thái. Ô tìm theo mã đơn/khách, debounce 400ms; khoảng ngày `from`/`to` (input date). Bảng ở `md:` trở lên, dạng thẻ trên mobile. Mỗi dòng dẫn tới `/staff/orders/{id}`. Phân trang Trước/Sau, `size=20`. Có trạng thái loading, rỗng và lỗi (kèm nút Thử lại).
- [ ] **Step 2: Chi tiết.** Gồm đầu trang (mã, badge, ngày), tiến trình theo `ORDER_STEPS`, bảng sản phẩm, khách và địa chỉ snapshot, thanh toán (phương thức và `paymentStatus`), ghi chú của khách. Thanh hành động chỉ có một nút: "Chuyển sang: {nhãn của nextStatus}", hiện khi `nextStatus` khác null. Nút mở `ConfirmDialog` (tone khác danger), gửi `PATCH { status: toApiOrderStatus(next, rawStatus) }`. Đơn đã hủy hiện dòng "Khách đã hủy đơn" kèm lý do nếu có. Có lịch sử trạng thái `statusHistory` nếu backend trả.
- [ ] **Step 3:** Khi PATCH xong thì thay đơn bằng response (response rỗng thì gọi lại `getOrder`). Lỗi thì hiện thông báo và gọi lại `getOrder` để có trạng thái mới nhất.
- [ ] **Step 4:** `npm run lint && npm run build`, rồi chạy dev và đăng nhập bằng tài khoản STAFF để xem cả hai trang (backend chưa có thì kiểm tra trạng thái lỗi hiển thị gọn).
- [ ] **Step 5: Commit:** `feat: staff order list and detail pages`

### Task 6: Staff — tồn kho

**Files:** Create `src/pages/staff/InventoryPage.jsx`, `src/components/AdjustStockDialog.jsx`; Modify `src/router.jsx`

**Consumes:** `staffApi.getInventory`, `staffApi.getCategories`, `staffApi.adjustStock`, `stockLevel`, `validateAdjustment`, `LOW_STOCK_THRESHOLD`.

- [ ] **Step 1:** Bảng gồm ảnh, tên, danh mục, tồn và huy hiệu (`out` → "Hết hàng" đỏ, `low` → "Sắp hết" amber). Bộ lọc danh mục (select từ `getCategories`, gửi `categoryId`), tìm tên (debounce), checkbox "Chỉ hàng sắp hết". Bộ lọc lưu trên URL, có phân trang.
- [ ] **Step 2:** `AdjustStockDialog({ open, item, onClose, onSaved })` dùng `<dialog>` giống `ConfirmDialog`. Có nút nhanh Nhập / Xuất, ô số lượng, ô lý do, dòng xem trước "Tồn mới: X". Lỗi từ `validateAdjustment` hiện ngay dưới form, nút Lưu bị khóa khi còn lỗi. Lưu xong thì cập nhật dòng đó trong bảng bằng response (response rỗng thì cộng `delta` vào tồn hiện tại).
- [ ] **Step 3:** `npm run lint && npm run build`, kiểm tra tay trong dev.
- [ ] **Step 4: Commit:** `feat: staff inventory page with stock adjustment`

### Task 7: Dọn dẹp

**Files:** Modify `README.md` (mục Trạng thái các trang, thêm `npm test`), memory `cart-checkout-open-questions` (thêm các câu hỏi VNPay/staff trong phần "Câu hỏi gửi backend" của spec, cùng ghi chú: trang chi tiết đơn của khách đang hiện 5 bước, lệch với sheet 3 bước, phần đó do Long sửa)

- [ ] **Step 1:** Cập nhật README.
- [ ] **Step 2:** Chạy `npm test && npm run lint && npm run build`. Kỳ vọng: tất cả PASS.
- [ ] **Step 3: Commit:** `docs: update README for VNPay and staff portal`
