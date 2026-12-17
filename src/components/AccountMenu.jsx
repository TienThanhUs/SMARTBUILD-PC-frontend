import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { ROLES } from '../auth/roles'

export function AccountMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return (
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <Link to="/login" className="btn-ghost whitespace-nowrap px-2.5 text-xs sm:px-3.5 sm:text-sm">Đăng nhập</Link>
        <Link to="/register" className="btn-primary whitespace-nowrap px-2.5 text-xs sm:px-4 sm:text-sm">Đăng ký</Link>
      </div>
    )
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <details className="relative">
      <summary className="btn-ghost cursor-pointer list-none gap-2">
        <span className="grid size-7 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
          {user.fullName?.[0]?.toUpperCase() ?? '?'}
        </span>
        <span className="hidden max-w-32 truncate sm:inline">{user.fullName}</span>
      </summary>
      <div className="card absolute right-0 z-30 mt-2 w-56 p-1.5 text-sm shadow-md">
        <Link to="/profile" className="flex min-h-11 items-center rounded-lg px-3 py-2 text-text-secondary hover:bg-surface-muted hover:text-ink">
          Hồ sơ cá nhân
        </Link>
        {user.role === ROLES.CUSTOMER && (
          <>
            <Link to="/orders" className="flex min-h-11 items-center rounded-lg px-3 py-2 text-text-secondary hover:bg-surface-muted hover:text-ink">
              Đơn hàng của tôi
            </Link>
            <Link to="/account/addresses" className="flex min-h-11 items-center rounded-lg px-3 py-2 text-text-secondary hover:bg-surface-muted hover:text-ink">
              Sổ địa chỉ
            </Link>
          </>
        )}
        {user.role === ROLES.STAFF && (
          <Link to="/staff/orders" className="flex min-h-11 items-center rounded-lg px-3 py-2 text-text-secondary hover:bg-surface-muted hover:text-ink">
            Trang nhân viên
          </Link>
        )}
        {user.role === ROLES.ADMIN && (
          <Link to="/admin/dashboard" className="flex min-h-11 items-center rounded-lg px-3 py-2 text-text-secondary hover:bg-surface-muted hover:text-ink">
            Trang quản trị
          </Link>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left font-medium text-error-text hover:bg-error-bg"
        >
          Đăng xuất
        </button>
      </div>
    </details>
  )
}
