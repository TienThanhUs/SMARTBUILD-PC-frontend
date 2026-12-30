import { LOOK_GROUPS } from '../data/looks'
import { useStudio } from '../context/StudioContext'
import { modelConfig } from '../utils/partArt'

// Chọn màu vỏ, đèn, dây. Chưa chọn thì nút của phối màu mặc định theo case đang hiện sẽ sáng.
export function LookSwatches({ build }) {
  const { look, update } = useStudio()
  const { mix } = modelConfig(build)

  return (
    <div className="looks">
      {LOOK_GROUPS.map((group) => {
        const active = group.options[look[group.key]] ? look[group.key] : mix[group.key]
        return (
          <div key={group.key} role="group" aria-label={`Màu ${group.label.toLowerCase()}`}>
            <span>{group.label}</span>
            {Object.entries(group.options).map(([key, option]) => (
              <button
                key={key}
                type="button"
                title={option.label}
                aria-label={`${group.label} ${option.label}`}
                aria-pressed={active === key}
                onClick={() => update((current) => ({ look: { ...current.look, [group.key]: key } }))}
              >
                <i style={{ background: option.css }} />
              </button>
            ))}
          </div>
        )
      })}
    </div>
  )
}
