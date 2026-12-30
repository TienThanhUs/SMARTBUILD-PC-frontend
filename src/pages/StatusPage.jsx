import { Link } from 'react-router'
import { PcStage } from '../components/PcStage'
import { SAMPLE_BUILD } from '../data/sampleBuild'

const OPTIONS = { yaw: 0.72, sway: true, fit: 0.9 }

export function StatusPage({ code, title, text }) {
  return (
    <div className="wrap page status-page">
      <div>
        <h1>{title}</h1>
        <p className="lead">{text} Mã lỗi {code}.</p>
        <div className="actions">
          <Link to="/" className="btn">Về trang chủ</Link>
          <Link to="/products" className="btn btn-line">Xem linh kiện</Link>
        </div>
      </div>
      <PcStage build={SAMPLE_BUILD} startAt={0} poster="st0" alt="Thùng máy trống" options={OPTIONS} />
    </div>
  )
}
