import { LIGHTS } from '../data/looks'
import { useStudio } from '../context/StudioContext'
import { modelConfig } from '../utils/partArt'

function Tile({ image, pressed, onClick, icon, children }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} style={{ '--tile': `url(/pc/${image}.webp)` }}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>
      <span>{children}</span>
    </button>
  )
}

// Ba nút dưới thùng máy, mỗi nút là một khung hình cho thấy trước kết quả.
export function StageTools({ build, exploded, onPlay, onExplode }) {
  const { look, dark, update } = useStudio()
  const light = LIGHTS[look.light] ?? LIGHTS[modelConfig(build).mix.light]

  return (
    <div
      className="tools"
      role="group"
      aria-label="Điều khiển thùng máy"
      style={{ '--led-1': light.colors[0], '--led-2': light.colors[1] }}
    >
      <Tile image="nut-rap" onClick={onPlay} icon={<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />}>
        Xem ráp máy
      </Tile>
      <Tile
        image="nut-roi"
        pressed={exploded}
        onClick={() => onExplode(!exploded)}
        icon={
          <path d="M9 9 3.5 3.5M3.5 8V3.5H8M15 9l5.5-5.5M16 3.5h4.5V8M9 15l-5.5 5.5M3.5 16v4.5H8M15 15l5.5 5.5M16 20.5h4.5V16" />
        }
      >
        {exploded ? 'Ráp lại' : 'Tách rời'}
      </Tile>
      <Tile
        image="nut-toi"
        pressed={dark}
        onClick={() => update({ dark: !dark })}
        icon={
          <path d="M9 17.5h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1h6c0-.4.1-.8.5-1.1A6 6 0 0 0 12 3z" />
        }
      >
        {dark ? 'Bật đèn phòng' : 'Tắt đèn phòng'}
      </Tile>
    </div>
  )
}
