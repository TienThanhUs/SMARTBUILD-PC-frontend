
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { FormError } from '../../components/FormError'
import {
  ArrowRightIcon,
  CheckIcon,
  CpuChipIcon,
  SparklesIcon,
} from '../../components/Icons'
import { HeroIllustration } from '../../components/HeroIllustration'
import { ProductCard, ProductCardSkeleton } from '../../components/ProductCard'
import { unwrapPage } from '../../types/store'

const HIGHLIGHTS = [
  {
    to: '/ai-builder',
    badge: 'Thông minh',
    icon: SparklesIcon,
    title: 'AI PC Builder',
    text: 'Mô tả nhu cầu, ngân sách và tông màu — AI tự động chọn bộ linh kiện tối ưu hiệu năng nhất.',
  },
  {
    to: '/products',
    badge: '60+ linh kiện',
    icon: CpuChipIcon,
    title: 'Kho linh kiện',
    text: 'Đầy đủ CPU, Mainboard, RAM, VGA, Nguồn chính hãng với thông số chi tiết và giá tốt nhất.',
  },
  {
    to: '/orders',
    badge: 'Chuẩn xác 100%',
    icon: CheckIcon,
    title: 'Đảm bảo tương thích',
    text: 'Tự động đối chiếu Socket CPU, chuẩn RAM, công suất nguồn và kích thước Case trước khi giao.',
  },
]

export function HomePage() {
  const [products, setProducts] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let ignore = false

    async function loadProducts() {
      setStatus('loading')
      setError('')

      try {
        const data = await catalogApi.getProducts({
          page: 0,
          size: 8,
        })

        if (ignore) return

        const page = unwrapPage(data)

        const normalizedProducts = page.items
          .filter((product) => product.status !== 'DISCONTINUED')
          .filter((product) => product.id !== undefined && product.id !== null)

        setProducts(normalizedProducts)
        setStatus('success')
      } catch (err) {
        if (ignore) return

        setError(
          err.message || 'Không thể tải danh sách linh kiện nổi bật.'
        )
        setStatus('error')
      }
    }

    loadProducts()

    return () => {
      ignore = true
    }
  }, [reloadCount])

  const handleRetry = useCallback(() => {
    setReloadCount((count) => count + 1)
  }, [])

  return (
    <div className="space-y-14">
      {/* 1. HERO BANNER */}
      <section className="card overflow-hidden p-6 sm:p-10 lg:p-12">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              <SparklesIcon className="size-3.5" />
              <span>SmartBuild PC · Lắp ráp PC thông minh</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight leading-tight text-ink sm:text-4xl lg:text-5xl">
              Build PC chuẩn xác, đúng ngân sách với{' '}
              <span className="text-brand-600">AI thông minh</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
              SmartBuild PC tự động kiểm tra tương thích giữa CPU,
              Mainboard, RAM và VGA, hạn chế nghẽn cổ chai và giao máy
              lắp ráp hoàn thiện tận nơi.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/ai-builder" className="btn-primary px-5">
                <SparklesIcon className="size-4" />
                <span>Thử AI Builder</span>
              </Link>

              <Link to="/products" className="btn-secondary px-5">
                <span>Xem linh kiện</span>
                <ArrowRightIcon className="size-4" />
              </Link>
            </div>
          </div>

          <div className="relative flex min-w-0 justify-center lg:col-span-5 lg:justify-end">
            <HeroIllustration className="w-full max-w-sm lg:max-w-md" />
          </div>
        </div>
      </section>

      {/* 2. 3 CARD CHỨC NĂNG */}
      <section aria-labelledby="highlights-heading" className="space-y-6">
        <h2 id="highlights-heading" className="sr-only">
          Tính năng nổi bật
        </h2>

        <div className="grid gap-6 sm:grid-cols-3">
          {HIGHLIGHTS.map((item) => {
            const IconComponent = item.icon

            return (
              <Link
                key={item.to}
                to={item.to}
                className="card group relative flex flex-col p-6 transition duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md"
              >
                <span className="absolute top-6 right-6 rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-text-secondary">
                  {item.badge}
                </span>

                <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100 transition group-hover:bg-brand-600 group-hover:text-white">
                  <IconComponent className="size-5" />
                </div>

                <h3 className="text-lg font-bold text-ink transition group-hover:text-brand-600">
                  {item.title}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-text-muted">
                  {item.text}
                </p>

                <div className="mt-auto pt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">
                  <span>Khám phá ngay</span>
                  <ArrowRightIcon className="size-4 transition group-hover:translate-x-0.5" />
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* 3. LINH KIỆN NỔI BẬT */}
      <section aria-labelledby="featured-heading" className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2
              id="featured-heading"
              className="text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            >
              Linh kiện nổi bật
            </h2>

            <p className="text-sm leading-relaxed text-text-muted">
              Được bảo hành chính hãng và đồng bộ với thuật toán kiểm tra tương thích
            </p>
          </div>

          <Link
            to="/products"
            className="btn-secondary self-start sm:self-auto"
          >
            <span>Xem tất cả linh kiện</span>
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>

        {status === 'loading' && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        )}

        {status === 'error' && (
          <div className="card p-6 space-y-4">
            <FormError message={error} />

            <button
              type="button"
              onClick={handleRetry}
              className="btn-primary"
            >
              Thử lại
            </button>
          </div>
        )}

        {status === 'success' && products.length === 0 && (
          <div className="card p-10 text-center text-sm text-text-muted">
            Hiện chưa có linh kiện nào trong hệ thống.
          </div>
        )}

        {status === 'success' && products.length > 0 && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
