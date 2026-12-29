
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { unwrapPage } from '../../types/store'
import { useCart } from '../../context/CartContext'
import { Breadcrumb } from '../../components/Breadcrumb'
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon, XIcon } from '../../components/Icons'
import { ProductCard, ProductCardSkeleton } from '../../components/ProductCard'

const CATEGORIES = [
  { key: 'ALL', label: 'Tất cả linh kiện' },
  { key: 'CPU', label: 'CPU / Vi xử lý' },
  { key: 'MAINBOARD', label: 'Bo mạch chủ' },
  { key: 'RAM', label: 'Bộ nhớ RAM' },
  { key: 'GPU', label: 'Card đồ họa' },
  { key: 'PSU', label: 'Nguồn máy tính' },
  { key: 'STORAGE', label: 'Ổ cứng' },
  { key: 'CASE', label: 'Vỏ máy tính' },
  { key: 'COOLER', label: 'Tản nhiệt' },
]

const SORT_OPTIONS = [
  { value: 'featured', label: 'Mặc định (Nổi bật)' },
  { value: 'price-asc', label: 'Giá: Thấp đến cao' },
  { value: 'price-desc', label: 'Giá: Cao đến thấp' },
  { value: 'name-asc', label: 'Tên: A → Z' },
]

const ITEMS_PER_PAGE = 12

const SPEC_FILTERS_BY_CATEGORY = {
  CPU: ['socket'],
  MAINBOARD: ['socket', 'formFactor', 'ramType'],
  RAM: ['ramType'],
}

const SPEC_FILTER_CONFIG = {
  socket: {
    label: 'Socket',
    options: ['LGA1700', 'AM4', 'AM5'],
  },
  formFactor: {
    label: 'Form factor',
    options: ['Micro-ATX', 'ATX'],
  },
  ramType: {
    label: 'Loại RAM',
    options: ['DDR4', 'DDR5'],
  },
}

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [rawProducts, setRawProducts] = useState([])
  const [categories, setCategories] = useState(CATEGORIES)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  const urlKeyword = searchParams.get('keyword') ?? searchParams.get('q') ?? ''
  const urlCategory = searchParams.get('category') || 'ALL'
  const [selectedCategory, setSelectedCategory] = useState(urlCategory)
  const [searchQuery, setSearchQuery] = useState(urlKeyword)
  const [debouncedQuery, setDebouncedQuery] = useState(urlKeyword)
  const [sortBy, setSortBy] = useState('featured')

  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)

  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '')
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '')
  const [socket, setSocket] = useState(searchParams.get('socket') || '')
  const [formFactor, setFormFactor] = useState(searchParams.get('formFactor') || '')
  const [ramType, setRamType] = useState(searchParams.get('ramType') || '')
  const [color, setColor] = useState('')
  const [toastMessage, setToastMessage] = useState('')

  const listTopRef = useRef(null)
  const { addToCart } = useCart()

  useEffect(() => {
    let active = true

    catalogApi.getCategories()
      .then((data) => {
        if (!active) return

        const list = Array.isArray(data)
          ? data
          : data?.items ?? data?.content ?? data?.categories ?? []

        if (list.length > 0) {
          setCategories([
            { key: 'ALL', label: 'Tất cả linh kiện' },
            ...list.map((category) => ({
              key: category.code ?? category.categoryCode,
              label:
                category.name ??
                category.displayName ??
                category.code ??
                category.categoryCode,
              count: Number(category.productCount ?? category.count ?? 0),
            })),
          ])
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setSelectedCategory(urlCategory)
    if (urlCategory === 'ALL') {
      setSocket('')
      setFormFactor('')
      setRamType('')
    }
    setCurrentPage(1)
  }, [urlCategory])

  useEffect(() => {
    setSearchQuery(urlKeyword)
    setDebouncedQuery(urlKeyword)
    setCurrentPage(1)
  }, [urlKeyword])

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchQuery.trim()
      setDebouncedQuery(searchQuery)
      setCurrentPage(1)
      if (trimmed !== urlKeyword.trim()) {
        const next = new URLSearchParams(searchParams)
        next.delete('q')
        if (trimmed) {
          next.set('keyword', trimmed)
        } else {
          next.delete('keyword')
        }
        setSearchParams(next, { replace: true })
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery, urlKeyword, searchParams, setSearchParams])

  useEffect(() => {
    let active = true

    setLoading(true)
    setErrorMessage('')

    const params = {
      page: currentPage - 1,
      size: ITEMS_PER_PAGE,
    }

    if (selectedCategory !== 'ALL') {
      params.category = selectedCategory
    }

    if (debouncedQuery.trim()) {
      params.keyword = debouncedQuery.trim()
    }

    if (minPrice !== '') {
      params.minPrice = Number(minPrice)
    }

    if (maxPrice !== '') {
      params.maxPrice = Number(maxPrice)
    }

    if (color.trim()) {
      params.color = color.trim()
    }

    if (socket) {
      params.socket = socket
    }

    if (formFactor) {
      params.formFactor = formFactor
    }

    if (ramType) {
      params.ramType = ramType
    }

    catalogApi.getProducts(params)
      .then((data) => {
        if (!active) return

        const page = unwrapPage(data)

        setRawProducts(page.items)
        setTotalPages(Math.max(1, page.totalPages || 1))
        setTotalElements(page.totalElements || page.items.length)
      })
      .catch((error) => {
        if (!active) return

        setRawProducts([])
        setTotalPages(1)
        setTotalElements(0)
        setErrorMessage(error.message || 'Không thể tải danh sách sản phẩm.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [
    selectedCategory,
    debouncedQuery,
    minPrice,
    maxPrice,
    socket,
    formFactor,
    ramType,
    color,
    currentPage,
  ])

  const paginatedProducts = useMemo(() => {
    const items = [...rawProducts]

    if (sortBy === 'price-asc') {
      items.sort((a, b) => Number(a.price) - Number(b.price))
    } else if (sortBy === 'price-desc') {
      items.sort((a, b) => Number(b.price) - Number(a.price))
    } else if (sortBy === 'name-asc') {
      items.sort((a, b) =>
        String(a.name || '').localeCompare(String(b.name || ''), 'vi'),
      )
    }

    return items
  }, [rawProducts, sortBy])

  const categoryCounts = useMemo(
    () => ({
      ALL: totalElements,
      ...Object.fromEntries(categories.map((category) => [
        category.key,
        category.count ?? 0,
      ])),
    }),
    [categories, totalElements],
  )

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages || page === currentPage) return

    setCurrentPage(page)
    listTopRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  const updateFilterParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) {
      next.set(key, value)
    } else {
      next.delete(key)
    }
    setSearchParams(next, { replace: true })
  }

  const handleSelectCategory = (key) => {
    setSelectedCategory(key)
    setCurrentPage(1)

    const allowed = SPEC_FILTERS_BY_CATEGORY[key] || []
    const next = new URLSearchParams(searchParams)

    if (key === 'ALL') {
      next.delete('category')
    } else {
      next.set('category', key)
    }

    if (!allowed.includes('socket')) {
      setSocket('')
      next.delete('socket')
    }
    if (!allowed.includes('formFactor')) {
      setFormFactor('')
      next.delete('formFactor')
    }
    if (!allowed.includes('ramType')) {
      setRamType('')
      next.delete('ramType')
    }

    setSearchParams(next, { replace: true })
  }

  const handleClearFilters = () => {
    setSelectedCategory('ALL')
    setSearchQuery('')
    setDebouncedQuery('')
    setSortBy('featured')
    setMinPrice('')
    setMaxPrice('')
    setSocket('')
    setFormFactor('')
    setRamType('')
    setColor('')
    setCurrentPage(1)
    setSearchParams({}, { replace: true })
  }

  const allowedSpecFilters = SPEC_FILTERS_BY_CATEGORY[selectedCategory] || []
  const specFilterValues = { socket, formFactor, ramType }
  const specFilterSetters = {
    socket: setSocket,
    formFactor: setFormFactor,
    ramType: setRamType,
  }

  const activeCategoryLabel =
    categories.find((c) => c.key === selectedCategory)?.label || selectedCategory

  const activeFilterChips = [
    selectedCategory !== 'ALL' && {
      key: 'category',
      label: `Danh mục: ${activeCategoryLabel}`,
      onRemove: () => handleSelectCategory('ALL'),
    },
    debouncedQuery.trim() && {
      key: 'keyword',
      label: `Từ khóa: ${debouncedQuery.trim()}`,
      onRemove: () => {
        setSearchQuery('')
        setDebouncedQuery('')
        setCurrentPage(1)
        updateFilterParam('keyword', '')
      },
    },
    minPrice !== '' && {
      key: 'minPrice',
      label: `Giá từ: ${Number(minPrice).toLocaleString('vi-VN')}đ`,
      onRemove: () => {
        setMinPrice('')
        setCurrentPage(1)
        updateFilterParam('minPrice', '')
      },
    },
    maxPrice !== '' && {
      key: 'maxPrice',
      label: `Giá đến: ${Number(maxPrice).toLocaleString('vi-VN')}đ`,
      onRemove: () => {
        setMaxPrice('')
        setCurrentPage(1)
        updateFilterParam('maxPrice', '')
      },
    },
    socket && {
      key: 'socket',
      label: `Socket: ${socket}`,
      onRemove: () => {
        setSocket('')
        setCurrentPage(1)
        updateFilterParam('socket', '')
      },
    },
    formFactor && {
      key: 'formFactor',
      label: `Form factor: ${formFactor}`,
      onRemove: () => {
        setFormFactor('')
        setCurrentPage(1)
        updateFilterParam('formFactor', '')
      },
    },
    ramType && {
      key: 'ramType',
      label: `Loại RAM: ${ramType}`,
      onRemove: () => {
        setRamType('')
        setCurrentPage(1)
        updateFilterParam('ramType', '')
      },
    },
  ].filter(Boolean)

  const handleAddToCart = async (product) => {
    if (
      product.status !== 'ACTIVE' ||
      Number(product.stockQuantity ?? product.stock ?? 0) <= 0
    ) {
      setToastMessage('Sản phẩm hiện không có sẵn để mua.')
      window.setTimeout(() => setToastMessage(''), 2500)
      return
    }

    try {
      await addToCart(product)

      setToastMessage(
        `Đã thêm "${String(product.name || 'Sản phẩm').slice(0, 30)}" vào giỏ hàng`,
      )
    } catch (error) {
      setToastMessage(error.message || 'Không thể thêm sản phẩm vào giỏ hàng.')
    }

    window.setTimeout(() => setToastMessage(''), 2500)
  }

  const breadcrumbItems = [
    { label: 'Trang chủ', to: '/' },
    selectedCategory === 'ALL'
      ? { label: 'Linh kiện' }
      : { label: 'Linh kiện', to: '/products' },
    ...(selectedCategory !== 'ALL' ? [{ label: activeCategoryLabel }] : []),
  ]

  return (
    <div className="space-y-8" ref={listTopRef}>
      <Breadcrumb items={breadcrumbItems} />
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-brand-200 bg-white/95 px-4 py-3 text-sm font-medium text-brand-900 shadow-xl backdrop-blur-md transition-all animate-in slide-in-from-bottom-5">
          <span className="flex size-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
            <span className="size-1.5 rounded-full bg-brand-600" />
            <span>Kho linh kiện chính hãng · 60 sản phẩm chuẩn tương thích</span>
          </div>

          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Linh Kiện Máy Tính
          </h1>

          <p className="mt-1 text-sm text-text-muted">
            Dữ liệu linh kiện được tuyển chọn phổ biến nhất tại thị trường Việt Nam
          </p>
        </div>

        <div className="text-xs font-medium text-text-muted">
          Hiển thị{' '}
          <span className="font-semibold text-brand-600">
            {rawProducts.length}
          </span>{' '}
          / {totalElements} sản phẩm
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <label htmlFor="products-keyword-input" className="sr-only">
              Tìm kiếm linh kiện
            </label>
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted" />

            <input
              id="products-keyword-input"
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Tìm theo tên linh kiện, chipset (RTX 4060, i5-13400F...), socket..."
              className="min-h-11 w-full rounded-xl border border-border-strong bg-surface py-2.5 pl-10 pr-12 text-sm shadow-xs outline-none transition placeholder:text-text-muted/75 focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-text-muted hover:text-ink"
                aria-label="Xóa tìm kiếm"
                title="Xóa tìm kiếm"
              >
                <XIcon className="size-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="sortSelect"
              className="text-xs font-medium text-text-muted whitespace-nowrap"
            >
              Sắp xếp:
            </label>

            <select
              id="sortSelect"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 shadow-xs outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 cursor-pointer"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((category) => {
            const count = categoryCounts[category.key] || 0
            const isActive = selectedCategory === category.key

            return (
              <button
                key={category.key}
                type="button"
                onClick={() => handleSelectCategory(category.key)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'bg-surface text-text-secondary ring-1 ring-border hover:bg-surface-muted hover:text-ink'
                }`}
              >
                <span>{category.label}</span>

                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : 'bg-surface-muted text-text-muted'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          aria-label="Giá tối thiểu"
          type="number"
          min="0"
          value={minPrice}
          onChange={(event) => {
            const val = event.target.value
            setMinPrice(val)
            setCurrentPage(1)
            updateFilterParam('minPrice', val)
          }}
          placeholder="Giá từ"
          className="min-h-11 w-32 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />

        <input
          aria-label="Giá tối đa"
          type="number"
          min="0"
          value={maxPrice}
          onChange={(event) => {
            const val = event.target.value
            setMaxPrice(val)
            setCurrentPage(1)
            updateFilterParam('maxPrice', val)
          }}
          placeholder="Giá đến"
          className="min-h-11 w-32 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />

        {allowedSpecFilters.map((specKey) => {
          const config = SPEC_FILTER_CONFIG[specKey]
          return (
            <select
              key={specKey}
              aria-label={config.label}
              value={specFilterValues[specKey]}
              onChange={(event) => {
                const val = event.target.value
                specFilterSetters[specKey](val)
                setCurrentPage(1)
                updateFilterParam(specKey, val)
              }}
              className="min-h-11 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="">{config.label}: Tất cả</option>
              {config.options.map((opt) => (
                <option key={opt} value={opt}>
                  {config.label}: {opt}
                </option>
              ))}
            </select>
          )
        })}

        <input
          aria-label="Màu sắc"
          value={color}
          onChange={(event) => {
            setColor(event.target.value)
            setCurrentPage(1)
          }}
          placeholder="Màu sắc"
          className="min-h-11 w-36 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />

        <button
          type="button"
          onClick={handleClearFilters}
          className="min-h-11 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium"
        >
          Xóa bộ lọc
        </button>
      </div>

      {activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Bộ lọc đang chọn">
          <span className="text-xs font-medium text-text-muted">Đang lọc:</span>
          {activeFilterChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 rounded-full border border-brand-100 bg-brand-50 pl-3 pr-1.5 py-1 text-xs font-medium text-brand-700"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Xóa ${chip.label}`}
                className="inline-flex size-5 items-center justify-center rounded-full hover:bg-brand-100"
              >
                <XIcon className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {errorMessage && (
        <p role="alert" className="rounded-lg border border-error-border bg-error-bg p-3 text-sm text-error-text">
          {errorMessage}
        </p>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      ) : paginatedProducts.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {paginatedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onAddToCart={handleAddToCart}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <div className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-400">
            <SearchIcon className="size-6" />
          </div>

          <h3 className="mt-4 text-base font-bold text-ink">
            Không tìm thấy linh kiện phù hợp
          </h3>

          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Không có sản phẩm nào khớp với từ khóa &ldquo;{debouncedQuery}&rdquo; trong danh mục hiện tại.
          </p>

          <button
            type="button"
            onClick={handleClearFilters}
            className="mt-5 rounded-lg bg-brand-50 px-4 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
          >
            Xóa bộ lọc & Xem tất cả
          </button>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-200/80 pt-6 sm:flex-row">
          <div className="text-xs text-slate-500">
            Đang hiển thị{' '}
            <span className="font-semibold text-ink">
              {(currentPage - 1) * ITEMS_PER_PAGE + 1}
            </span>{' '}
            -{' '}
            <span className="font-semibold text-ink">
              {Math.min(currentPage * ITEMS_PER_PAGE, totalElements)}
            </span>{' '}
            trong tổng số{' '}
            <span className="font-semibold text-ink">{totalElements}</span>{' '}
            sản phẩm
          </div>

          <nav aria-label="Phân trang" className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Trang trước"
              title="Trang trước"
            >
              <ChevronLeftIcon className="size-4" />
            </button>

            {Array.from({ length: totalPages }).map((_, index) => {
              const pageNumber = index + 1
              const isActive = currentPage === pageNumber

              return (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => handlePageChange(pageNumber)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-11 min-w-11 rounded-xl px-3 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'border border-border bg-surface text-text-secondary hover:bg-surface-muted'
                  }`}
                >
                  {pageNumber}
                </button>
              )
            })}

            <button
              type="button"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Trang sau"
              title="Trang sau"
            >
              <ChevronRightIcon className="size-4" />
            </button>
          </nav>
        </div>
      )}
    </div>
  )
}
