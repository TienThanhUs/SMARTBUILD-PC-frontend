import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import { AccountMenu } from '../components/AccountMenu'
import { CartNavLink } from '../components/CartNavLink'
import { SearchIcon, XIcon } from '../components/Icons'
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
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const urlKeyword = location.pathname === '/products' ? (searchParams.get('keyword') ?? searchParams.get('q') ?? '') : ''
  const [headerKeyword, setHeaderKeyword] = useState(urlKeyword)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)

  useEffect(() => {
    setHeaderKeyword(urlKeyword)
  }, [urlKeyword])

  const submitSearch = (event) => {
    event.preventDefault()
    const trimmed = headerKeyword.trim()
    const next = location.pathname === '/products' ? new URLSearchParams(searchParams) : new URLSearchParams()
    next.delete('q')
    if (trimmed) {
      next.set('keyword', trimmed)
    } else {
      next.delete('keyword')
    }
    const qs = next.toString()
    navigate(qs ? `/products?${qs}` : '/products')
    setMobileSearchOpen(false)
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg overflow-x-hidden">
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Logo />
          <nav aria-label="Điều hướng chính" className="hidden min-w-0 items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <form
            role="search"
            onSubmit={submitSearch}
            className="hidden min-w-0 flex-1 max-w-sm md:flex"
          >
            <div className="relative w-full">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                aria-label="Tìm kiếm linh kiện"
                value={headerKeyword}
                onChange={(e) => setHeaderKeyword(e.target.value)}
                placeholder="Tìm CPU, GPU, RAM..."
                className="input min-h-11 py-2 pl-9 pr-9 text-sm"
              />
              {headerKeyword && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => setHeaderKeyword('')}
                  className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-text-muted hover:text-ink"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((open) => !open)}
              aria-expanded={mobileSearchOpen}
              aria-label={mobileSearchOpen ? 'Đóng tìm kiếm' : 'Mở tìm kiếm'}
              className="grid size-11 place-items-center rounded-xl text-text-secondary transition hover:bg-surface-muted hover:text-ink md:hidden"
            >
              {mobileSearchOpen ? <XIcon className="size-5" /> : <SearchIcon className="size-5" />}
            </button>
            <CartNavLink className={navClass} />
            <AccountMenu />
          </div>
        </div>

        {mobileSearchOpen && (
          <form
            role="search"
            onSubmit={submitSearch}
            className="border-t border-border/70 px-3 py-2 sm:px-6 md:hidden"
          >
            <div className="relative flex gap-2">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
                <input
                  type="search"
                  aria-label="Tìm kiếm linh kiện"
                  value={headerKeyword}
                  onChange={(e) => setHeaderKeyword(e.target.value)}
                  placeholder="Tìm CPU, GPU, RAM..."
                  className="input min-h-11 py-2 pl-9 pr-3 text-sm"
                  autoFocus
                />
              </div>
              <button type="submit" className="btn-primary shrink-0 px-4">
                Tìm
              </button>
            </div>
          </form>
        )}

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
