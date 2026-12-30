import { Link } from 'react-router'
import { useStudio } from '../context/StudioContext'
import { PURPOSES } from '../utils/pcBuild'

const MODES = [
  {
    to: '/ai-builder',
    title: 'Máy ráp sẵn',
    text: 'Đã phối đủ 8 món, chọn là xong',
    icon: 'M6 3h12v18H6zM9 6.5h6M9 9.5h6M12 17h.01',
  },
  {
    to: '/build',
    title: 'Tự ráp từng món',
    text: 'Chọn từng bộ phận, chỉ vài món cũng được',
    icon: 'M4 4h7v7H4zM13 13h7v7h-7zM16.5 4v7M13 7.5h7M4 16.5h7',
  },
]

// Đầu trang chung của hai cách ráp máy: hai nút lớn để đổi cách, và nhu cầu sử dụng.
export function BuilderHeader({ current }) {
  const { purpose, update } = useStudio()

  return (
    <section className="ask">
      <nav className="modes" aria-label="Cách ráp máy">
        {MODES.map((mode) => (
          <Link key={mode.to} to={mode.to} aria-current={mode.to === current ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={mode.icon} /></svg>
            <span>
              <b>{mode.title}</b>
              <small>{mode.text}</small>
            </span>
          </Link>
        ))}
      </nav>
      <div className="ask-row">
        <h1>Bạn cần máy để làm gì?</h1>
        <div className="seg" role="group" aria-label="Nhu cầu">
          {Object.entries(PURPOSES).map(([key, item]) => (
            <button key={key} type="button" aria-pressed={purpose === key} onClick={() => update({ purpose: key })}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
