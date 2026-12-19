import { NavLink, Outlet } from 'react-router'
import { AccountMenu } from '../components/AccountMenu'
import { CartNavLink } from '../components/CartNavLink'
import { Logo } from '../components/Logo'

const NAV_ITEMS = [
  { to: '/products', label: 'Linh kiện' },
  { to: '/combos', label: 'Combo PC' },
  { to: '/ai-builder', label: 'AI Builder' },
]

const CURRENT_YEAR = new Date().getFullYear()

const navClass = ({ isActive }) =>
  `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium transition sm:px-3.5 sm:text-sm ${
    isActive
      ? 'bg-brand-50 text-brand-700 font-semibold'
      : 'text-text-secondary hover:bg-surface-muted hover:text-ink'
  }`

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-bg overflow-x-hidden">
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Logo />
          <nav aria-label="Điều hướng chính" className="hidden min-w-0 flex-1 items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <CartNavLink className={navClass} />
            <AccountMenu />
          </div>
        </div>
        <nav aria-label="Điều hướng di động" className="flex gap-1 overflow-x-auto border-t border-border/70 px-3 py-1.5 sm:px-6 lg:hidden">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} className={navClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>© {CURRENT_YEAR} SmartBuild PC · Xây dựng cấu hình PC thông minh</span>
          <span>Chuẩn tương thích phần cứng · Dữ liệu linh kiện chính hãng</span>
        </div>
      </footer>
    </div>
  )
}
