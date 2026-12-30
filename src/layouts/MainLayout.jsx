import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ROLES } from '../auth/roles'
import { AccountMenu } from '../components/AccountMenu'
import { CartNavLink } from '../components/CartNavLink'
import { SearchIcon } from '../components/Icons'
import { Logo } from '../components/Logo'
import { useStudio } from '../context/StudioContext'
import { ToastProvider } from '../context/ToastContext'
import { DEMO_MESSAGE } from '../utils/part'

// "Ráp máy" gồm hai trang: máy ráp sẵn (/ai-builder) và tự ráp từng món (/build).
const NAV_ITEMS = [
  { to: '/products', label: 'Linh kiện' },
  { to: '/ai-builder', label: 'Ráp máy', also: '/build' },
  { to: '/orders', label: 'Đơn hàng', customerOnly: true },
]

const topLink = (active) => `top-link ${active ? 'is-active' : ''}`

function SearchForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const onProducts = location.pathname === '/products'
  const urlKeyword = onProducts ? (searchParams.get('keyword') ?? searchParams.get('q') ?? '') : ''
  const [keyword, setKeyword] = useState(urlKeyword)

  // Từ khóa trên URL đổi (sang trang khác, bấm xóa ở trang linh kiện) thì cập nhật ô tìm kiếm.
  const [prevUrlKeyword, setPrevUrlKeyword] = useState(urlKeyword)
  if (prevUrlKeyword !== urlKeyword) {
    setPrevUrlKeyword(urlKeyword)
    setKeyword(urlKeyword)
  }

  const submit = (event) => {
    event.preventDefault()
    const next = onProducts ? new URLSearchParams(searchParams) : new URLSearchParams()
    next.delete('q')
    if (keyword.trim()) next.set('keyword', keyword.trim())
    else next.delete('keyword')
    const query = next.toString()
    navigate(query ? `/products?${query}` : '/products')
  }

  return (
    <form role="search" onSubmit={submit} className="top-find">
      <input
        type="search"
        aria-label="Tìm kiếm linh kiện"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder="Tìm RTX 4060, i5-12400F, DDR5"
        autoComplete="off"
      />
      <button type="submit" aria-label="Tìm">
        <SearchIcon className="size-5" />
      </button>
    </form>
  )
}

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
                className={({ isActive }) => topLink(isActive || location.pathname === item.also)}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <SearchForm />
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
              Hình và mô hình 3D minh họa theo loại linh kiện, không phải ảnh chụp từng sản phẩm. Số quạt trong hình
              có thể nhiều hơn số quạt bán kèm case.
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
