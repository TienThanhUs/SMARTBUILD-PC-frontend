// Hàm thuần cho phần đánh giá. Không import gì để chạy được bằng `node --test`.

export const RATING_LABELS = ['Rất tệ', 'Chưa ổn', 'Tạm được', 'Hài lòng', 'Rất hài lòng']

export function normalizeReviews(data) {
  const result = data?.data ?? data
  const list = [result, result?.content, result?.items, result?.reviews].find(Array.isArray) ?? []
  const sum = list.reduce((total, review) => total + Number(review.rating || 0), 0)
  const total = Number(result?.totalReviews ?? result?.totalElements ?? list.length)
  return { list, total, average: Number(result?.averageRating ?? (list.length ? sum / list.length : 0)) }
}

// Số đánh giá ở từng mức sao, từ 5 xuống 1.
export const countByStar = (list) =>
  [5, 4, 3, 2, 1].map((star) => ({ star, count: list.filter((review) => Math.round(review.rating) === star).length }))
