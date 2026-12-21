import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AlertCircleIcon, CheckIcon, ShoppingCartIcon } from './Icons'
import { useCart } from '../context/CartContext'
import { formatCurrencyVND } from '../utils/format'

function getSpecsSummary(specs) {
  if (!specs) return null
  if (typeof specs === 'string') return specs
  if (typeof specs === 'object') {
    if (specs.socket && specs.cores) {
      return `${specs.socket} · ${specs.cores} Nhân / ${specs.threads} Luồng · ${specs.tdp}W`
    }
    if (specs.chipset && specs.socket) {
      return `${specs.chipset} · ${specs.socket} · ${specs.ramType || ''} · ${specs.formFactor || ''}`
    }
    if (specs.chipset && specs.vramGb) {
      return `${specs.chipset} · ${specs.vramGb}GB ${specs.vramType || ''} · ${specs.lengthMm ? `${specs.lengthMm}mm` : ''}`
    }
    if (specs.ramType && specs.capacityGb) {
      return `${specs.ramType} · ${specs.capacityGb}GB · ${specs.busSpeed}MHz${specs.rgb ? ' · RGB' : ''}`
    }
    if (specs.wattage) {
      return `${specs.wattage}W · ${specs.efficiency} · ${specs.modularity}`
    }
    if (specs.capacityGb && specs.readSpeed) {
      const cap = specs.capacityGb >= 1000 ? `${specs.capacityGb / 1000}TB` : `${specs.capacityGb}GB`
      return `${cap} · Đọc ${specs.readSpeed}MB/s · ${specs.formFactor || 'M.2'}`
    }
    if (specs.maxGpuLengthMm) {
      return `${specs.formFactor} · GPU max ${specs.maxGpuLengthMm}mm`
    }
    if (specs.coolerType) {
      return `${specs.coolerType} · TDP max ${specs.maxTdpSupport || specs.maxTdp || 250}W`
    }
  }
  return null
}

export function ProductCard({ product }) {
  const {
    id,
    name,
    categoryName,
    categoryCode,
    category,
    specs,
    price,
    stockQuantity,
    status,
    imageUrl,
    image_url,
  } = product

  const displayCategory = categoryName || categoryCode || category || ''
  const displayImage =
    imageUrl ||
    image_url ||
    'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'
  const displaySpecs = getSpecsSummary(specs)
  const inStock =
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

  return (
    <article className="card group flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md">
      {/* Khung ảnh tỷ lệ đồng nhất, dùng object-contain */}
      <Link
        to={`/products/${id}`}
        className="relative block aspect-square w-full overflow-hidden bg-surface-muted p-4"
      >
        <img
          src={displayImage}
          alt={name}
          loading="lazy"
          className="size-full object-contain transition-transform duration-300 group-hover:scale-105"
          onError={(e) => {
            e.currentTarget.src =
              'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'
          }}
        />
      </Link>

      {/* Nội dung card */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        {/* Nhóm 1: Danh mục + Tên sản phẩm + Thông số phụ */}
        <div className="space-y-1.5">
          {displayCategory && (
            <span className="inline-block rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-secondary">
              {displayCategory}
            </span>
          )}
          <h3 className="text-base font-semibold leading-snug text-ink">
            <Link
              to={`/products/${id}`}
              className="line-clamp-2 transition hover:text-brand-600"
              title={name}
            >
              {name}
            </Link>
          </h3>
          {displaySpecs && (
            <p className="line-clamp-1 text-xs text-text-muted" title={displaySpecs}>
              {displaySpecs}
            </p>
          )}
        </div>

        {/* Nhóm 2 (đáy card): Giá + Tồn kho + Nút Thêm vào giỏ */}
        <div className="mt-auto space-y-3 border-t border-border pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-base font-bold tabular-nums text-ink sm:text-lg">
              {formatCurrencyVND(price)}
            </div>
            {inStock ? (
              <span className="badge-success">
                <CheckIcon className="size-3.5" />
                <span>Còn hàng</span>
              </span>
            ) : (
              <span className="badge-error">
                <AlertCircleIcon className="size-3.5" />
                <span>Hết hàng</span>
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!inStock || cartState === 'adding'}
            onClick={handleAddToCart}
            aria-label={
              inStock
                ? `Thêm ${name} vào giỏ`
                : `${name} đã hết hàng`
            }
            className={
              !inStock
                ? 'btn-coming-soon w-full'
                : cartState === 'added'
                  ? 'btn-secondary w-full border-success-border bg-success-bg text-success-text hover:bg-success-bg'
                  : 'btn-primary w-full'
            }
          >
            {!inStock ? (
              <span>Hết hàng</span>
            ) : cartState === 'adding' ? (
              <span>Đang thêm...</span>
            ) : cartState === 'added' ? (
              <>
                <CheckIcon className="size-4" />
                <span>Đã thêm vào giỏ</span>
              </>
            ) : (
              <>
                <ShoppingCartIcon className="size-4" />
                <span>Thêm vào giỏ</span>
              </>
            )}
          </button>

          {cartState === 'error' && cartError && (
            <p role="alert" className="text-xs font-medium text-error-text">
              {cartError}{' '}
              {needsLogin && (
                <Link to="/login" className="underline hover:text-ink">
                  Đăng nhập
                </Link>
              )}
            </p>
          )}
        </div>
      </div>
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="card flex h-full flex-col overflow-hidden animate-pulse">
      <div className="aspect-square w-full bg-surface-muted" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-2">
          <div className="h-5 w-24 rounded bg-surface-muted" />
          <div className="h-5 w-full rounded bg-surface-muted" />
          <div className="h-5 w-3/4 rounded bg-surface-muted" />
          <div className="h-3.5 w-2/3 rounded bg-surface-muted" />
        </div>
        <div className="mt-auto space-y-3 border-t border-border pt-3">
          <div className="flex items-center justify-between">
            <div className="h-6 w-28 rounded bg-surface-muted" />
            <div className="h-5 w-20 rounded-full bg-surface-muted" />
          </div>
          <div className="h-11 w-full rounded-xl bg-surface-muted" />
        </div>
      </div>
    </div>
  )
}
