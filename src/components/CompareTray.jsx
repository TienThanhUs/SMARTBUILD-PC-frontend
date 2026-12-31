import { Link } from 'react-router'
import { XIcon } from './Icons'
import { PartPicture } from './PartPicture'

export function CompareTray({ parts, onRemove }) {
  if (!parts.length) return null
  return (
    <div className="tray" role="region" aria-label="So sánh">
      <ul>
        {parts.map((part) => (
          <li key={part.id}>
            <PartPicture part={part} />
            <span>{part.shortName}</span>
            <button type="button" aria-label={`Bỏ ${part.shortName}`} onClick={() => onRemove(part)}>
              <XIcon className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      {parts.length > 1 ? (
        <Link to={`/compare?ids=${parts.map((part) => part.id).join(',')}`} className="btn">So sánh</Link>
      ) : (
        <button type="button" className="btn" disabled>Chọn thêm 1 món</button>
      )}
    </div>
  )
}
