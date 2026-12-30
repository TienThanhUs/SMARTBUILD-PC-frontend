import { useEffect, useRef } from 'react'
import { conflictsOf, formatDong, specLine } from '../utils/pcBuild'
import { PartPicture } from './PartPicture'

// Tất cả món của một loại: món lắp được ở trên, món không hợp ở dưới kèm lý do.
export function SwapDialog({ slot, parts, build, onPick, onClose }) {
  const dialogRef = useRef(null)
  const current = build[slot.key]

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const rows = parts.map((part) => ({ part, problems: conflictsOf(part, build) }))
  const fitting = rows.filter((row) => !row.problems.length)
  const others = rows.filter((row) => row.problems.length)

  const priceText = (part) => {
    if (!current || part.id === current.id) return formatDong(part.price)
    const gap = part.price - current.price
    return `${gap > 0 ? '+' : gap < 0 ? '−' : ''}${formatDong(Math.abs(gap))}`
  }

  const renderRow = ({ part, problems }) => (
    <li key={part.id} className={`option ${problems.length ? 'is-off' : ''}`}>
      <PartPicture part={part} />
      <div>
        <h3>{part.shortName}</h3>
        <p>{specLine(part)}</p>
        {problems.length > 0 && <p className="bad">{problems.map((item) => item.detail).join('. ')}</p>}
      </div>
      <div className="option-side">
        <b>{priceText(part)}</b>
        {part.id === current?.id ? (
          <span>Đang dùng</span>
        ) : (
          <button type="button" className={`btn btn-small ${problems.length ? 'btn-line' : ''}`} onClick={() => onPick(part)}>
            {problems.length ? 'Lắp thử' : 'Lắp'}
            <span className="sr-only"> {part.shortName}</span>
          </button>
        )}
      </div>
    </li>
  )

  return (
    <dialog
      ref={dialogRef}
      className="swap"
      aria-labelledby="swap-title"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="swap-head">
        <h2 id="swap-title">{current ? 'Đổi' : 'Chọn'} {slot.name}</h2>
        <button type="button" className="link" onClick={onClose}>Đóng</button>
      </div>
      <ul>{fitting.map(renderRow)}</ul>
      {others.length > 0 && (
        <>
          <h3>Không hợp với các món đã chọn</h3>
          <ul>{others.map(renderRow)}</ul>
        </>
      )}
    </dialog>
  )
}
