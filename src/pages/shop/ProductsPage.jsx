import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { FormError } from '../../components/FormError'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon,
  XIcon,
} from '../../components/Icons'
import { ProductCard, ProductCardSkeleton } from '../../components/ProductCard'

const CATEGORIES = [
  { key: 'ALL', label: 'Tất cả linh kiện' },
  { key: 'CPU', label: 'CPU / Vi xử lý' },
  { key: 'MAINBOARD', label: 'Bo mạch chủ' },
  { key: 'RAM', label: 'Bộ nhớ RAM' },
  { key: 'GPU', label: 'Card đồ họa' },
  { key: 'PSU', label: 'Nguồn máy tính' },
  { key: 'STORAGE', label: 'Ổ cứng SSD' },
  { key: 'CASE', label: 'Vỏ máy tính' },
  { key: 'COOLER', label: 'Tản nhiệt' },
]

const SORT_OPTIONS = [
  { value: 'id:asc', label: 'Mặc định (Nổi bật)' },
  { value: 'price:asc', label: 'Giá: Thấp đến cao' },
  { value: 'price:desc', label: 'Giá: Cao đến thấp' },
  { value: 'name:asc', label: 'Tên: A → Z' },
]

const SOCKET_OPTIONS = ['', 'LGA1700', 'AM4', 'AM5']
const ITEMS_PER_PAGE = 12

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCategory = (searchParams.get('category') || 'ALL').toUpperCase()

  const [products, setProducts] = useState([])
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error'
  const [error, setError] = useState('')

  const [selectedCategory, setSelectedCategory] = useState(initialCategory)
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [socketFilter, setSocketFilter] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sortOption, setSortOption] = useState('id:asc')
  const [currentPage, setCurrentPage] = useState(1)
  const [reloadCount, setReloadCount] = useState(0)

  const listTopRef = useRef(null)

  // Debounce từ khóa tìm kiếm 250ms để tránh gọi API liên tục khi gõ
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery)
      setCurrentPage(1)
    }, 250)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Gọi API lọc & phân trang từ Backend
  useEffect(() => {
    let ignore = false

    const [sortBy, sortDir] = sortOption.split(':')
    const params = {
      page: currentPage - 1,
      size: ITEMS_PER_PAGE,
      sortBy,
      sortDir,
    }
    if (selectedCategory && selectedCategory !== 'ALL') {
      params.category = selectedCategory
    }
    if (debouncedQuery.trim()) {
      params.keyword = debouncedQuery.trim()
    }
    if (socketFilter) {
      params.socket = socketFilter
    }
    if (minPrice !== '') {
      params.minPrice = Number(minPrice)
    }
    if (maxPrice !== '') {
      params.maxPrice = Number(maxPrice)
    }

    catalogApi
      .getProducts(params)
      .then((data) => {
        if (ignore) return
        setProducts(data?.products ?? [])
        setTotalItems(data?.totalItems ?? 0)
        setTotalPages(Math.max(1, data?.totalPages ?? 1))
        setError('')
        setStatus('success')
      })
      .catch((err) => {
        if (ignore) return
        setError(err.message || 'Không thể tải danh sách linh kiện.')
        setStatus('error')
      })

    return () => {
      ignore = true
    }
  }, [selectedCategory, debouncedQuery, socketFilter, minPrice, maxPrice, sortOption, currentPage, reloadCount])

  const handleRetry = useCallback(() => {
    setStatus('loading')
    setError('')
    setReloadCount((c) => c + 1)
  }, [])

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return
    setStatus('loading')
    setCurrentPage(newPage)
    if (listTopRef.current) {
      listTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleSelectCategory = (catKey) => {
    setStatus('loading')
    setSelectedCategory(catKey)
    setCurrentPage(1)
    if (catKey === 'ALL') {
      searchParams.delete('category')
    } else {
      searchParams.set('category', catKey)
    }
    setSearchParams(searchParams, { replace: true })
  }

  const handleClearFilters = () => {
    setStatus('loading')
    setSelectedCategory('ALL')
    setSearchQuery('')
    setDebouncedQuery('')
    setSocketFilter('')
    setMinPrice('')
    setMaxPrice('')
    setSortOption('id:asc')
    setCurrentPage(1)
    setSearchParams({}, { replace: true })
  }

  return (
    <div className="space-y-8" ref={listTopRef}>
      {/* HEADER */}
      <div className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Linh Kiện Máy Tính
          </h1>
          <p className="text-sm leading-relaxed text-text-muted">
            Lọc theo danh mục, socket, khoảng giá và sắp xếp trực tiếp từ hệ thống
          </p>
        </div>

        <div className="text-sm font-medium text-text-muted tabular-nums">
          Tìm thấy <span className="font-semibold text-ink">{totalItems}</span> sản phẩm
        </div>
      </div>

      {/* SEARCH & FILTER CONTROLS */}
      <section aria-label="Bộ lọc sản phẩm" className="card space-y-5 p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
          {/* Tìm kiếm */}
          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="productSearch" className="label">
              Tìm kiếm
            </label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
              <input
                id="productSearch"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setStatus('loading')
                  setSearchQuery(e.target.value)
                }}
                placeholder="Tên linh kiện (RTX 4060, i5-13400F...)"
                className="input pl-10 pr-11"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setStatus('loading')
                    setSearchQuery('')
                  }}
                  className="absolute right-0 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-xl text-text-muted hover:text-ink"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>
          </div>

          {/* Socket */}
          <div className="lg:col-span-2">
            <label htmlFor="socketFilter" className="label">
              Socket
            </label>
            <select
              id="socketFilter"
              value={socketFilter}
              onChange={(e) => {
                setStatus('loading')
                setSocketFilter(e.target.value)
                setCurrentPage(1)
              }}
              className="input cursor-pointer"
            >
              <option value="">Tất cả Socket</option>
              {SOCKET_OPTIONS.filter(Boolean).map((s) => (
                <option key={s} value={s}>
                  Socket {s}
                </option>
              ))}
            </select>
          </div>

          {/* Giá từ */}
          <div className="lg:col-span-2">
            <label htmlFor="minPriceFilter" className="label">
              Giá từ (₫)
            </label>
            <input
              id="minPriceFilter"
              type="number"
              min="0"
              step="100000"
              placeholder="VD: 2000000"
              value={minPrice}
              onChange={(e) => {
                setStatus('loading')
                setMinPrice(e.target.value)
                setCurrentPage(1)
              }}
              className="input tabular-nums"
            />
          </div>

          {/* Giá đến */}
          <div className="lg:col-span-2">
            <label htmlFor="maxPriceFilter" className="label">
              Giá đến (₫)
            </label>
            <input
              id="maxPriceFilter"
              type="number"
              min="0"
              step="100000"
              placeholder="VD: 15000000"
              value={maxPrice}
              onChange={(e) => {
                setStatus('loading')
                setMaxPrice(e.target.value)
                setCurrentPage(1)
              }}
              className="input tabular-nums"
            />
          </div>

          {/* Sắp xếp */}
          <div className="sm:col-span-2 lg:col-span-2">
            <label htmlFor="sortSelect" className="label">
              Sắp xếp
            </label>
            <select
              id="sortSelect"
              value={sortOption}
              onChange={(e) => {
                setStatus('loading')
                setSortOption(e.target.value)
                setCurrentPage(1)
              }}
              className="input cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Danh mục */}
        <div className="space-y-2 border-t border-border pt-4">
          <span className="block text-xs font-semibold uppercase tracking-wide text-text-muted">
            Danh mục linh kiện
          </span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat.key
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => handleSelectCategory(cat.key)}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-11 items-center rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'border border-border bg-surface-muted text-text-secondary hover:bg-border/60 hover:text-ink'
                  }`}
                >
                  {cat.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* CONTENT */}
      {status === 'loading' && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      )}

      {status === 'error' && (
        <div className="card p-6 space-y-4">
          <FormError message={error} />
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={handleRetry} className="btn-primary">
              Thử lại
            </button>
            <button type="button" onClick={handleClearFilters} className="btn-secondary">
              Xóa bộ lọc
            </button>
          </div>
        </div>
      )}

      {status === 'success' && products.length > 0 && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {status === 'success' && products.length === 0 && (
        <div className="card flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="mb-3 rounded-full bg-surface-muted p-3 text-text-muted">
            <SearchIcon className="size-6" />
          </div>
          <h2 className="text-base font-bold text-ink">Không tìm thấy linh kiện phù hợp</h2>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-text-muted">
            Thử điều chỉnh từ khóa, khoảng giá hoặc chọn lại danh mục để xem các sản phẩm khác.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="btn-primary mt-5"
          >
            Xóa bộ lọc & Xem tất cả
          </button>
        </div>
      )}

      {/* PAGINATION */}
      {status === 'success' && totalPages > 1 && (
        <nav aria-label="Phân trang sản phẩm" className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            aria-label="Trang trước"
          >
            <ChevronLeftIcon className="size-4" />
          </button>

          {Array.from({ length: totalPages }).map((_, idx) => {
            const pageNum = idx + 1
            const isCurrent = pageNum === currentPage
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => handlePageChange(pageNum)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex size-11 items-center justify-center rounded-xl text-sm font-semibold tabular-nums transition cursor-pointer ${
                  isCurrent
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'border border-border bg-surface text-text-secondary hover:bg-surface-muted'
                }`}
              >
                {pageNum}
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            aria-label="Trang sau"
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </nav>
      )}
    </div>
  )
}
