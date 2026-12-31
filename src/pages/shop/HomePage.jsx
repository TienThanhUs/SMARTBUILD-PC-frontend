import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FormError } from '../../components/FormError'
import { LookSwatches } from '../../components/LookSwatches'
import { PartRows } from '../../components/PartRows'
import { PcStage } from '../../components/PcStage'
import { StageTools } from '../../components/StageTools'
import { useToast } from '../../context/ToastContext'
import { usePartsCatalog } from '../../context/StudioContext'
import { BUDGET_LEVELS, DEFAULT_LEVEL, READY_SETS } from '../../data/presets'
import { SAMPLE_BUILD } from '../../data/sampleBuild'
import { useBuyParts } from '../../hooks/useBuyParts'
import { artUrl, posterOf } from '../../utils/partArt'
import { SLOTS, checkBuild, formatDong, totalPrice } from '../../utils/pcBuild'

const STAGE_OPTIONS = { sway: true, fit: 0.96 }
const WAITING_BUILD = { ...SAMPLE_BUILD, CASE: { ...SAMPLE_BUILD.CASE, mix: BUDGET_LEVELS.find((item) => item.budget === DEFAULT_LEVEL).mix } }
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const DONE_LABEL = 'Xong máy, lên đèn'

// Tên bước hiện cạnh thanh kéo, theo khối vừa lắp trong mô hình 3D.
const STEP_LABELS = {
  board: 'Bắt mainboard', boardm: 'Bắt mainboard', cpu: 'Gắn CPU', ram1: 'Cắm RAM', ram2: 'Cắm RAM', ssd: 'Gắn SSD',
  psu: 'Đặt nguồn vào khoang', cables: 'Nối dây nguồn', rfan: 'Gắn quạt sau', ffan: 'Gắn quạt trước',
  tower: 'Lắp tản nhiệt', tower2: 'Lắp tản nhiệt', aio: 'Gắn tản nước lên nóc case', gpu2: 'Cắm VGA', gpu3: 'Cắm VGA',
  glass: 'Đậy kính hông', front: 'Gắn mặt trước', xong: DONE_LABEL,
}

const SHELF_ART = {
  CPU: 'cpu_intel', MAINBOARD: 'board_atx', RAM: 'ram_silver', COOLER: 'aio',
  STORAGE: 'ssd_blue', GPU: 'gpu2w', PSU: 'psu', CASE: 'case_xr',
}

// Ảnh chụp sẵn của từng mức tiền, kho hết mẫu case đó thì lấy hình của case đang dùng.
const shotOf = (item, name) => posterOf(item.build, item.cases, `${name}-${item.budget}`)

// Phim lắp ráp tự chạy một lần cho mỗi lần mở trang web, không lặp lại khi quay về trang chủ.
let introPlayed = false

export function HomePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { catalog, preset, level: wanted, look, update, replaceBuild } = usePartsCatalog()
  const { buy, buying, error } = useBuyParts()
  const stageRef = useRef(null)
  const [focus, setFocus] = useState(null)
  const [assembly, setAssembly] = useState({ level: 1, step: 'xong' })
  const [exploded, setExploded] = useState(false)

  const ready = catalog.status === 'ready'
  const levels = useMemo(
    () => BUDGET_LEVELS.map((item) => {
      const build = preset(item.budget, 'game', item.cases)
      return { ...item, build: build && item.mix ? { ...build, CASE: { ...build.CASE, mix: item.mix } } : build }
    }).filter((item) => item.build),
    [preset],
  )
  const current = levels.find((item) => item.budget === wanted) ?? levels.at(-1)
  const build = current?.build
  const money = current?.budget ?? wanted

  const explode = (on) => {
    setExploded(on)
    stageRef.current?.setExploded(on)
  }
  const play = () => {
    setExploded(false)
    stageRef.current?.play()
  }
  const chooseLevel = (budget) => {
    setExploded(false)
    update({ level: budget })
  }
  const openLevel = (item) => {
    const chosen = Object.fromEntries(Object.entries(look).filter(([, color]) => color))
    replaceBuild(item.build, { budget: item.budget, purpose: 'game', look: { ...look, ...item.mix, ...chosen } })
    navigate('/build')
  }
  const buyAll = async () => {
    if (await buy(Object.values(build))) toast('Đã thêm 8 món vào giỏ')
  }
  const introduce = () => {
    if (introPlayed || reducedMotion() || window.scrollY > 200) return
    introPlayed = true
    stageRef.current?.play()
  }

  return (
    <>
      <section className={`hero ${exploded ? 'is-exploded' : ''}`}>
        <div className="hero-scene">
          <div className="hero-say">
            <h1>Có {money} triệu, ráp được máy này</h1>
            <LookSwatches build={build ?? WAITING_BUILD} />
          </div>
          <div className="hero-rig">
            {build && (
              <PcStage
                ref={stageRef}
                build={build}
                alt="Máy đã lắp đủ 8 linh kiện"
                poster={shotOf(current, 'may-chu')}
                options={STAGE_OPTIONS}
                focus={focus}
                onFocusSlot={setFocus}
                onAssembly={(level, step) => setAssembly({ level, step })}
                onReady={introduce}
              />
            )}
          </div>
          <div className="hero-steps">
            <label htmlFor="assembly">{STEP_LABELS[assembly.step] ?? 'Thùng máy trống'}</label>
            <input
              id="assembly"
              type="range"
              min="0"
              max="100"
              value={Math.round(assembly.level * 100)}
              onChange={(event) => {
                setExploded(false)
                stageRef.current?.setAssembly(event.target.value / 100)
              }}
            />
            <StageTools exploded={exploded} onPlay={play} onExplode={explode} />
          </div>
        </div>

        <div className="hero-bill">
          <span id="budget-label" className="mb-2 block font-medium">Ngân sách</span>
          <div className="seg" role="group" aria-labelledby="budget-label">
            {(ready ? levels : BUDGET_LEVELS).map((item) => (
              <button
                key={item.budget}
                type="button"
                aria-pressed={item.budget === money}
                onClick={() => chooseLevel(item.budget)}
              >
                {item.budget} triệu
              </button>
            ))}
          </div>
          {build ? (
            <>
              <PartRows build={build} focus={focus} onFocus={setFocus} />
              <p className="sum">
                <span>Tổng 8 món</span>
                <b>{formatDong(totalPrice(build))}</b>
              </p>
              <p className="good">{checkBuild(build).length} phép kiểm tra tương thích đều đạt</p>
              <FormError message={error} className="mt-3" />
              <div className="actions">
                <button type="button" className="btn" disabled={buying} onClick={buyAll}>
                  {buying ? 'Đang thêm...' : 'Thêm cả bộ vào giỏ'}
                </button>
                <button type="button" className="btn btn-line" onClick={() => openLevel(current)}>
                  Đổi linh kiện
                </button>
              </div>
            </>
          ) : (
            <p className="mt-6 text-text-muted" role="status">
              {ready ? 'Kho chưa đủ 8 loại linh kiện hợp nhau để ráp máy trong tầm giá này.' : 'Đang tải linh kiện...'}
            </p>
          )}
        </div>
      </section>

      {levels.length > 0 && (
        <section className="wrap section">
          <h2>Chọn máy theo số tiền</h2>
          <ul className="levels">
            {levels.map((item) => (
              <li key={item.budget}>
                <img loading="lazy" src={artUrl(shotOf(item, 'muc'))} alt="" />
                <h3>{item.budget} triệu</h3>
                <p>{READY_SETS.game.find((set) => set.budget === item.budget)?.title}</p>
                <p>{item.build.CPU.shortName}</p>
                <p>{item.build.GPU.specs.chipset ?? item.build.GPU.shortName} {item.build.GPU.specs.vramGb} GB</p>
                <button
                  type="button"
                  className={`btn ${item.budget === money ? '' : 'btn-line'}`}
                  onClick={() => {
                    chooseLevel(item.budget)
                    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })
                  }}
                >
                  Xem máy<span className="sr-only"> {item.budget} triệu</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="wrap section pt-0!">
        <h2>Mua lẻ từng món</h2>
        <div className="shelf">
          {SLOTS.map((slot) => (
            <Link key={slot.key} to={`/products?category=${slot.key}`}>
              <img loading="lazy" src={artUrl(SHELF_ART[slot.key])} alt="" />
              {slot.name}
            </Link>
          ))}
        </div>
      </section>
    </>
  )
}
