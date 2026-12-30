import { useCallback, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useCart } from '../context/CartContext'
import { DEMO_MESSAGE, isDemoId } from '../utils/part'

// Thêm một hoặc nhiều linh kiện vào giỏ. Chưa đăng nhập thì chuyển sang trang đăng nhập rồi quay lại đúng trang này.
export function useBuyParts() {
  const { addBatchToCart, addToCart } = useCart()
  const navigate = useNavigate()
  const location = useLocation()
  const [buying, setBuying] = useState(false)
  const [error, setError] = useState('')

  const buy = useCallback(
    async (parts) => {
      if (!parts.length) return false
      if (parts.some((part) => isDemoId(part.id))) {
        setError(DEMO_MESSAGE)
        return false
      }
      setBuying(true)
      setError('')
      try {
        if (parts.length === 1) await addToCart(parts[0])
        else await addBatchToCart(parts.map((part) => ({ productId: part.id, quantity: 1 })))
        return true
      } catch (err) {
        if (err.status === 401) {
          navigate('/login', { state: { from: { pathname: location.pathname } } })
          return false
        }
        setError(err.data?.message ?? err.message ?? 'Không thể thêm vào giỏ hàng.')
        return false
      } finally {
        setBuying(false)
      }
    },
    [addBatchToCart, addToCart, navigate, location.pathname],
  )

  return { buy, buying, error }
}
