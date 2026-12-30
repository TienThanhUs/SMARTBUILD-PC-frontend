import { Outlet } from 'react-router'
import { Logo } from '../components/Logo'
import { PcStage } from '../components/PcStage'
import { SAMPLE_BUILD } from '../data/sampleBuild'

const STAGE_OPTIONS = { sway: true, fit: 0.98 }

export function AuthLayout() {
  return (
    <div className="sb">
      <header className="top">
        <Logo />
      </header>
      <main className="gate">
        <div className="gate-stage">
          <PcStage build={SAMPLE_BUILD} alt="Thùng máy kính đã lên đèn" options={STAGE_OPTIONS} />
        </div>
        <div className="gate-form">
          <div>
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}
