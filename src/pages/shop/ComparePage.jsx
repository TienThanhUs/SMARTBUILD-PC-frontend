import { Link, useSearchParams } from 'react-router'
import { XIcon } from '../../components/Icons'
import { PartPicture } from '../../components/PartPicture'
import { usePartsCatalog } from '../../context/StudioContext'
import { compareRows, MAX_COMPARE } from '../../utils/compare'
import { artOf, artUrl } from '../../utils/partArt'
import { SLOT_BY_KEY, formatDong, formatTrieu } from '../../utils/pcBuild'

export function ComparePage() {
  const [params, setParams] = useSearchParams()
  const { catalog, byId, build, update } = usePartsCatalog()

  const found = (params.get('ids') ?? '').split(',').map((id) => byId.get(id)).filter(Boolean)
  const parts = [...new Set(found)].filter((part) => part.slot === found[0].slot).slice(0, MAX_COMPARE)

  if (catalog.status !== 'ready') return <p role="status" className="wrap page">Đang tải...</p>
  if (parts.length < 2) {
    return (
      <div className="wrap page">
        <h1>Chọn ít nhất 2 món để so sánh</h1>
        <div className="actions">
          <Link to={parts[0] ? `/products?category=${parts[0].slot}` : '/products'} className="btn">Chọn linh kiện</Link>
        </div>
      </div>
    )
  }

  const slot = parts[0].slot
  const cheapest = Math.min(...parts.map((part) => part.price))
  const chassis = build.CASE ?? smallestCase(catalog.parts)
  const showRuler = slot === 'GPU' && chassis && parts.every((part) => part.specs.lengthMm)

  const remove = (part) => {
    const left = parts.filter((item) => item !== part)
    update({ compare: left.map((item) => item.id) })
    setParams({ ids: left.map((item) => item.id).join(',') }, { replace: true })
  }

  return (
    <div className="versus">
      <h1 className="wrap">So sánh {SLOT_BY_KEY[slot].name}</h1>
      {showRuler && <LengthRuler cards={parts} chassis={chassis} />}

      <div className="wrap">
        <table>
          <colgroup>
            <col />
            {parts.map((part) => <col key={part.id} />)}
          </colgroup>
          <thead>
            <tr>
              <td />
              {parts.map((part) => (
                <th key={part.id} scope="col">
                  {!showRuler && <PartPicture part={part} />}
                  <Link to={`/products/${part.id}`}>{part.shortName}</Link>
                  <span className="price">{formatDong(part.price)}</span>
                  <span className="versus-do">
                    {part.available ? (
                      <Link to="/build" state={{ tryPart: part.id }} className="btn btn-small">Lắp vào máy</Link>
                    ) : (
                      <span className="bad">Hết hàng</span>
                    )}
                    <button type="button" aria-label={`Bỏ ${part.shortName}`} onClick={() => remove(part)}>
                      <XIcon className="size-4" />
                    </button>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Chênh giá</th>
              {parts.map((part) => (
                <td key={part.id} className={part.price === cheapest ? 'is-best' : ''}>
                  {part.price === cheapest ? 'Rẻ nhất' : `+${formatTrieu(part.price - cheapest)}`}
                </td>
              ))}
            </tr>
            {compareRows(parts).map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.name}</th>
                {row.cells.map((cell, index) => (
                  <td key={parts[index].id} className={cell.best ? 'is-best' : ''}>
                    {cell.text}
                    {cell.bar !== null && <i style={{ width: `${cell.bar * 0.8}%` }} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const smallestCase = (parts) =>
  parts
    .filter((part) => part.slot === 'CASE' && part.specs.maxGpuLengthMm)
    .sort((a, b) => a.specs.maxGpuLengthMm - b.specs.maxGpuLengthMm)[0]

function LengthRuler({ cards, chassis }) {
  const room = chassis.specs.maxGpuLengthMm
  if (!room) return null
  const end = Math.max(room, ...cards.map((card) => card.specs.lengthMm)) + 30
  const percent = (mm) => `${(mm / end) * 100}%`

  return (
    <div className="versus-bay">
      <div className="wrap">
        <div className="versus-ruler">
          <div className="versus-room" style={{ left: percent(room) }}>
            <span title={chassis.shortName}>Lòng case {room} mm</span>
          </div>
          {cards.map((card) => {
            const length = card.specs.lengthMm
            return (
              <div key={card.id} className="versus-card">
                <img src={artUrl(`${artOf(card)}_flat`)} alt="" style={{ width: percent(length) }} />
                <p>
                  <b>{(card.specs.chipset ?? card.shortName).replace('GeForce ', '')}</b>
                  {length} mm
                  {length > room && <span className="bad">Dài hơn case {length - room} mm</span>}
                </p>
              </div>
            )
          })}
          <div className="ruler-scale" aria-hidden="true">
            {Array.from({ length: Math.floor(end / 10) + 1 }, (_, index) => (
              <i key={index} className={index % 10 ? '' : 'is-long'} style={{ left: percent(index * 10) }} />
            ))}
            {[0, 100, 200, 300, 400].filter((mm) => mm < end).map((mm) => (
              <span key={mm} style={{ left: percent(mm) }}>{mm || '0 mm'}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
