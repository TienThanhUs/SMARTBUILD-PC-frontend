# SmartBuild PC – Frontend

Giao diện web cho SmartBuild PC: cửa hàng linh kiện, AI PC Builder, giỏ hàng, đơn hàng và khu vực nhân viên / quản trị. Backend là Spring Boot với JWT + Spring Security.

## Công nghệ

- React 19 + Vite 8
- TailwindCSS 4 (plugin `@tailwindcss/vite`, cấu hình theme trong `src/index.css`)
- React Router 8
- Axios
- oxlint

## Chạy dự án

Yêu cầu Node.js 20.19+ (khuyên dùng 22).

```bash
npm install
cp .env.example .env   # chỉnh nếu backend không chạy ở localhost:8080
npm run dev            # http://localhost:5173
```

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy dev server |
| `npm run build` | Build production vào `dist/` |
| `npm run preview` | Xem thử bản build |
| `npm run lint` | Kiểm tra code |
| `npm test` | Chạy unit test (`node --test`, file trong `tests/`) |

### Kết nối backend

- Mọi API đi qua tiền tố `/api/v1` (theo file *SmartBuildPC_API_List*).
- Khi dev, Vite proxy chuyển `/api` sang `VITE_BACKEND_URL` (mặc định `http://localhost:8080`), nên không cần cấu hình CORS ở Spring Boot.
- Khi build production, đặt `VITE_API_BASE_URL` thành URL đầy đủ của backend, ví dụ `https://api.example.com/api/v1`, và bật CORS cho domain frontend.
- Server host bản build cần trả `index.html` cho mọi đường dẫn (SPA fallback).

## Cấu trúc thư mục

```
src/
  api/          axios client, lưu token, các module gọi API theo nhóm
  auth/         AuthProvider, useAuth, RequireAuth (chặn theo role), roles
  components/   component dùng chung
  layouts/      MainLayout (khách hàng), AuthLayout, DashboardLayout (staff/admin)
  pages/        các trang
  router.jsx    toàn bộ route
```

## Xác thực (JWT)

- `POST /auth/login` trả `accessToken`, `refreshToken`, `user`; được lưu trong `localStorage`.
- Mọi request tự gắn `Authorization: Bearer <accessToken>`.
- Gặp 401, client tự gọi `POST /auth/refresh` một lần (các request song song dùng chung một lần refresh) rồi gửi lại request cũ. Refresh thất bại thì xóa phiên và đưa người dùng về `/login`.
- Sau đăng nhập chuyển trang theo role: CUSTOMER → `/`, STAFF → `/staff/orders`, ADMIN → `/admin/dashboard`.
- `RequireAuth roles={[...]}` chặn route theo role; sai role sẽ về `/403`.

## Giao diện trang khách hàng và thùng máy 3D

- Màu, font (Roboto) nằm trong `src/index.css`; bố cục trang khách nằm trong `src/styles/shop.css`, bọc trong `.sb` nên không ảnh hưởng trang nhân viên và quản trị. "Tắt đèn phòng" đặt `data-theme="dark"` trên `<html>`.
- `src/utils/pcBuild.js`: quy tắc tương thích và chọn cấu hình theo ngân sách (có test trong `tests/pcBuild.test.js`).
- `src/components/PcStage.jsx` hiện thùng máy, `src/three/PcScene.js` dựng cảnh three.js (tải sau, chỉ khi cần). Mô hình ở `public/models`, ảnh ở `public/pc`. Trình duyệt không có WebGL thì hiện ảnh tĩnh.
- `src/context/StudioContext.jsx`: linh kiện, máy đang ráp, màu thùng, đèn phòng. Backend không chạy thì trang dùng dữ liệu mẫu, có thông báo và không cho mua.

## Trạng thái các trang

Đã làm: đăng nhập, đăng ký, quên mật khẩu, đặt lại mật khẩu, trang chủ, sản phẩm, máy ráp sẵn và AI Builder (`/ai-builder`), tự ráp từng món (`/build`), giỏ hàng, sổ địa chỉ, thanh toán COD/VNPay (`/checkout`, `/checkout/result`), Staff Portal (`/staff/orders`, `/staff/orders/:id`, `/staff/inventory`).

Thanh toán VNPay nhận cả hai kiểu backend: `POST /orders` trả sẵn `paymentUrl`, hoặc FE gọi thêm `POST /payments/vnpay/create` để lấy link. Kết quả được xác minh qua `GET /payments/vnpay-callback`. Trạng thái đơn theo sheet API: Chờ xác nhận → Đang lắp ráp → Đã giao (FE đọc được cả mã tiếng Việt `CHO_XAC_NHAN`… lẫn tiếng Anh, xem `src/utils/orderStatus.js`).

Các route còn lại đã có sẵn (theo cột *URL liên quan* của file API) nhưng đang hiển thị trang tạm, liệt kê API mà màn hình đó sẽ gọi. Khi làm màn hình mới, tạo component trong `src/pages/...` rồi thay `todo(...)` tương ứng trong `src/router.jsx`.
