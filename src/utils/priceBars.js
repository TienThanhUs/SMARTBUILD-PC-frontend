const BARS = 18

// Chia khoảng 0..top thành 18 cột, height (%) theo số món trong cột.
export function priceBars(prices, top) {
  const step = top / BARS
  const counts = Array(BARS).fill(0)
  for (const price of prices) counts[Math.min(BARS - 1, Math.max(0, Math.ceil(price / step) - 1))] += 1
  const peak = Math.max(1, ...counts)
  return counts.map((count, index) => ({
    from: index * step,
    to: (index + 1) * step,
    height: count ? 12 + (88 * count) / peak : 0,
  }))
}
