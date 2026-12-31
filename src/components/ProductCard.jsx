import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useCart } from '../context/CartContext'
import { useStudio } from '../context/StudioContext'
import { isDemoId, shortNameOf, toPart } from '../utils/part'
import { conflictsOf, formatDong, specLine } from '../utils/pcBuild'
import { PartPicture } from './PartPicture'

// Sản phẩm không thuộc 8 loại linh kiện (nếu có) vẫn hiện được, chỉ không có phần kiểm tra với máy đang ráp.
const toCardPart = (product) =>
  toPart(product) ?? { slot: null, name: product.name, shortName: shortNameOf(product.name), imageUrl: product.imageUrl, specs: {} }

function FitNote({ part }) {
  const { build } = useStudio()
  if (!part.slot) return null
  if (build[part.slot]?.id === part.id) return <p className="fit good">Đang có trong máy của bạn</p>
  const [problem] = conflictsOf(part, build)
  return problem ? <p className="fit bad">{problem.detail}</p> : null
}

export function ProductCard({ product, compared = false, onCompare }) {
  const { id, price, stockQuantity, status } = product
  const part = toCardPart(product)
  const inStock =
    !isDemoId(id) &&
    status !== 'OUT_OF_STOCK' &&
    status !== 'DISCONTINUED' &&
    (stockQuantity === undefined || Number(stockQuantity) > 0)

  const { addToCart } = useCart()
  const [cartState, setCartState] = useState('idle') // 'idle' | 'adding' | 'added' | 'error'
  const [cartError, setCartError] = useState('')
  const [needsLogin, setNeedsLogin] = useState(false)
  const resetTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    }
  }, [])

  const handleAddToCart = async (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!inStock || cartState === 'adding') return

    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current)
      resetTimerRef.current = null
    }

    setCartState('adding')
    setCartError('')
    setNeedsLogin(false)

    try {
      await addToCart(product)
      setCartState('added')
      resetTimerRef.current = setTimeout(() => {
        setCartState('idle')
      }, 2000)
    } catch (err) {
      setCartState('error')
      setNeedsLogin(err?.status === 401)
      setCartError(
        err?.data?.message ??
          err?.message ??
          'Không thể thêm sản phẩm vào giỏ hàng.',
      )
    }
  }

  const label = !inStock
    ? isDemoId(id) ? 'Món mẫu' : 'Hết hàng'
    : { idle: 'Thêm vào giỏ', error: 'Thêm vào giỏ', adding: 'Đang thêm...', added: 'Đã thêm' }[cartState]

  return (
    <article className={`good-card ${compared ? 'is-compared' : ''}`}>
      <Link to={`/products/${id}`} tabIndex={-1} aria-hidden="true">
        <PartPicture part={part} />
      </Link>
      <h3>
        <Link to={`/products/${id}`} title={part.name}>{part.shortName}</Link>
      </h3>
      <p className="muted">{specLine(part)}</p>
      <FitNote part={part} />
      {onCompare && (
        <label className="compare-tick">
          <input type="checkbox" checked={compared} onChange={() => onCompare(part)} />
          So sánh<span className="sr-only"> {part.shortName}</span>
        </label>
      )}

      <div className="buy">
        <span className="price">{formatDong(price)}</span>
        <button
          type="button"
          className="btn btn-small"
          disabled={!inStock || cartState === 'adding'}
          onClick={handleAddToCart}
          aria-label={inStock ? `${label}: ${part.shortName}` : `${label}: ${part.shortName}`}
        >
          {label}
        </button>
      </div>
      {cartState === 'error' && cartError && (
        <p role="alert" className="bad mt-2 text-sm">
          {cartError}{' '}
          {needsLogin && <Link to="/login" className="underline">Đăng nhập</Link>}
        </p>
      )}
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="good-card animate-pulse" aria-hidden="true">
      <div className="aspect-[1.18] rounded-control bg-surface-muted" />
      <div className="mt-3 h-5 w-4/5 rounded bg-surface-muted" />
      <div className="mt-2 h-4 w-3/5 rounded bg-surface-muted" />
      <div className="mt-4 h-11 rounded bg-surface-muted" />
    </div>
  )
}
