import { Link } from 'react-router'
import { SLOTS, formatDong } from '../utils/pcBuild'

// Danh sách món của một máy. Rê chuột hoặc focus vào dòng nào thì món đó sáng lên trong thùng 3D.
export function PartRows({ build, focus, onFocus }) {
  return (
    <ul className="rows" onPointerLeave={() => onFocus?.(null)}>
      {SLOTS.map((slot) => {
        const part = build[slot.key]
        if (!part) return null
        return (
          <li key={slot.key}>
            <Link
              to={`/products/${part.id}`}
              className={focus === slot.key ? 'is-hot' : ''}
              onPointerEnter={() => onFocus?.(slot.key)}
              onFocus={() => onFocus?.(slot.key)}
              onBlur={() => onFocus?.(null)}
            >
              <span>{slot.name}</span>
              <span>{part.shortName}</span>
              <span>{formatDong(part.price)}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
