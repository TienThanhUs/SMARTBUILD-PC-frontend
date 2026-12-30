/* oxlint-disable react/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { EMPTY_CART, cartApi, couponApi, normalizeCart, normalizeCoupon, withCoupon, withItems } from '../api/cart'
import { useAuth } from '../auth/AuthContext'
import { ROLES } from '../auth/roles'

const CartContext = createContext(null)
const COUPON_KEY = 'sbpc.coupon'

const hasItems = (data) => Array.isArray(data?.items ?? data?.cartItems ?? data?.cart_items)

function readStoredCoupon(ownerKey) {
  if (!ownerKey) return null
  try {
    const stored = JSON.parse(sessionStorage.getItem(COUPON_KEY))
    return stored?.owner === ownerKey ? stored.coupon : null
  } catch {
    return null
  }
}

function storeCoupon(ownerKey, coupon) {
  if (ownerKey && coupon) sessionStorage.setItem(COUPON_KEY, JSON.stringify({ owner: ownerKey, coupon }))
  else sessionStorage.removeItem(COUPON_KEY)
}

// Gọi POST /coupons/validate rồi chuẩn hóa; backend báo lỗi bằng 4xx hoặc { valid: false, message }.
async function validateCoupon(code, orderTotal) {
  const data = await couponApi.validate(code, orderTotal)
  if (data?.valid === false || data?.isValid === false) {
    throw new Error(data.message || 'Mã giảm giá không áp dụng được cho đơn này.')
  }
  return normalizeCoupon(data, code)
}

export function CartProvider({ children }) {
  const { user } = useAuth()
  const isCustomer = user?.role === ROLES.CUSTOMER
  const ownerKey = isCustomer ? String(user.id ?? user.userId ?? user.email ?? 'me') : null

  const [serverCart, setServerCart] = useState(EMPTY_CART)
  const [coupon, setCouponState] = useState(() => readStoredCoupon(ownerKey))
  const [couponNotice, setCouponNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // Giỏ đã tải xong ít nhất 1 lần cho tài khoản hiện tại (tránh coi giỏ là rỗng khi vừa F5).
  const [loadedFor, setLoadedFor] = useState(null)
  const ready = !isCustomer || loadedFor === ownerKey

  const setCoupon = useCallback(
    (next) => {
      setCouponState(next)
      storeCoupon(ownerKey, next)
    },
    [ownerKey],
  )

  // Đổi tài khoản thì lấy lại coupon của đúng tài khoản đó.
  const [couponOwner, setCouponOwner] = useState(ownerKey)
  if (couponOwner !== ownerKey) {
    setCouponOwner(ownerKey)
    setCouponState(readStoredCoupon(ownerKey))
    setCouponNotice('')
    // Không để giỏ của tài khoản cũ hiện ra trong lúc chờ tải giỏ của tài khoản mới (hoặc khi đăng xuất).
    setServerCart(EMPTY_CART)
    setError('')
  }

  const refreshCart = useCallback(async () => {
    if (!isCustomer) {
      setServerCart(EMPTY_CART)
      return EMPTY_CART
    }
    setLoading(true)
    setError('')
    try {
      const next = normalizeCart(await cartApi.getCart())
      setServerCart(next)
      return next
    } catch (err) {
      setError(err.message || 'Không tải được giỏ hàng.')
      throw err
    } finally {
      setLoading(false)
      setLoadedFor(ownerKey)
    }
  }, [isCustomer, ownerKey])

  // Tải giỏ lần đầu và mỗi khi đổi tài khoản. Trạng thái "đang tải" lấy từ `ready`,
  // nên effect không cần setLoading(true) đồng bộ.
  useEffect(() => {
    if (!isCustomer) return
    let ignore = false
    cartApi
      .getCart()
      .then(
        (data) => {
          if (ignore) return
          setServerCart(normalizeCart(data))
          setError('')
        },
        (err) => {
          if (!ignore) setError(err.message || 'Không tải được giỏ hàng.')
        },
      )
      .finally(() => {
        if (!ignore) setLoadedFor(ownerKey)
      })
    return () => {
      ignore = true
    }
  }, [isCustomer, ownerKey])

  // Các API giỏ trả "giỏ sau khi thay đổi"; nếu không có items thì tải lại.
  const applyResult = useCallback(
    async (data) => {
      if (!hasItems(data)) return refreshCart()
      const next = normalizeCart(data)
      setServerCart(next)
      return next
    },
    [refreshCart],
  )

  // Tiền hàng đổi thì kiểm tra lại mã (min_order_value, lượt dùng...); không còn hợp lệ thì gỡ.
  const validatedFor = useRef(null)
  const subtotal = serverCart.subtotal
  // Giỏ trống thì gỡ mã ngay khi render (không cần chờ effect).
  if (ready && coupon && subtotal <= 0) {
    setCouponState(null)
    storeCoupon(ownerKey, null)
  }
  const couponCode = subtotal > 0 ? coupon?.code : undefined
  useEffect(() => {
    if (!ready || !couponCode) return
    const key = `${couponCode}:${subtotal}`
    if (validatedFor.current === key) return
    validatedFor.current = key

    let ignore = false
    let done = false
    // Chờ người dùng bấm +/- xong mới kiểm tra lại, tránh gọi API mỗi lần bấm.
    const timer = setTimeout(() => validateCoupon(couponCode, subtotal)
      .then((next) => {
        done = true
        if (!ignore) setCoupon(next)
      })
      .catch((err) => {
        done = true
        // Lỗi mạng (status 0) thì giữ mã, backend sẽ kiểm tra lại khi đặt hàng.
        if (ignore || err.status === 0) return
        setCoupon(null)
        setCouponNotice(`Đã gỡ mã ${couponCode}: ${err.message}`)
      }), 400)
    return () => {
      ignore = true
      clearTimeout(timer)
      // Bị hủy giữa chừng thì cho phép lần chạy sau kiểm tra lại cùng mã/tổng tiền.
      if (!done && validatedFor.current === key) validatedFor.current = null
    }
  }, [ready, couponCode, subtotal, setCoupon])

  const requireCustomer = useCallback(() => {
    if (isCustomer) return
    const err = new Error(
      user ? 'Chỉ tài khoản khách hàng mới dùng được giỏ hàng.' : 'Vui lòng đăng nhập để thêm vào giỏ hàng.',
    )
    err.status = user ? 403 : 401
    throw err
  }, [isCustomer, user])

  const addToCart = useCallback(
    async (product, quantity = 1, itemType = 'PRODUCT') => {
      requireCustomer()
      const productId = typeof product === 'object' ? product?.id : product
      return applyResult(await cartApi.addItem(productId, quantity, itemType))
    },
    [requireCustomer, applyResult],
  )

  const addBatchToCart = useCallback(
    async (items) => {
      requireCustomer()
      return applyResult(await cartApi.addBatch(items))
    },
    [requireCustomer, applyResult],
  )

  // Cập nhật lạc quan: đổi giỏ ở client ngay, rồi mới gọi API.
  // Bấm nhanh nhiều lần thì chỉ nhận response của lần bấm cuối (tránh response cũ ghi đè);
  // lỗi thì tải lại giỏ từ server để quay về trạng thái thật.
  const mutationSeq = useRef(0)
  const optimistic = useCallback(
    async (changeItems, request) => {
      requireCustomer()
      const seq = ++mutationSeq.current
      setServerCart((current) => withItems(current, changeItems(current.items)))
      try {
        const data = await request()
        if (seq !== mutationSeq.current) return null
        return applyResult(data)
      } catch (err) {
        if (seq === mutationSeq.current) refreshCart().catch(() => {})
        throw err
      }
    },
    [requireCustomer, applyResult, refreshCart],
  )

  const removeItem = useCallback(
    (cartItemId) =>
      optimistic(
        (items) => items.filter((item) => item.id !== cartItemId),
        () => cartApi.removeItem(cartItemId),
      ),
    [optimistic],
  )

  const updateQty = useCallback(
    (cartItemId, quantity) => {
      if (quantity < 1) return removeItem(cartItemId)
      return optimistic(
        (items) => items.map((item) => (item.id === cartItemId ? { ...item, quantity } : item)),
        () => cartApi.updateItem(cartItemId, quantity),
      )
    },
    [optimistic, removeItem],
  )

  const applyCoupon = useCallback(
    async (code) => {
      requireCustomer()
      const clean = code.trim().toUpperCase()
      const next = await validateCoupon(clean, serverCart.subtotal)
      validatedFor.current = `${next.code}:${serverCart.subtotal}`
      setCoupon(next)
      setCouponNotice('')
      return next
    },
    [requireCustomer, serverCart.subtotal, setCoupon],
  )

  const removeCoupon = useCallback(() => {
    setCoupon(null)
    setCouponNotice('')
  }, [setCoupon])

  // Backend xóa sạch giỏ khi đặt hàng xong; xóa ngay ở client rồi đồng bộ lại.
  const clearCart = useCallback(() => {
    setServerCart(EMPTY_CART)
    setCoupon(null)
    return refreshCart().catch(() => EMPTY_CART)
  }, [refreshCart, setCoupon])

  const cart = useMemo(() => withCoupon(serverCart, coupon), [serverCart, coupon])

  const value = useMemo(
    () => ({
      cart,
      loading: loading || !ready,
      ready,
      error,
      couponNotice,
      itemCount: cart.totalQuantity,
      addToCart,
      addBatchToCart,
      updateQty,
      removeItem,
      applyCoupon,
      removeCoupon,
      refreshCart,
      clearCart,
    }),
    [cart, loading, ready, error, couponNotice, addToCart, addBatchToCart, updateQty, removeItem, applyCoupon, removeCoupon, refreshCart, clearCart],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}
