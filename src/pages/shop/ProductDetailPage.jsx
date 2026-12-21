
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { FormError } from '../../components/FormError'
import { Breadcrumb } from '../../components/Breadcrumb'
import {
  AlertCircleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ShoppingCartIcon,
} from '../../components/Icons'
import { useCart } from '../../context/CartContext'
import { normalizeProduct } from '../../types/store'
import { formatCurrencyVND } from '../../utils/format'

function formatSpecValue(value) {
  if (value === null || value === undefined) return '—'

  if (typeof value === 'boolean') {
    return value ? 'Có' : 'Không'
  }

  if (Array.isArray(value)) {
    return value.map(formatSpecValue).join(', ')
  }

  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, val]) => `${key}: ${formatSpecValue(val)}`)
      .join(', ')
  }

  return String(value)
}

function normalizeReviews(data) {
  const result = data?.data ?? data

  if (Array.isArray(result)) return result
  if (Array.isArray(result?.reviews)) return result.reviews
  if (Array.isArray(result?.items)) return result.items
  if (Array.isArray(result?.content)) return result.content

  return []
}

export function ProductDetailPage() {
  const { id } = useParams()
  const { addToCart } = useCart()

  const [status, setStatus] = useState('loading')
  const [detail, setDetail] = useState(null)
  const [reviews, setReviews] = useState([])
  const [reviewsStatus, setReviewsStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reviewsError, setReviewsError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [addingToCart, setAddingToCart] = useState(false)
  const [toastMessage, setToastMessage] = useState('')

  useEffect(() => {
    let active = true

    setStatus('loading')
    setDetail(null)
    setError('')
    setReviews([])
    setReviewsStatus('loading')
    setReviewsError('')

    async function loadProduct() {
      try {
        const response = await catalogApi.getProduct(id)

        if (!active) return

        const data = response?.data ?? response
        const rawProduct =
          data?.productInfo ??
          data?.product ??
          data

        const productInfo = normalizeProduct(rawProduct)

        setDetail({
          ...data,
          productInfo,
          specs: data?.specs ?? productInfo.specs ?? {},
        })

        setStatus('success')
      } catch (err) {
        if (!active) return

        setError(
          err.data?.message ??
          err.message ??
          'Không thể tải thông tin sản phẩm.'
        )
        setStatus('error')
      }
    }

    async function loadReviews() {
      try {
        const response = await catalogApi.getReviews(id)

        if (!active) return

        setReviews(normalizeReviews(response))
        setReviewsStatus('success')
      } catch (err) {
        if (!active) return

        setReviewsError(
          err.data?.message ??
          err.message ??
          'Không thể tải đánh giá sản phẩm.'
        )
        setReviewsStatus('error')
      }
    }

    loadProduct()
    loadReviews()

    return () => {
      active = false
    }
  }, [id, reloadCount])

  const handleRetry = useCallback(() => {
    setReloadCount((count) => count + 1)
  }, [])

  const handleAddToCart = async () => {
    if (!canAddToCart || addingToCart) return

    setAddingToCart(true)
    setToastMessage('')

    try {
      await addToCart(info)
      setToastMessage('Đã thêm sản phẩm vào giỏ hàng.')
    } catch (err) {
      setToastMessage(
        err.data?.message ??
        err.message ??
        'Không thể thêm sản phẩm vào giỏ hàng.'
      )
    } finally {
      setAddingToCart(false)
    }
  }

  if (status === 'loading') {
    return (
      <div className="space-y-6">
        <div className="h-6 w-48 rounded bg-surface-muted animate-pulse" />

        <div className="card p-6 sm:p-8 grid gap-8 md:grid-cols-2 animate-pulse">
          <div className="aspect-square rounded-xl bg-surface-muted" />

          <div className="space-y-4">
            <div className="h-6 w-28 rounded bg-surface-muted" />
            <div className="h-8 w-3/4 rounded bg-surface-muted" />
            <div className="h-8 w-44 rounded bg-surface-muted" />
            <div className="h-11 w-48 rounded-xl bg-surface-muted" />
          </div>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="space-y-4">
        <Link to="/products" className="btn-ghost -ml-3 inline-flex">
          <ChevronLeftIcon className="size-4" />
          <span>Quay lại danh sách linh kiện</span>
        </Link>

        <div className="card p-6 space-y-4">
          <FormError message={error} />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRetry}
              className="btn-primary"
            >
              Thử lại
            </button>

            <Link to="/products" className="btn-secondary">
              Về danh sách linh kiện
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const info = detail?.productInfo
  const specs = detail?.specs ?? info?.specs ?? {}

  const specsEntries =
    specs && typeof specs === 'object' && !Array.isArray(specs)
      ? Object.entries(specs)
      : []

  const stockQuantity = Number(info?.stockQuantity ?? 0)

  const canAddToCart =
    info?.status === 'ACTIVE' &&
    Number.isFinite(stockQuantity) &&
    stockQuantity > 0

  const breadcrumbItems = [
    { label: 'Trang chủ', to: '/' },
    { label: 'Linh kiện', to: '/products' },
    ...(info?.categoryCode
      ? [
          {
            label: info.categoryName || info.categoryCode,
            to: `/products?category=${encodeURIComponent(info.categoryCode)}`,
          },
        ]
      : []),
    { label: info?.name || 'Chi tiết sản phẩm' },
  ]

  return (
    <div className="space-y-10">
      <Breadcrumb items={breadcrumbItems} />
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 rounded-xl border border-brand-200 bg-white px-4 py-3 text-sm font-medium text-brand-900 shadow-xl"
        >
          {toastMessage}
        </div>
      )}

      <Link to="/products" className="btn-ghost -ml-3 inline-flex">
        <ChevronLeftIcon className="size-4" />
        <span>Quay lại danh sách linh kiện</span>
      </Link>

      <section className="card p-5 sm:p-8 grid gap-8 md:grid-cols-2">
        <div className="min-w-0 aspect-square overflow-hidden rounded-xl bg-surface-muted p-6 flex items-center justify-center">
          <img
            src={
              info?.imageUrl ||
              'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'
            }
            alt={info?.name || 'Hình ảnh linh kiện'}
            className="size-full object-contain"
            onError={(event) => {
              event.currentTarget.onerror = null
              event.currentTarget.src =
                'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'
            }}
          />
        </div>

        <div className="flex min-w-0 flex-col justify-between gap-6">
          <div className="space-y-3">
            <span className="inline-block rounded-md bg-surface-muted px-2.5 py-1 text-xs font-semibold text-text-secondary">
              {info?.categoryName || info?.categoryCode || 'Linh kiện'}
            </span>

            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {info?.name}
            </h1>

            {(info?.brand || info?.color) && (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-text-muted">
                {info?.brand && (
                  <span>
                    Thương hiệu:{' '}
                    <strong className="font-semibold text-ink">
                      {info.brand}
                    </strong>
                  </span>
                )}

                {info?.color && (
                  <span>
                    Màu sắc:{' '}
                    <strong className="font-semibold text-ink">
                      {info.color}
                    </strong>
                  </span>
                )}
              </div>
            )}

            {info?.description && (
              <p className="text-sm leading-relaxed text-text-secondary">
                {info.description}
              </p>
            )}
          </div>

          <div className="space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-2xl font-extrabold tabular-nums text-ink sm:text-3xl">
                {formatCurrencyVND(info?.price)}
              </div>

              {canAddToCart && (
                <span className="badge-success">
                  <CheckIcon className="size-3.5" />
                  <span>Còn {stockQuantity} sản phẩm</span>
                </span>
              )}

              {(info?.status === 'OUT_OF_STOCK' ||
                (info?.status === 'ACTIVE' && stockQuantity <= 0)) && (
                <span className="badge-error">
                  <AlertCircleIcon className="size-3.5" />
                  <span>Hết hàng</span>
                </span>
              )}

              {info?.status === 'DISCONTINUED' && (
                <span className="badge-error">
                  <AlertCircleIcon className="size-3.5" />
                  <span>Ngừng kinh doanh</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!canAddToCart || addingToCart}
              title={
                canAddToCart
                  ? 'Thêm sản phẩm vào giỏ hàng'
                  : 'Sản phẩm hiện không thể mua'
              }
              className={
                canAddToCart
                  ? 'btn-primary w-full sm:w-auto sm:min-w-52 disabled:opacity-50'
                  : 'btn-coming-soon w-full sm:w-auto sm:min-w-52'
              }
            >
              <ShoppingCartIcon className="size-4" />
              <span>
                {addingToCart
                  ? 'Đang thêm...'
                  : canAddToCart
                    ? 'Thêm vào giỏ'
                    : 'Không thể mua'}
              </span>
            </button>
          </div>
        </div>
      </section>

      <section className="card p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-bold text-ink sm:text-xl">
          Thông số kỹ thuật
        </h2>

        {specsEntries.length === 0 ? (
          <p className="text-sm text-text-muted">
            Chưa có thông số kỹ thuật chi tiết.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Thông số kỹ thuật chi tiết của sản phẩm</caption>
              <tbody>
                {specsEntries.map(([key, value]) => (
                  <tr
                    key={key}
                    className="border-b border-border last:border-b-0"
                  >
                    <th scope="row" className="w-2/5 py-3 pr-4 font-medium text-text-muted">
                      {key}
                    </th>

                    <td className="py-3 font-medium text-ink">
                      {formatSpecValue(value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-bold text-ink sm:text-xl">
          Đánh giá sản phẩm ({reviews.length})
        </h2>

        {reviewsStatus === 'loading' && (
          <p className="text-sm text-text-muted">
            Đang tải đánh giá...
          </p>
        )}

        {reviewsStatus === 'error' && (
          <FormError message={reviewsError} />
        )}

        {reviewsStatus === 'success' && reviews.length === 0 && (
          <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted/50 p-6 text-center text-sm text-text-muted">
            Chưa có đánh giá nào cho sản phẩm này.
          </div>
        )}

        {reviewsStatus === 'success' && reviews.length > 0 && (
          <ul className="space-y-4">
            {reviews.map((review, index) => (
              <li
                key={review.id ?? index}
                className="border-b border-border pb-4 last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-ink">
                    {review.userFullName ||
                      review.user?.fullName ||
                      'Khách hàng'}
                  </span>

                  <span
                    className="font-medium text-warning-text"
                    aria-label={`${review.rating} sao`}
                  >
                    {'★'.repeat(
                      Math.max(
                        0,
                        Math.min(5, Number(review.rating) || 0)
                      )
                    )}
                  </span>
                </div>

                {review.comment && (
                  <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                    {review.comment}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
