import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ROLES } from '../auth/roles'
import { AccountMenu } from '../components/AccountMenu'
import { CartNavLink } from '../components/CartNavLink'
import { Logo } from '../components/Logo'
import { SearchBox } from '../components/SearchBox'
import { useStudio } from '../context/StudioContext'
import { ToastProvider } from '../context/ToastContext'
import { DEMO_MESSAGE } from '../utils/part'

// "Ráp máy" gồm ba trang: máy ráp sẵn (/ai-builder), tự ráp từng món (/build) và xem FPS (/fps).
const NAV_ITEMS = [
  { to: '/products', label: 'Linh kiện' },
  { to: '/ai-builder', label: 'Ráp máy', also: ['/build', '/fps'] },
  { to: '/orders', label: 'Đơn hàng', customerOnly: true },
]

const topLink = (active) => `top-link ${active ? 'is-active' : ''}`

export function MainLayout() {
  const location = useLocation()
  const { dark, update, catalog } = useStudio()
  const { user } = useAuth()
  // Đơn hàng chỉ dành cho khách; nhân viên và quản trị xem đơn ở trang riêng của họ.
  const showOrders = !user || user.role === ROLES.CUSTOMER

  return (
    <div className="sb">
      <ToastProvider>
        <a href="#main" className="skip-link">Tới nội dung</a>
        <header className="top">
          <Logo />
          <nav aria-label="Điều hướng chính">
            {NAV_ITEMS.filter((item) => showOrders || !item.customerOnly).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => topLink(isActive || item.also?.includes(location.pathname))}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <SearchBox />
          <div className="top-tools flex shrink-0 items-center gap-3 sm:gap-4">
            <AccountMenu />
            <CartNavLink className={({ isActive }) => topLink(isActive)} />
          </div>
        </header>

        {catalog.source === 'demo' && <p role="status" className="demo-note">{DEMO_MESSAGE}</p>}

        <main id="main" tabIndex={-1} className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </main>

        <footer className="foot">
          <div className="wrap">
            <p className="foot-name">SmartBuild PC</p>
            <nav aria-label="Cuối trang">
              <Link to="/products">Linh kiện</Link>
              <Link to="/ai-builder">Ráp máy</Link>
              <Link to="/cart">Giỏ hàng</Link>
              {showOrders && <Link to="/orders">Đơn hàng</Link>}
              <Link to="/profile">Tài khoản</Link>
              <button type="button" onClick={() => update({ dark: !dark })}>
                {dark ? 'Bật đèn phòng' : 'Tắt đèn phòng'}
              </button>
            </nav>
            <p>
              Hình 3D chỉ để minh họa, có thể khác sản phẩm thật.
            </p>
          </div>
        </footer>
      </ToastProvider>
    </div>
  )
}

// Khung cho các trang nội dung thường (giỏ hàng, tài khoản...): có lề hai bên và khoảng trống trên dưới.
export function PageLayout() {
  return (
    <div className="wrap page">
      <Outlet />
    </div>
  )
}
