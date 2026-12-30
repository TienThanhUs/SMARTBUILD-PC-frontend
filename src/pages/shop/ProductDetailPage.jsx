import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { catalogApi } from '../../api/catalog'
import { FormError } from '../../components/FormError'
import { PartPicture } from '../../components/PartPicture'
import { PcStage } from '../../components/PcStage'
import { ProductCard } from '../../components/ProductCard'
import { usePartsCatalog } from '../../context/StudioContext'
import { useToast } from '../../context/ToastContext'
import { SAMPLE_BUILD } from '../../data/sampleBuild'
import { useBuyParts } from '../../hooks/useBuyParts'
import { normalizeProduct } from '../../types/store'
import { isDemoId, toPart } from '../../utils/part'
import { SLOT_BY_KEY, conflictsOf, errorsOf, formatDong } from '../../utils/pcBuild'
import { specRows } from '../../utils/specLabels'

// Món cần chọn cùng với món đang xem: xem CPU thì gợi ý mainboard, xem VGA thì gợi ý case...
const MATE_OF = { CPU: 'MAINBOARD', MAINBOARD: 'CPU', RAM: 'MAINBOARD', GPU: 'CASE', CASE: 'GPU', PSU: 'GPU', COOLER: 'CPU' }
const RATING_LABELS = ['Rất tệ', 'Chưa ổn', 'Tạm được', 'Hài lòng', 'Rất hài lòng']

const soloOptions = (slot) => ({
  solo: slot,
  yaw: slot === 'CASE' ? 0.72 : 0.38,
  pitch: slot === 'CPU' || slot === 'PSU' ? 0.62 : 0.26,
  fit: 0.86,
  spin: slot !== 'CASE',
})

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
  const { byId, build, picker, catalog } = usePartsCatalog()
  const { buy, buying, error: buyError } = useBuyParts()
  const toast = useToast()
  const stageRef = useRef(null)

  const [status, setStatus] = useState('loading')
  const [detail, setDetail] = useState(null)
  const [reviews, setReviews] = useState([])
  const [reviewsStatus, setReviewsStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reviewsError, setReviewsError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [view, setView] = useState('solo')

  // Đổi sản phẩm hoặc bấm "Thử lại" thì đưa trang về trạng thái đang tải ngay khi render,
  // effect bên dưới chỉ lo gọi API.
  const loadKey = `${id}:${reloadCount}`
  const [prevLoadKey, setPrevLoadKey] = useState(loadKey)
  if (prevLoadKey !== loadKey) {
    setPrevLoadKey(loadKey)
    setStatus('loading')
    setView('solo')
    setDetail(null)
    setError('')
    setReviews([])
    setReviewsStatus('loading')
    setReviewsError('')
  }

  // Món mẫu (backend chưa chạy) không có trên máy chủ, lấy thẳng từ danh sách linh kiện đã tải.
  const demo = isDemoId(id)
  if (demo && status === 'loading' && catalog.status === 'ready') {
    const part = byId.get(id)
    if (part) setDetail({ productInfo: normalizeProduct(part.product), specs: part.specs })
    else setError('Không tìm thấy linh kiện này.')
    setStatus(part ? 'success' : 'error')
    setReviewsStatus('success')
  }

  useEffect(() => {
    if (demo) return
    let active = true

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
  }, [id, demo, reloadCount])

  const handleRetry = useCallback(() => {
    setReloadCount((count) => count + 1)
  }, [])

  const handleAddToCart = async () => {
    if (await buy([{ id: info.id }])) toast('Đã thêm sản phẩm vào giỏ hàng.')
  }

  const info = detail?.productInfo
  const specs = detail?.specs
  const part = useMemo(() => {
    if (!info) return null
    const known = byId.get(String(info.id))
    const found = toPart({ ...info, specs })
    return found && { ...found, specs: { ...known?.specs, ...found.specs } }
  }, [info, specs, byId])
  // Món đang xem nằm trong máy đang ráp; máy còn thiếu món nào thì lấy máy minh họa cho đủ.
  const stageBuild = useMemo(() => part && { ...SAMPLE_BUILD, ...build, [part.slot]: part }, [part, build])
  const stageOptions = useMemo(() => part && soloOptions(part.slot), [part])
  const mates = useMemo(() => {
    const slot = MATE_OF[part?.slot]
    if (!slot) return []
    return picker.bySlot[slot].filter((mate) => !errorsOf({ [part.slot]: part, [slot]: mate }).length)
  }, [part, picker])

  if (status === 'loading') {
    return (
      <div className="item animate-pulse" aria-busy="true">
        <div className="item-stage" />
        <div className="item-info">
          <p role="status">Đang tải linh kiện...</p>
          <div className="h-7 w-3/4 rounded bg-surface-muted" />
          <div className="h-8 w-44 rounded bg-surface-muted" />
          <div className="h-12 w-56 rounded bg-surface-muted" />
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="wrap page">
        <h1>Chưa mở được linh kiện này</h1>
        <FormError message={error} className="my-5 max-w-xl" />
        <div className="actions">
          <button type="button" onClick={handleRetry} className="btn">Thử lại</button>
          <Link to="/products" className="btn btn-line">Về danh sách linh kiện</Link>
        </div>
      </div>
    )
  }

  const stockQuantity = Number(info.stockQuantity ?? 0)
  const canAddToCart = !demo && info.status === 'ACTIVE' && stockQuantity > 0
  const stockText = demo ? 'Món mẫu, chưa bán' : info.status === 'DISCONTINUED' ? 'Ngừng kinh doanh' : canAddToCart ? `Còn ${stockQuantity} sản phẩm` : 'Hết hàng'
  const rows = specRows(part?.specs ?? specs)
  const categoryName = SLOT_BY_KEY[part?.slot]?.long ?? info.categoryName ?? 'Linh kiện'

  const inBuild = part && build[part.slot]?.id === part.id
  const comparable = part && Object.keys(build).some((slot) => slot !== part.slot)
  const problems = comparable && !inBuild ? conflictsOf(part, build) : []

  const changeView = (next) => {
    setView(next)
    stageRef.current?.setSolo(part.slot, next === 'inside')
  }

  return (
    <>
      <div className="item">
        <div className="item-stage">
          {part ? (
            <>
              <PcStage
                key={part.id}
                ref={stageRef}
                build={stageBuild}
                alt={`Hình minh họa ${categoryName.toLowerCase()}`}
                poster={<PartPicture part={part} alt="" lazy={false} />}
                options={stageOptions}
              />
              <div className="seg" role="group" aria-label="Cách xem">
                <button type="button" aria-pressed={view === 'solo'} onClick={() => changeView('solo')}>Xem riêng</button>
                <button type="button" aria-pressed={view === 'inside'} onClick={() => changeView('inside')}>Trong máy</button>
              </div>
            </>
          ) : (
            info.imageUrl && <img src={info.imageUrl} alt={info.name} className="size-full object-contain" />
          )}
        </div>

        <div className="item-info">
          <Link
            to={info.categoryCode ? `/products?category=${encodeURIComponent(info.categoryCode)}` : '/products'}
            className="link"
          >
            {categoryName}
          </Link>
          <h1>{info.name}</h1>
          <div>
            <p className="price">{formatDong(info.price)}</p>
            <p className={canAddToCart ? 'muted' : 'bad'}>{stockText}</p>
          </div>
          {info.description && <p>{info.description}</p>}

          {inBuild && <p className="good">Đang có trong máy bạn đang ráp</p>}
          {comparable && !inBuild && !problems.length && <p className="good">Lắp được vào máy bạn đang ráp</p>}
          {problems.length > 0 && (
            <p className="bad">Không hợp máy đang ráp. {problems.map((problem) => problem.detail).join('. ')}.</p>
          )}

          <div className="actions">
            <button type="button" className="btn" onClick={handleAddToCart} disabled={!canAddToCart || buying}>
              {buying ? 'Đang thêm...' : canAddToCart ? 'Thêm vào giỏ' : 'Không thể mua'}
            </button>
            {inBuild && <Link to="/build" className="btn btn-line">Xem máy đang ráp</Link>}
            {part && !inBuild && canAddToCart && (
              <Link to="/build" state={{ tryPart: part.id }} className="btn btn-line">Dùng cho máy đang ráp</Link>
            )}
          </div>
          <FormError message={buyError} />

          <h2 className="sr-only">Thông số kỹ thuật</h2>
          <dl className="specs">
            {[...(info.brand ? [['Thương hiệu', info.brand]] : []), ...(info.color ? [['Màu sắc', info.color]] : []), ...rows].map(
              ([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ),
            )}
          </dl>
          {rows.length === 0 && <p className="muted">Chưa có thông số chi tiết cho món này.</p>}
        </div>
      </div>

      <section className="wrap section">
        <h2>Đánh giá{reviews.length > 0 && ` (${reviews.length})`}</h2>
        {reviewsStatus === 'loading' && <p className="muted mt-3">Đang tải đánh giá...</p>}
        {reviewsStatus === 'error' && <FormError message={reviewsError} className="mt-4 max-w-xl" />}
        {reviewsStatus === 'success' && reviews.length === 0 && (
          <p className="lead mt-3">Chưa có đánh giá. Bạn có thể đánh giá sau khi nhận hàng, ở trang đơn hàng.</p>
        )}
        {reviews.length > 0 && (
          <ul className="reviews">
            {reviews.map((review, index) => {
              const rating = Math.max(0, Math.min(5, Math.round(Number(review.rating) || 0)))
              return (
                <li key={review.id ?? index}>
                  <h3>{review.userFullName || review.user?.fullName || 'Khách hàng'}</h3>
                  {rating > 0 && <p className="muted">{RATING_LABELS[rating - 1]}, {rating} trên 5 sao</p>}
                  {review.comment && <p>{review.comment}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {mates.length > 0 && (
        <section className="wrap pb-16">
          <h2>{mates.length} {SLOT_BY_KEY[MATE_OF[part.slot]].name} lắp được với món này</h2>
          <div className="mates" tabIndex={0} role="group" aria-label="Các món lắp được">
            {mates.map((mate) => <ProductCard key={mate.id} product={mate.product} />)}
          </div>
        </section>
      )}
    </>
  )
}
