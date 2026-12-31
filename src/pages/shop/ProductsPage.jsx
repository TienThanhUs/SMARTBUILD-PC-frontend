
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { unwrapPage } from '../../types/store'
import { usePartsCatalog } from '../../context/StudioContext'
import { SLOTS, SLOT_BY_KEY, conflictsOf, toSlotKey } from '../../utils/pcBuild'
import { matchesFilters } from '../../utils/partFilter'
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from '../../components/Icons'
import { ProductCard, ProductCardSkeleton } from '../../components/ProductCard'

const CATEGORIES = [
  { key: 'ALL', label: 'Tất cả linh kiện' },
  ...SLOTS.map((slot) => ({ key: slot.key, label: slot.name })),
]

const SORT_OPTIONS = [
  // Luôn gửi sortBy: mặc định của backend là createdAt, nhiều món trùng giờ tạo nên
  // sang trang sau có món lặp lại và có món không bao giờ hiện.
  { value: 'featured', label: 'Mặc định', api: { sortBy: 'id', sortDir: 'asc' } },
  { value: 'price-asc', label: 'Giá thấp trước', api: { sortBy: 'price', sortDir: 'asc' } },
  { value: 'price-desc', label: 'Giá cao trước', api: { sortBy: 'price', sortDir: 'desc' } },
  { value: 'name-asc', label: 'Tên từ A tới Z', api: { sortBy: 'name', sortDir: 'asc' } },
]

const ITEMS_PER_PAGE = 12
const PAGE_BUTTON =
  'grid size-11 place-items-center rounded-control font-medium hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40'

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
  const [categories, setCategories] = useState(CATEGORIES)

  const urlKeyword = searchParams.get('keyword') ?? searchParams.get('q') ?? ''
  const urlCategory = searchParams.get('category') || 'ALL'
  const [selectedCategory, setSelectedCategory] = useState(urlCategory)
  const [searchQuery, setSearchQuery] = useState(urlKeyword)
  const [debouncedQuery, setDebouncedQuery] = useState(urlKeyword)
  const [sortBy, setSortBy] = useState('featured')

  const [currentPage, setCurrentPage] = useState(1)

  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '')
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '')
  const [socket, setSocket] = useState(searchParams.get('socket') || '')
  const [formFactor, setFormFactor] = useState(searchParams.get('formFactor') || '')
  const [ramType, setRamType] = useState(searchParams.get('ramType') || '')
  const [color, setColor] = useState('')
  const [fitOnly, setFitOnly] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)

  const listTopRef = useRef(null)
  const { catalog, build } = usePartsCatalog()
  const picked = Object.values(build)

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
                SLOT_BY_KEY[toSlotKey(category.code ?? category.categoryCode)]?.name ??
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

  // URL đổi (bấm link danh mục ở header, tìm từ ô search trên header...) thì đồng bộ lại state.
  // Cập nhật ngay trong lúc render thay vì dùng effect để tránh render thừa.
  const [prevUrlCategory, setPrevUrlCategory] = useState(urlCategory)
  if (prevUrlCategory !== urlCategory) {
    setPrevUrlCategory(urlCategory)
    setSelectedCategory(urlCategory)
    if (urlCategory === 'ALL') {
      setSocket('')
      setFormFactor('')
      setRamType('')
    }
    setCurrentPage(1)
  }

  const [prevUrlKeyword, setPrevUrlKeyword] = useState(urlKeyword)
  if (prevUrlKeyword !== urlKeyword) {
    setPrevUrlKeyword(urlKeyword)
    setSearchQuery(urlKeyword)
    setDebouncedQuery(urlKeyword)
    setCurrentPage(1)
  }

  useEffect(() => {
    // Từ khóa không đổi thì thôi, nếu không trang đang xem bị đưa về 1.
    if (searchQuery === debouncedQuery && searchQuery.trim() === urlKeyword.trim()) return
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
  }, [searchQuery, debouncedQuery, urlKeyword, searchParams, setSearchParams])

  const requestParams = useMemo(() => {
    const params = {
      page: currentPage - 1,
      size: ITEMS_PER_PAGE,
      ...SORT_OPTIONS.find((option) => option.value === sortBy).api,
    }
    if (selectedCategory !== 'ALL') params.category = selectedCategory
    if (debouncedQuery.trim()) params.keyword = debouncedQuery.trim()
    if (minPrice !== '') params.minPrice = Number(minPrice)
    if (maxPrice !== '') params.maxPrice = Number(maxPrice)
    if (color.trim()) params.color = color.trim()
    if (socket) params.socket = socket
    if (formFactor) params.formFactor = formFactor
    if (ramType) params.ramType = ramType
    return params
  }, [selectedCategory, debouncedQuery, minPrice, maxPrice, socket, formFactor, ramType, color, sortBy, currentPage])
  const requestKey = JSON.stringify(requestParams)

  // Kết quả gắn với requestKey: bộ lọc đổi thì requestKey khác => đang tải, không cần setLoading(true) trong effect.
  const [result, setResult] = useState({ key: null, items: [], totalPages: 1, totalElements: 0, error: '' })

  // Lọc ngay trên danh sách linh kiện đã tải của phần ráp máy, hiện hết trong một trang, khi:
  // - bật "Chỉ hiện món vừa với máy đang ráp": cần xét toàn bộ linh kiện, API phân trang không lọc được;
  // - lọc theo màu: GET /products không có tham số màu;
  // - backend chưa chạy: danh sách này là dữ liệu mẫu, vẫn xem được trang.
  const useFit = fitOnly && picked.length > 0
  const useColor = Boolean(color.trim()) && catalog.source === 'api'
  const useLocal = useFit || useColor || (catalog.source === 'demo' && Boolean(result.error))
  const localItems = useMemo(
    () =>
      useLocal
        ? catalog.parts
            .filter((part) => matchesFilters(part, requestParams) && !(useFit && conflictsOf(part, build).length))
            .map((part) => part.product)
        : [],
    [useLocal, useFit, catalog.parts, requestParams, build],
  )
  const loading = useFit
    ? catalog.status !== 'ready'
    : result.key !== requestKey || (Boolean(result.error) && catalog.status !== 'ready')
  const rawProducts = useLocal ? localItems : result.items
  const totalPages = useLocal ? 1 : result.totalPages
  const totalElements = useLocal ? localItems.length : result.totalElements
  const errorMessage = loading || useLocal ? '' : result.error

  useEffect(() => {
    let active = true

    catalogApi.getProducts(JSON.parse(requestKey))
      .then((data) => {
        if (!active) return
        const page = unwrapPage(data)
        setResult({
          key: requestKey,
          items: page.items,
          totalPages: Math.max(1, page.totalPages || 1),
          totalElements: page.totalElements || page.items.length,
          error: '',
        })
      })
      .catch((error) => {
        if (!active) return
        setResult({
          key: requestKey,
          items: [],
          totalPages: 1,
          totalElements: 0,
          error: error.message || 'Không thể tải danh sách sản phẩm.',
        })
      })

    return () => {
      active = false
    }
  }, [requestKey])

  // API đã sắp xếp trên toàn bộ kết quả, chỉ danh sách lọc tại chỗ mới cần sắp ở đây.
  const paginatedProducts = useMemo(() => {
    if (!useLocal) return rawProducts
    const items = [...rawProducts]
    if (sortBy === 'price-asc') items.sort((a, b) => Number(a.price) - Number(b.price))
    if (sortBy === 'price-desc') items.sort((a, b) => Number(b.price) - Number(a.price))
    if (sortBy === 'name-asc') items.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi'))
    return items
  }, [rawProducts, sortBy, useLocal])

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
    setFitOnly(false)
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
    color.trim() && {
      key: 'color',
      label: `Màu: ${color.trim()}`,
      onRemove: () => {
        setColor('')
        setCurrentPage(1)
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

  const title = debouncedQuery.trim()
    ? `Kết quả cho “${debouncedQuery.trim()}”`
    : selectedCategory === 'ALL' ? 'Tất cả linh kiện' : activeCategoryLabel

  return (
    <>
      <div className="kinds" role="group" aria-label="Loại linh kiện">
        {categories.map((category) => (
          <button
            key={category.key}
            type="button"
            aria-pressed={selectedCategory === category.key}
            onClick={() => handleSelectCategory(category.key)}
          >
            {category.label}
            {category.count > 0 && <small>{category.count}</small>}
          </button>
        ))}
      </div>

      <div className="wrap shop" ref={listTopRef}>
        <button
          type="button"
          className="btn btn-line btn-small filter-toggle"
          aria-expanded={filterOpen}
          aria-controls="product-filter"
          onClick={() => setFilterOpen((open) => !open)}
        >
          {filterOpen ? 'Ẩn bộ lọc' : 'Lọc linh kiện'}
        </button>

        <form
          id="product-filter"
          className={`filter ${filterOpen ? 'is-open' : ''}`}
          aria-label="Bộ lọc sản phẩm"
          onSubmit={(event) => event.preventDefault()}
        >
          <div className="fit-box">
            <label className="tick">
              <input type="checkbox" checked={fitOnly} onChange={(event) => setFitOnly(event.target.checked)} />
              <b>Chỉ hiện món vừa với máy đang ráp</b>
            </label>
            <p>
              {picked.length
                ? `${picked.slice(0, 3).map((part) => part.shortName).join(', ')}${picked.length > 3 ? ` và ${picked.length - 3} món khác` : ''}`
                : 'Bạn chưa chọn món nào ở trang Ráp máy nên chưa có gì để so.'}
            </p>
          </div>

          <div className="field">
            <label htmlFor="products-keyword-input">Từ khóa</label>
            <input
              id="products-keyword-input"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="RTX 4060, i5-13400F"
            />
          </div>

          <div className="field">
            <label htmlFor="filter-min-price">Giá từ (đ)</label>
            <input
              id="filter-min-price"
              type="number"
              inputMode="numeric"
              min="0"
              step="500000"
              value={minPrice}
              onChange={(event) => {
                setMinPrice(event.target.value)
                setCurrentPage(1)
                updateFilterParam('minPrice', event.target.value)
              }}
              placeholder="0"
            />
          </div>
          <div className="field">
            <label htmlFor="filter-max-price">Giá đến (đ)</label>
            <input
              id="filter-max-price"
              type="number"
              inputMode="numeric"
              min="0"
              step="500000"
              value={maxPrice}
              onChange={(event) => {
                setMaxPrice(event.target.value)
                setCurrentPage(1)
                updateFilterParam('maxPrice', event.target.value)
              }}
              placeholder="Không giới hạn"
            />
          </div>

          {allowedSpecFilters.map((specKey) => (
            <div key={specKey} className="field">
              <label htmlFor={`filter-${specKey}`}>{SPEC_FILTER_CONFIG[specKey].label}</label>
              <select
                id={`filter-${specKey}`}
                value={specFilterValues[specKey]}
                onChange={(event) => {
                  specFilterSetters[specKey](event.target.value)
                  setCurrentPage(1)
                  updateFilterParam(specKey, event.target.value)
                }}
              >
                <option value="">Tất cả</option>
                {SPEC_FILTER_CONFIG[specKey].options.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>
          ))}

          <div className="field">
            <label htmlFor="filter-color">Màu sắc</label>
            <input
              id="filter-color"
              value={color}
              onChange={(event) => {
                setColor(event.target.value)
                setCurrentPage(1)
              }}
              placeholder="Đen, trắng"
            />
          </div>

          <button type="button" className="link" onClick={handleClearFilters}>Xóa bộ lọc</button>
        </form>

        <div className="min-w-0">
          <div className="bar">
            <div>
              <h1>{title}</h1>
              <p role="status">{loading ? 'Đang tải...' : `${totalElements} món`}</p>
            </div>
            <div className="field w-52">
              <label htmlFor="sortSelect">Sắp xếp</label>
              <select
                id="sortSelect"
                value={sortBy}
                onChange={(event) => {
                  setSortBy(event.target.value)
                  setCurrentPage(1)
                }}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          </div>
          <h2 className="sr-only">Danh sách món</h2>

          {activeFilterChips.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Bộ lọc đang chọn">
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Xóa ${chip.label}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-control bg-surface-muted px-3 text-sm hover:bg-border"
                >
                  {chip.label}
                  <XIcon className="size-3.5" />
                </button>
              ))}
            </div>
          )}

          {errorMessage && (
            <p role="alert" className="mb-6 rounded-control border border-error-border bg-error-bg p-3 text-error-text">
              {errorMessage}
            </p>
          )}

          {loading ? (
            <div className="goods">
              {Array.from({ length: 8 }, (_, index) => <ProductCardSkeleton key={index} />)}
            </div>
          ) : paginatedProducts.length > 0 ? (
            <div className="goods">
              {paginatedProducts.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          ) : (
            !errorMessage && (
              <div className="max-w-md py-10">
                <h3>Không có món nào khớp</h3>
                <p className="mt-1 mb-4">Thử tăng giá tối đa, bỏ bớt từ khóa hoặc tắt lọc theo máy đang ráp.</p>
                <button type="button" className="btn btn-line btn-small" onClick={handleClearFilters}>Xóa bộ lọc</button>
              </div>
            )
          )}

          {totalPages > 1 && (
            <nav aria-label="Phân trang" className="mt-12 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className={PAGE_BUTTON}
                aria-label="Trang trước"
              >
                <ChevronLeftIcon className="size-4" />
              </button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => handlePageChange(page)}
                  aria-current={currentPage === page ? 'page' : undefined}
                  aria-label={`Trang ${page}`}
                  className={`${PAGE_BUTTON} ${currentPage === page ? 'bg-ink! text-surface' : ''}`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className={PAGE_BUTTON}
                aria-label="Trang sau"
              >
                <ChevronRightIcon className="size-4" />
              </button>
            </nav>
          )}
        </div>
      </div>
    </>
  )
}
