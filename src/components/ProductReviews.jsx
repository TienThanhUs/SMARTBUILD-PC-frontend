import { useState } from 'react'
import { orderApi } from '../api/orders'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../context/ToastContext'
import { countByStar } from '../utils/reviews'
import { ConfirmDialog } from './ConfirmDialog'
import { FormError } from './FormError'
import { ReviewForm } from './ReviewForm'
import { Stars } from './Stars'

export function ProductReviews({ productId, reviews, onChanged }) {
  const { user } = useAuth()
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { list, total, average } = reviews
  const myId = user?.id ?? user?.userId

  if (!list.length) {
    return <p className="lead mt-3">Chưa có đánh giá. Bạn có thể đánh giá sau khi nhận hàng, ở trang đơn hàng.</p>
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await orderApi.deleteProductReview(productId, deleting)
      toast('Đã xóa đánh giá.')
      onChanged()
    } catch (err) {
      setError(err.data?.message ?? err.message ?? 'Không thể xóa đánh giá.')
    } finally {
      setBusy(false)
      setDeleting(null)
    }
  }

  return (
    <div className="rating">
      <div className="rating-sum">
        <p><b>{average.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</b> trên 5</p>
        <Stars value={average} />
        <p className="muted">{total} đánh giá</p>
        {/* Chỉ vẽ khi đã tải đủ, để số đếm từng mức khớp với tổng. */}
        {total === list.length && (
          <ul>
            {countByStar(list).map(({ star, count }) => (
              <li key={star}>
                <span>{star} sao</span>
                <i><em style={{ width: `${(count / total) * 100}%` }} /></i>
                <span>{count}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <FormError message={error} />
        <ul className="reviews">
          {list.map((review) => (
            <li key={review.id}>
              <h3>{review.userFullName || 'Khách hàng'}</h3>
              {editing === review.id ? (
                <ReviewForm
                  productId={productId}
                  review={review}
                  name="sản phẩm"
                  onSaved={() => {
                    setEditing(null)
                    toast('Đã lưu đánh giá.')
                    onChanged()
                  }}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <>
                  <p className="muted">
                    <Stars value={Number(review.rating) || 0} />
                    {review.createdAt && <> {new Date(review.createdAt).toLocaleDateString('vi-VN')}</>}
                  </p>
                  {review.comment && <p>{review.comment}</p>}
                  {myId !== undefined && review.userId === myId && (
                    <p className="review-tools">
                      <button type="button" className="link" onClick={() => setEditing(review.id)}>Sửa</button>
                      <button type="button" className="link" onClick={() => setDeleting(review.id)}>Xóa</button>
                    </p>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
      <ConfirmDialog
        open={deleting !== null}
        title="Xóa đánh giá?"
        message="Đánh giá của bạn sẽ mất khỏi trang này."
        confirmLabel="Xóa"
        busy={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
