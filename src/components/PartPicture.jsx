import { cpuEngraving, artOf, artUrl, pictureOf } from '../utils/partArt'

// Hình của một linh kiện. CPU dùng hình dựng thì khắc thêm tên chip lên nắp.
export function PartPicture({ part, alt = '', className = '', lazy = true }) {
  const src = pictureOf(part)
  const drawn = artUrl(artOf(part))
  const engraved = part.slot === 'CPU' && src === drawn

  return (
    <span className={`part-pic ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={lazy ? 'lazy' : undefined}
        onError={(event) => {
          if (!event.currentTarget.src.endsWith(drawn)) event.currentTarget.src = drawn
        }}
      />
      {engraved && (
        <svg viewBox="0 0 800 676" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <text
            textAnchor="middle"
            fontSize={artOf(part) === 'cpu_intel' ? 46 : 42}
            transform="matrix(.95 .27 -.5 .78 400 345)"
          >
            {cpuEngraving(part.shortName)}
          </text>
        </svg>
      )}
    </span>
  )
}
