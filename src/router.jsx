import { createBrowserRouter } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { ROLES } from './auth/roles'
import { AuthLayout } from './layouts/AuthLayout'
import { DashboardLayout } from './layouts/DashboardLayout'
import { MainLayout } from './layouts/MainLayout'
import { StatusPage } from './pages/StatusPage'
import { AddressBookPage } from './pages/account/AddressBookPage'
import {
  AdminCategoriesPage,
  AdminCouponsPage,
  AdminDashboardPage,
  AdminProductsPage,
  AdminUsersPage,
} from './pages/admin/AdminPages'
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
import { InventoryPage } from './pages/staff/InventoryPage'
import { StaffOrderDetailPage } from './pages/staff/StaffOrderDetailPage'
import { StaffOrdersPage } from './pages/staff/StaffOrdersPage'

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
      { path: '/ai-builder', element: <AiBuilderPage /> },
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
          { path: '/orders/:id', element: <OrderDetailPage /> },
          { path: '/account/addresses', element: <AddressBookPage /> },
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
              { path: '/admin/dashboard', element: <AdminDashboardPage /> },
              { path: '/admin/categories', element: <AdminCategoriesPage /> },
              { path: '/admin/products', element: <AdminProductsPage /> },
              { path: '/admin/coupons', element: <AdminCouponsPage /> },
              { path: '/admin/users', element: <AdminUsersPage /> },
            ],
          },
        ],
      },
    ],
  },
])
