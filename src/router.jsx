import { createBrowserRouter } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { ROLES } from './auth/roles'
import { PlaceholderPage } from './components/PlaceholderPage'
import { AuthLayout } from './layouts/AuthLayout'
import { DashboardLayout } from './layouts/DashboardLayout'
import { MainLayout } from './layouts/MainLayout'
import { StatusPage } from './pages/StatusPage'
import { AddressBookPage } from './pages/account/AddressBookPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { LoginPage } from './pages/auth/LoginPage'
import { ProfilePage } from './pages/auth/ProfilePage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage'
import { AiBuilderPage } from './pages/shop/AiBuilderPage'
import { CartPage } from './pages/shop/CartPage'
import { CheckoutPage } from './pages/shop/CheckoutPage'
import { HomePage } from './pages/shop/HomePage'
import { OrderDetailPage } from './pages/shop/OrderDetailPage'
import { OrderHistoryPage } from './pages/shop/OrderHistoryPage'
import { PaymentResultPage } from './pages/shop/PaymentResultPage'
import { ProductDetailPage } from './pages/shop/ProductDetailPage'
import { ProductsPage } from './pages/shop/ProductsPage'
import { StaffOrderDetailPage } from './pages/staff/StaffOrderDetailPage'
import { InventoryPage } from './pages/staff/InventoryPage'
import { StaffOrdersPage } from './pages/staff/StaffOrdersPage'

// Routes follow the "URL liên quan" column of SmartBuildPC_API_List.
// Swap each `todo(...)` for the real page component as it gets built.
const todo = (title, apis) => <PlaceholderPage title={title} apis={apis} />

const { CUSTOMER, STAFF, ADMIN } = ROLES

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  {
    element: <MainLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/products', element: <ProductsPage /> },
      {
        path: '/products/:id',
        element: <ProductDetailPage />,
      },
      {
        path: '/ai-builder',
        element: <AiBuilderPage />,
      },
      {
        path: '/checkout/result',
        element: <PaymentResultPage />,
      },
      { path: '/combos', element: todo('Combo PC', ['GET /combos', 'POST /cart/items']) },
      { path: '/combos/:id', element: todo('Chi tiết combo', ['GET /combos/{id}']) },

      {
        element: <RequireAuth />,
        children: [
          {
            path: '/profile',
            element: <ProfilePage />,
          },
        ],
      },
      {
        element: <RequireAuth roles={[CUSTOMER]} />,
        children: [
          {
            path: '/cart',
            element: <CartPage />,
          },
          { path: '/checkout', element: <CheckoutPage /> },
          { path: '/orders', element: <OrderHistoryPage /> },
          {
            path: '/orders/:id',
            element: <OrderDetailPage />,
          },
          {
            path: '/account/addresses',
            element: <AddressBookPage />,
          },
        ],
      },

      { path: '/403', element: <StatusPage code="403" title="Không có quyền truy cập" text="Tài khoản của bạn không được phép xem trang này." /> },
      { path: '*', element: <StatusPage code="404" title="Không tìm thấy trang" text="Trang bạn tìm không tồn tại hoặc đã bị di chuyển." /> },
    ],
  },
  {
    element: <RequireAuth roles={[STAFF, ADMIN]} />,
    children: [
      {
        element: <DashboardLayout />,
        children: [
          { path: '/staff/orders', element: <StaffOrdersPage /> },
          { path: '/staff/orders/:id', element: <StaffOrderDetailPage /> },
          { path: '/staff/inventory', element: <InventoryPage /> },

          {
            element: <RequireAuth roles={[ADMIN]} />,
            children: [
              { path: '/admin/dashboard', element: todo('Dashboard doanh thu', ['GET /admin/dashboard/revenue']) },
              {
                path: '/admin/categories',
                element: todo('Danh mục', ['GET /categories', 'POST /admin/categories', 'PUT /admin/categories/{id}', 'DELETE /admin/categories/{id}']),
              },
              {
                path: '/admin/products',
                element: todo('Sản phẩm', [
                  'GET /admin/products',
                  'POST /admin/products',
                  'PUT /admin/products/{id}',
                  'DELETE /admin/products/{id}',
                  'POST /media/upload',
                ]),
              },
              { path: '/admin/combos', element: todo('Combo', ['GET /admin/combos', 'POST /admin/combos', 'DELETE /admin/combos/{id}']) },
              { path: '/admin/combos/:id', element: todo('Chi tiết combo', ['GET /admin/combos/{id}', 'PUT /admin/combos/{id}']) },
              { path: '/admin/datasets', element: todo('Import dataset linh kiện', ['POST /admin/datasets/import']) },
              {
                path: '/admin/compatibility-rules',
                element: todo('Quy tắc tương thích', ['GET /admin/compatibility-rules', 'PUT /admin/compatibility-rules/{id}']),
              },
              {
                path: '/admin/coupons',
                element: todo('Mã giảm giá', ['GET /admin/coupons', 'POST /admin/coupons', 'PATCH /admin/coupons/{id}/status']),
              },
              {
                path: '/admin/users',
                element: todo('Tài khoản', [
                  'GET /admin/users',
                  'POST /admin/users',
                  'PATCH /admin/users/{id}/role',
                  'PATCH /admin/users/{id}/status',
                ]),
              },
              { path: '/admin/audit-logs', element: todo('Nhật ký thao tác', ['GET /admin/audit-logs']) },
            ],
          },
        ],
      },
    ],
  },
])
