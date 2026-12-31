import { useEffect, useState } from 'react'
import { formatTrieu } from '../utils/pcBuild'
import { priceBars } from '../utils/priceBars'

const MILLION = 1e6

// `min`, `max` tính bằng đồng, '' là không giới hạn. Chỉ báo onChange khi ngừng kéo.
export function PriceRange({ prices, min, max, onChange }) {
  const [draft, setDraft] = useState(null)

  useEffect(() => {
    if (!draft) return
    const timer = setTimeout(() => {
      onChange(draft)
      setDraft(null)
    }, 300)
    return () => clearTimeout(timer)
  }, [draft, onChange])

  if (!prices.length) return null
  const top = Math.max(1, Math.ceil(Math.max(...prices) / MILLION))
  const current = draft ?? { min, max }
  const high = current.max === '' ? top : Math.min(top, Number(current.max) / MILLION)
  const low = Math.min(high, Number(current.min || 0) / MILLION)

  const moveLow = (event) => {
    const value = Math.min(Number(event.target.value), high)
    setDraft({ ...current, min: value > 0 ? value * MILLION : '' })
  }
  const moveHigh = (event) => {
    const value = Math.max(Number(event.target.value), low)
    setDraft({ ...current, max: value < top ? value * MILLION : '' })
  }

  return (
    <div className="price-range" role="group" aria-label="Khoảng giá">
      <p className="field-name">Giá</p>
      <div className="price-plot">
        <div className="price-bars" aria-hidden="true">
          {priceBars(prices, top * MILLION).map((bar) => (
            <i
              key={bar.from}
              className={bar.to > low * MILLION && bar.from < high * MILLION ? 'is-on' : ''}
              style={{ height: `${bar.height}%` }}
            />
          ))}
        </div>
        <input
          type="range" min="0" max={top} step="0.5" value={low} onChange={moveLow}
          className={low > top / 2 ? 'is-top' : ''}
          aria-label="Giá từ" aria-valuetext={formatTrieu(low * MILLION)}
        />
        <input
          type="range" min="0" max={top} step="0.5" value={high} onChange={moveHigh}
          aria-label="Giá đến" aria-valuetext={formatTrieu(high * MILLION)}
        />
      </div>
      <p className="price-ends">
        <span>{formatTrieu(low * MILLION)}</span>
        <span>{formatTrieu(high * MILLION)}</span>
      </p>
    </div>
  )
}
