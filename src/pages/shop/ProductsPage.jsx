
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { unwrapPage } from '../../types/store'
import { usePartsCatalog } from '../../context/StudioContext'
import { SLOTS, SLOT_BY_KEY, conflictsOf, toSlotKey } from '../../utils/pcBuild'
import { toggleCompare } from '../../utils/compare'
import { matchesFilters } from '../../utils/partFilter'
import { ChoiceButtons } from '../../components/ChoiceButtons'
import { CompareTray } from '../../components/CompareTray'
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from '../../components/Icons'
import { PriceRange } from '../../components/PriceRange'
import { ProductCard, ProductCardSkeleton } from '../../components/ProductCard'

const CATEGORIES = [
  { key: 'ALL', label: 'Tất cả linh kiện' },
  ...SLOTS.map((slot) => ({ key: slot.key, label: slot.name })),
]

const SORT_OPTIONS = [
  // Phải gửi sortBy, không thì các trang bị lặp và sót món.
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

const SPEC_FILTER_LABELS = { socket: 'Socket', formFactor: 'Cỡ bo', ramType: 'Loại RAM' }
const COLOR_DOTS = { Đen: '#17181d', Trắng: '#fff', Bạc: 'linear-gradient(135deg, #fff, #aeb7c6)' }

const countBy = (parts, read) => {
  const counts = {}
  for (const value of parts.map(read)) if (value) counts[value] = (counts[value] ?? 0) + 1
  return counts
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
  const [color, setColor] = useState(searchParams.get('color') || '')
  const [fitOnly, setFitOnly] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)

  const listTopRef = useRef(null)
  const { catalog, build, byId, compare, update } = usePartsCatalog()
  const picked = Object.values(build)
  const pool = useMemo(
    () => catalog.parts.filter((part) => selectedCategory === 'ALL' || part.slot === toSlotKey(selectedCategory)),
    [catalog.parts, selectedCategory],
  )
  const comparing = compare.map((id) => byId.get(String(id))).filter(Boolean)
  const handleCompare = (part) => update({ compare: toggleCompare(comparing, part).map((item) => item.id) })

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

  // URL đổi thì đồng bộ lại state.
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

  // result.key khác requestKey nghĩa là đang tải.
  const [result, setResult] = useState({ key: null, items: [], totalPages: 1, totalElements: 0, error: '' })

  // API không lọc được theo màu và theo máy đang ráp, nên lọc tại chỗ.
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

  const updateFilterParams = useCallback(
    (values) => {
      const next = new URLSearchParams(searchParams)
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  const handlePrice = useCallback(
    ({ min, max }) => {
      setMinPrice(min)
      setMaxPrice(max)
      setCurrentPage(1)
      updateFilterParams({ minPrice: min, maxPrice: max })
    },
    [updateFilterParams],
  )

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

  const filterCount = [minPrice !== '' || maxPrice !== '', socket, formFactor, ramType, color, useFit].filter(Boolean).length
  const clearKeyword = () => {
    setSearchQuery('')
    setDebouncedQuery('')
    setCurrentPage(1)
    updateFilterParams({ keyword: '' })
  }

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
          {filterOpen ? 'Ẩn bộ lọc' : `Lọc linh kiện${filterCount ? ` (${filterCount})` : ''}`}
        </button>

        <form
          id="product-filter"
          className={`filter ${filterOpen ? 'is-open' : ''}`}
          aria-label="Bộ lọc sản phẩm"
          onSubmit={(event) => event.preventDefault()}
        >
          {picked.length > 0 && (
            <label className="tick fit-box">
              <input
                type="checkbox"
                checked={fitOnly}
                onChange={(event) => {
                  setFitOnly(event.target.checked)
                  setCurrentPage(1)
                }}
              />
              <b>Chỉ hiện món vừa với máy đang ráp</b>
            </label>
          )}

          <PriceRange prices={pool.map((part) => part.price)} min={minPrice} max={maxPrice} onChange={handlePrice} />

          {allowedSpecFilters.map((key) => (
            <ChoiceButtons
              key={key}
              name={SPEC_FILTER_LABELS[key]}
              counts={countBy(pool, (part) => part.specs[key])}
              value={specFilterValues[key]}
              onChange={(value) => {
                specFilterSetters[key](value)
                setCurrentPage(1)
                updateFilterParams({ [key]: value })
              }}
            />
          ))}

          <ChoiceButtons
            name="Màu"
            counts={countBy(pool, (part) => part.product.color)}
            dots={COLOR_DOTS}
            value={color}
            onChange={(value) => {
              setColor(value)
              setCurrentPage(1)
              updateFilterParams({ color: value })
            }}
          />

          {filterCount > 0 && <button type="button" className="link" onClick={handleClearFilters}>Xóa bộ lọc</button>}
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

          {debouncedQuery.trim() && (
            <button
              type="button"
              onClick={clearKeyword}
              className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-control bg-surface-muted px-3 text-sm hover:bg-border"
            >
              Bỏ từ khóa
              <XIcon className="size-3.5" />
            </button>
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
              {paginatedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  compared={compare.includes(product.id)}
                  onCompare={byId.has(String(product.id)) ? handleCompare : undefined}
                />
              ))}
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
      <CompareTray parts={comparing} onRemove={handleCompare} />
    </>
  )
}
