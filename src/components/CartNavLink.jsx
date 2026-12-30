import { NavLink } from 'react-router'
import { useCart } from '../context/CartContext'
import { ShoppingCartIcon } from './Icons'

// Nút Giỏ hàng trên navbar kèm số lượng; số nảy nhẹ mỗi khi thay đổi
// (key đổi → badge mount lại → chạy lại animation).
export function CartNavLink({ className }) {
  const { itemCount } = useCart()

  return (
    <NavLink to="/cart" className={className}>
      <ShoppingCartIcon className="size-6" />
      <span className="ml-2 max-sm:sr-only">Giỏ hàng</span>
      <span
        key={itemCount}
        className="ml-2 grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1.5 text-sm text-surface motion-safe:animate-bump"
      >
        {itemCount > 99 ? '99+' : itemCount}
        <span className="sr-only"> món</span>
      </span>
    </NavLink>
  )
}
