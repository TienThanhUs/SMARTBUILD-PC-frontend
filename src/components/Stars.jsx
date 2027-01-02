const STAR = 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z'

export const StarIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>

// Hàng sao chỉ để xem. `value` có thể lẻ, ví dụ 4,3.
export function Stars({ value }) {
  const row = [1, 2, 3, 4, 5].map((star) => <StarIcon key={star} />)
  return (
    <span className="star-row" role="img" aria-label={`${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} trên 5 sao`}>
      <span>{row}</span>
      <span className="is-on" style={{ width: `${(Math.min(5, Math.max(0, value)) / 5) * 100}%` }}>{row}</span>
    </span>
  )
}
