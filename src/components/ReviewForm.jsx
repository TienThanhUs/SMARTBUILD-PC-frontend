import { useId, useState } from 'react'
import { orderApi } from '../api/orders'
import { RATING_LABELS } from '../utils/reviews'
import { FormError } from './FormError'
import { StarIcon } from './Stars'

// Viết đánh giá mới (cần `orderId`) hoặc sửa đánh giá cũ (`review`).
export function ReviewForm({ productId, orderId, review, name, onSaved, onCancel }) {
  const id = useId()
  const [rating, setRating] = useState(review?.rating ?? 5)
  const [comment, setComment] = useState(review?.comment ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = { rating, comment: comment.trim() }
    try {
      const saved = review
        ? await orderApi.updateProductReview(productId, review.id, body)
        : await orderApi.createProductReview(productId, { orderId, ...body })
      onSaved({ ...review, ...saved, ...body })
    } catch (err) {
      setError(err.data?.message ?? err.message ?? 'Không thể gửi đánh giá. Vui lòng thử lại.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="review-form" aria-label={`Đánh giá ${name}`}>
      <fieldset className="stars">
        <legend className="sr-only">Số sao</legend>
        {[1, 2, 3, 4, 5].map((star) => (
          <label key={star} className={star <= rating ? 'is-on' : ''}>
            <input
              type="radio"
              name={`${id}-rating`}
              value={star}
              className="sr-only"
              aria-label={`${star} sao`}
              checked={rating === star}
              onChange={() => setRating(star)}
            />
            <StarIcon />
          </label>
        ))}
        <b aria-hidden="true">{RATING_LABELS[rating - 1]}</b>
      </fieldset>
      <div className="field">
        <label htmlFor={`${id}-comment`}>Nhận xét</label>
        <textarea
          id={`${id}-comment`}
          required
          maxLength={1000}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Món này chạy thế nào, có ồn hay nóng không?"
        />
      </div>
      <FormError message={error} />
      <div className="actions">
        <button type="submit" className="btn btn-small" disabled={busy || !comment.trim()}>
          {busy ? 'Đang gửi...' : review ? 'Lưu đánh giá' : 'Gửi đánh giá'}
        </button>
        <button type="button" className="link" disabled={busy} onClick={onCancel}>{review ? 'Hủy' : 'Để sau'}</button>
      </div>
    </form>
  )
}
