import { createBrowserRouter } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { ROLES } from './auth/roles'
import { AuthLayout } from './layouts/AuthLayout'
import { DashboardLayout } from './layouts/DashboardLayout'
import { MainLayout, PageLayout } from './layouts/MainLayout'
import { StatusPage } from './pages/StatusPage'
import { AddressBookPage } from './pages/account/AddressBookPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { LoginPage } from './pages/auth/LoginPage'
import { ProfilePage } from './pages/auth/ProfilePage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage'
import { AiBuilderPage } from './pages/shop/AiBuilderPage'
import { ComparePage } from './pages/shop/ComparePage'
import { CustomBuildPage } from './pages/shop/CustomBuildPage'
import { CartPage } from './pages/shop/CartPage'
import { CheckoutPage } from './pages/shop/CheckoutPage'
import { FpsPage } from './pages/shop/FpsPage'
import { HomePage } from './pages/shop/HomePage'
import { OrderDetailPage } from './pages/shop/OrderDetailPage'
import { OrderHistoryPage } from './pages/shop/OrderHistoryPage'
import { PaymentResultPage } from './pages/shop/PaymentResultPage'
import { ProductDetailPage } from './pages/shop/ProductDetailPage'
import { ProductsPage } from './pages/shop/ProductsPage'

// Trang Staff/Admin chỉ nhân viên dùng: tách thành chunk riêng, khách hàng không phải tải.
const lazyPage = (load, name) => () => load().then((module) => ({ Component: module[name] }))
const adminPages = () => import('./pages/admin/AdminPages')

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
      { path: '/products/:id', element: <ProductDetailPage /> },
      { path: '/compare', element: <ComparePage /> },
      { path: '/ai-builder', element: <AiBuilderPage /> },
      { path: '/fps', element: <FpsPage /> },
      { path: '/build', element: <CustomBuildPage /> },
      {
        element: <RequireAuth roles={[CUSTOMER]} />,
        children: [{ path: '/orders/:id', element: <OrderDetailPage /> }],
      },

      // Trang nội dung thường, có lề hai bên.
      {
        element: <PageLayout />,
        children: [
          { path: '/checkout/result', element: <PaymentResultPage /> },
          {
            element: <RequireAuth />,
            children: [{ path: '/profile', element: <ProfilePage /> }],
          },
          {
            element: <RequireAuth roles={[CUSTOMER]} />,
            children: [
              { path: '/cart', element: <CartPage /> },
              { path: '/checkout', element: <CheckoutPage /> },
              { path: '/orders', element: <OrderHistoryPage /> },
              { path: '/account/addresses', element: <AddressBookPage /> },
            ],
          },
        ],
      },

      {
        path: '/403',
        element: (
          <StatusPage
            code="403"
            title="Không có quyền truy cập"
            text="Tài khoản của bạn không được phép xem trang này."
          />
        ),
      },
      {
        path: '*',
        element: (
          <StatusPage
            code="404"
            title="Không tìm thấy trang"
            text="Trang bạn tìm không tồn tại hoặc đã bị di chuyển."
          />
        ),
      },
    ],
  },
  {
    element: <RequireAuth roles={[STAFF, ADMIN]} />,
    hydrateFallbackElement: <p className="p-6 text-sm text-text-muted">Đang tải...</p>,
    children: [
      {
        element: <DashboardLayout />,
        children: [
          { path: '/staff/orders', lazy: lazyPage(() => import('./pages/staff/StaffOrdersPage'), 'StaffOrdersPage') },
          { path: '/staff/orders/:id', lazy: lazyPage(() => import('./pages/staff/StaffOrderDetailPage'), 'StaffOrderDetailPage') },
          { path: '/staff/inventory', lazy: lazyPage(() => import('./pages/staff/InventoryPage'), 'InventoryPage') },

          {
            element: <RequireAuth roles={[ADMIN]} />,
            children: [
              { path: '/admin/dashboard', lazy: lazyPage(adminPages, 'AdminDashboardPage') },
              { path: '/admin/categories', lazy: lazyPage(adminPages, 'AdminCategoriesPage') },
              { path: '/admin/products', lazy: lazyPage(adminPages, 'AdminProductsPage') },
              { path: '/admin/coupons', lazy: lazyPage(adminPages, 'AdminCouponsPage') },
              { path: '/admin/users', lazy: lazyPage(adminPages, 'AdminUsersPage') },
            ],
          },
        ],
      },
    ],
  },
])
