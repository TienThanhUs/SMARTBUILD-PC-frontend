import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { FormError } from '../../components/FormError'
import {
  AlertCircleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ShoppingCartIcon,
} from '../../components/Icons'
import { formatCurrencyVND } from '../../utils/format'

function formatSpecValue(value) {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'Có' : 'Không'
  if (Array.isArray(value)) return value.join(', ')
  return String(value)
}

export function ProductDetailPage() {
  const { id } = useParams()
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error'
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let ignore = false

    catalogApi
      .getProduct(id)
      .then((data) => {
        if (ignore) return
        setDetail(data)
        setError('')
        setStatus('success')
      })
      .catch((err) => {
        if (ignore) return
        setError(err.message || 'Không thể tải thông tin sản phẩm.')
        setStatus('error')
      })

    return () => {
      ignore = true
    }
  }, [id, reloadCount])

  const handleRetry = useCallback(() => {
    setStatus('loading')
    setError('')
    setReloadCount((c) => c + 1)
  }, [])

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
            <button type="button" onClick={handleRetry} className="btn-primary">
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
  const specsEntries = Object.entries(detail?.specs ?? {})
  const reviews = detail?.reviews ?? []
  const inStock = info?.status !== 'OUT_OF_STOCK' && (info?.stockQuantity ?? 0) > 0

  return (
    <div className="space-y-10">
      <Link to="/products" className="btn-ghost -ml-3 inline-flex">
        <ChevronLeftIcon className="size-4" />
        <span>Quay lại danh sách linh kiện</span>
      </Link>

      {/* Tổng quan sản phẩm */}
      <section className="card p-5 sm:p-8 grid gap-8 md:grid-cols-2">
        <div className="min-w-0 aspect-square overflow-hidden rounded-xl bg-surface-muted p-6 flex items-center justify-center">
          <img
            src={
              info?.imageUrl ||
              'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'
            }
            alt={info?.name || 'Hình ảnh linh kiện'}
            className="size-full object-contain"
            onError={(e) => {
              e.currentTarget.src =
                'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'
            }}
          />
        </div>

        <div className="flex min-w-0 flex-col justify-between gap-6">
          {/* Nhóm 1: Danh mục + Tên + Thông tin bổ sung (ẩn gọn nếu rỗng) */}
          <div className="space-y-3">
            <span className="inline-block rounded-md bg-surface-muted px-2.5 py-1 text-xs font-semibold text-text-secondary">
              {info?.categoryName || info?.categoryCode}
            </span>

            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {info?.name}
            </h1>

            {(info?.brand || info?.color) && (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-text-muted">
                {info?.brand && (
                  <span>
                    Thương hiệu: <strong className="font-semibold text-ink">{info.brand}</strong>
                  </span>
                )}
                {info?.color && (
                  <span>
                    Màu sắc: <strong className="font-semibold text-ink">{info.color}</strong>
                  </span>
                )}
              </div>
            )}

            {info?.description && (
              <p className="text-sm leading-relaxed text-text-secondary">{info.description}</p>
            )}
          </div>

          {/* Nhóm 2: Giá + Tồn kho + Nút Sắp có (trung tính, disabled) */}
          <div className="space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-2xl font-extrabold tabular-nums text-ink sm:text-3xl">
                {formatCurrencyVND(info?.price)}
              </div>

              {inStock ? (
                <span className="badge-success">
                  <CheckIcon className="size-3.5" />
                  <span>Còn {info?.stockQuantity} sản phẩm</span>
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
              disabled
              title="Chức năng giỏ hàng sắp ra mắt"
              className="btn-coming-soon w-full sm:w-auto sm:min-w-52"
            >
              <ShoppingCartIcon className="size-4" />
              <span>Thêm vào giỏ · Sắp có</span>
            </button>
          </div>
        </div>
      </section>

      {/* Thông số kỹ thuật */}
      <section className="card p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-bold text-ink sm:text-xl">Thông số kỹ thuật</h2>
        {specsEntries.length === 0 ? (
          <p className="text-sm text-text-muted">Chưa có thông số kỹ thuật chi tiết.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <tbody>
                {specsEntries.map(([key, val]) => (
                  <tr key={key} className="border-b border-border last:border-b-0">
                    <th className="w-2/5 py-3 pr-4 font-medium text-text-muted">{key}</th>
                    <td className="py-3 font-medium text-ink">{formatSpecValue(val)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Đánh giá */}
      <section className="card p-6 sm:p-8 space-y-4">
        <h2 className="text-lg font-bold text-ink sm:text-xl">
          Đánh giá sản phẩm ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted/50 p-6 text-center text-sm text-text-muted">
            Chưa có đánh giá nào cho sản phẩm này.
          </div>
        ) : (
          <ul className="space-y-4">
            {reviews.map((rev) => (
              <li key={rev.id} className="border-b border-border pb-4 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-ink">{rev.userFullName}</span>
                  <span className="font-medium text-amber-700" aria-label={`${rev.rating} sao`}>
                    {'★'.repeat(rev.rating)}
                  </span>
                </div>
                {rev.comment && (
                  <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{rev.comment}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
