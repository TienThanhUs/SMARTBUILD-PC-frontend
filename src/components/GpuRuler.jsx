import { useState } from 'react'
import { artOf, artUrl } from '../utils/partArt'

const RULER_MM = 460
const percent = (mm) => `${(mm / RULER_MM) * 100}%`

// Đo thử VGA có vừa lòng case không. Ảnh VGA co giãn theo chiều dài thật.
export function GpuRuler({ gpus, cases }) {
  const cards = gpus.filter((part) => part.specs.lengthMm).sort((a, b) => a.specs.lengthMm - b.specs.lengthMm)
  const chassis = cases.filter((part) => part.specs.maxGpuLengthMm)
  const [cardId, setCardId] = useState(null)
  const [caseId, setCaseId] = useState(null)
  if (!cards.length || !chassis.length) return null

  const card = cards.find((part) => String(part.id) === cardId) ?? cards[0]
  const room = chassis.find((part) => String(part.id) === caseId) ?? chassis[0]
  const length = card.specs.lengthMm
  const max = room.specs.maxGpuLengthMm
  const fits = length <= max
  const roomy = max / RULER_MM < 0.8

  return (
    <div className="ruler">
      <div className="ruler-bay">
        <div className="ruler-room" style={{ width: percent(max) }} />
        <img src={artUrl(`${artOf(card)}_flat`)} alt={card.shortName} style={{ width: percent(length) }} />
        <p
          className="ruler-cap"
          style={roomy ? { left: percent(max + 6) } : { right: `calc(100% - ${percent(max - 6)})`, textAlign: 'right' }}
        >
          Lòng case
          <br />
          {max} mm
        </p>
      </div>
      <div className="ruler-scale" aria-hidden="true">
        <div className={`ruler-mark ${fits ? '' : 'is-over'}`} style={{ width: percent(length) }} />
        {Array.from({ length: RULER_MM / 10 + 1 }, (_, index) => (
          <i key={index} className={index % 10 ? '' : 'is-long'} style={{ left: percent(index * 10) }} />
        ))}
        {[0, 100, 200, 300, 400].map((mm) => (
          <span key={mm} style={{ left: percent(mm) }}>{mm ? mm : '0 mm'}</span>
        ))}
      </div>
      <div className="ruler-pick">
        <div className="field">
          <label htmlFor="ruler-gpu">VGA</label>
          <select id="ruler-gpu" value={String(card.id)} onChange={(event) => setCardId(event.target.value)}>
            {cards.map((part) => (
              <option key={part.id} value={String(part.id)}>
                {(part.specs.chipset ?? part.shortName).replace('GeForce ', '')}, {part.specs.lengthMm} mm
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ruler-case">Case</label>
          <select id="ruler-case" value={String(room.id)} onChange={(event) => setCaseId(event.target.value)}>
            {chassis.map((part) => (
              <option key={part.id} value={String(part.id)}>{part.shortName}</option>
            ))}
          </select>
        </div>
        <p role="status" className={fits ? 'good' : 'bad'}>
          {fits
            ? `Vừa. Card dài ${length} mm, còn dư ${max - length} mm.`
            : `Không vừa. Card dài ${length} mm, vượt ${length - max} mm.`}
        </p>
      </div>
    </div>
  )
}
