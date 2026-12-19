import { NavLink } from 'react-router'
import { useCart } from '../context/CartContext'
import { ShoppingCartIcon } from './Icons'

// Nút Giỏ hàng trên navbar kèm số lượng; số nảy nhẹ mỗi khi thay đổi
// (key đổi → badge mount lại → chạy lại animation).
export function CartNavLink({ className }) {
  const { itemCount } = useCart()
  const label = itemCount > 99 ? '99+' : String(itemCount)

  return (
    <NavLink
      to="/cart"
      className={className}
      aria-label={itemCount > 0 ? `Giỏ hàng, ${itemCount} sản phẩm` : 'Giỏ hàng'}
    >
      <span className="relative inline-flex">
        <ShoppingCartIcon className="size-5" />
        {itemCount > 0 && (
          <span
            key={itemCount}
            aria-hidden="true"
            className="absolute -right-2 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface motion-safe:animate-bump"
          >
            {label}
          </span>
        )}
      </span>
      <span className="ml-2.5 hidden sm:inline">Giỏ hàng</span>
    </NavLink>
  )
}
