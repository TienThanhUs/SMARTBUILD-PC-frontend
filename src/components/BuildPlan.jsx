import { SLOTS, formatTrieu } from '../utils/pcBuild'
import { PartPicture } from './PartPicture'

// Dải 8 món, thanh tiền và thanh nguồn ở trang Tự ráp.
export function BuildPlan({ build, active, skipped, spent, budget, onPick }) {
  const limit = budget * 1e6
  const need = build.GPU?.specs.recommendedPsuWattage
  const watts = build.PSU?.specs.wattage
  const scale = Math.max(need ?? 0, watts ?? 0, 1) * 1.15
  const weak = Boolean(need && watts && watts < need)

  return (
    <div className="plan">
      <ol>
        {SLOTS.map((slot) => {
          const part = build[slot.key]
          const state = slot.key === active ? 'is-now' : part ? 'is-done' : skipped.includes(slot.key) ? 'is-skipped' : ''
          return (
            <li key={slot.key} className={state}>
              <button type="button" aria-current={slot.key === active ? 'step' : undefined} onClick={() => onPick(slot.key)}>
                <span className="plan-cell" aria-hidden="true">{part ? <PartPicture part={part} /> : '+'}</span>
                {slot.name}
                <span className="sr-only">{part ? `, đã chọn ${part.shortName}` : ', chưa chọn'}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="gauges">
        <div className={spent > limit ? 'is-over' : ''}>
          <p>Tiền <b>{spent > limit ? `Vượt ${formatTrieu(spent - limit)}` : `Còn ${formatTrieu(limit - spent)}`}</b></p>
          <div className="gauge"><i style={{ width: `${Math.min(100, (spent / limit) * 100)}%` }} /></div>
        </div>
        {(need || watts) && (
          <div className={weak ? 'is-over' : ''}>
            <p>
              Nguồn
              <b>{watts ? `${watts} W` : ''}{watts && need ? ' / ' : ''}{need ? `cần ${need} W` : ''}</b>
            </p>
            <div className="gauge">
              {watts && <i style={{ width: `${(watts / scale) * 100}%` }} />}
              {need && <em style={{ left: `${(need / scale) * 100}%` }} />}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
