import { usePartsCatalog } from '../context/StudioContext'
import { formatDong, totalPrice } from '../utils/pcBuild'
import { readBuildCode } from '../utils/savedBuilds'

export function SavedBuildList({ saved, currentCode, onOpen, onRemove }) {
  const { byId, catalog } = usePartsCatalog()
  return (
    <ul className="saved">
      {saved.map((item) => {
        const { build, missing } = readBuildCode(item.code, byId)
        const count = Object.keys(build).length
        return (
          <li key={item.code}>
            <div>
              <h3>{item.name}</h3>
              <p className="muted">
                {catalog.status !== 'ready'
                  ? 'Đang tải...'
                  : `${count} món, ${formatDong(totalPrice(build))}${missing ? `, ${missing} món không còn bán` : ''}`}
              </p>
            </div>
            <div className="saved-side">
              {item.code === currentCode ? (
                <span className="muted">Đang mở</span>
              ) : (
                <button type="button" className="btn btn-line btn-small" disabled={!count} onClick={() => onOpen(build, item)}>
                  Mở<span className="sr-only"> {item.name}</span>
                </button>
              )}
              <button type="button" className="link" onClick={() => onRemove(item.code)}>
                Xóa<span className="sr-only"> {item.name}</span>
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
