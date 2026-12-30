import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FormError } from '../../components/FormError'
import { GpuRuler } from '../../components/GpuRuler'
import { LookSwatches } from '../../components/LookSwatches'
import { PartRows } from '../../components/PartRows'
import { PcStage } from '../../components/PcStage'
import { StageTools } from '../../components/StageTools'
import { useToast } from '../../context/ToastContext'
import { usePartsCatalog } from '../../context/StudioContext'
import { BUDGET_LEVELS, DEFAULT_LEVEL } from '../../data/presets'
import { SAMPLE_BUILD } from '../../data/sampleBuild'
import { useBuyParts } from '../../hooks/useBuyParts'
import { artUrl, posterOf } from '../../utils/partArt'
import { SLOT_BY_KEY, checkBuild, formatDong, formatTrieu, totalPrice } from '../../utils/pcBuild'

const STAGE_OPTIONS = { sway: true, fit: 0.96 }
const DONE_LABEL = 'Xong máy, lên đèn'

// Tên bước hiện cạnh thanh kéo, theo khối vừa lắp trong mô hình 3D.
const STEP_LABELS = {
  board: 'Bắt mainboard', boardm: 'Bắt mainboard', cpu: 'Gắn CPU', ram1: 'Cắm RAM', ram2: 'Cắm RAM', ssd: 'Gắn SSD',
  psu: 'Đặt nguồn vào khoang', cables: 'Nối dây nguồn', rfan: 'Gắn quạt sau', ffan: 'Gắn quạt trước',
  tower: 'Lắp tản nhiệt', tower2: 'Lắp tản nhiệt', aio: 'Gắn tản nước lên nóc case', gpu2: 'Cắm VGA', gpu3: 'Cắm VGA',
  glass: 'Đậy kính hông', front: 'Gắn mặt trước', xong: DONE_LABEL,
}

const SHELF = [
  { slot: 'GPU', image: 'gpu2w', size: 'is-wide' },
  { slot: 'CASE', image: 'case_xr', size: 'is-tall' },
  { slot: 'CPU', image: 'cpu_intel' },
  { slot: 'MAINBOARD', image: 'board_atx' },
  { slot: 'RAM', image: 'ram_silver' },
  { slot: 'STORAGE', image: 'ssd_blue' },
  { slot: 'COOLER', image: 'aio', size: 'is-wider' },
  { slot: 'PSU', image: 'psu', size: 'is-medium' },
]

const JOURNEY = [
  { image: 'st0', title: 'Chờ xác nhận', text: 'Cửa hàng nhận đơn. Lúc này bạn vẫn hủy được đơn.' },
  { image: 'st1', title: 'Đang lắp ráp', text: 'Kỹ thuật viên ráp các món trong đơn vào case.' },
  { image: 'st2', title: 'Đã giao', text: 'Bạn nhận máy và chấm sao từng linh kiện.' },
]

// Phim lắp ráp tự chạy một lần cho mỗi lần mở trang web, không lặp lại khi quay về trang chủ.
let introPlayed = false

export function HomePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { catalog, preset, picker, budget: savedBudget, update, replaceBuild } = usePartsCatalog()
  const { buy, buying, error } = useBuyParts()
  const stageRef = useRef(null)
  const [focus, setFocus] = useState(null)
  const [assembly, setAssembly] = useState({ level: 1, step: 'xong' })
  const [exploded, setExploded] = useState(false)

  const ready = catalog.status === 'ready'
  const levels = useMemo(
    () => BUDGET_LEVELS.map((item) => ({ ...item, build: preset(item.budget, 'game', item.cases) })).filter((item) => item.build),
    [preset],
  )
  const wanted = BUDGET_LEVELS.some((item) => item.budget === savedBudget) ? savedBudget : DEFAULT_LEVEL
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
    update({ budget })
  }
  const openLevel = (item) => {
    replaceBuild(item.build, { budget: item.budget, purpose: 'game' })
    navigate('/build')
  }
  const buyAll = async () => {
    if (await buy(Object.values(build))) toast('Đã thêm 8 món vào giỏ')
  }
  const introduce = () => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (introPlayed || still || window.scrollY > 200) return
    introPlayed = true
    stageRef.current?.play()
  }

  return (
    <>
      <section className={`hero ${exploded ? 'is-exploded' : ''}`}>
        <div className="hero-scene">
          <div className="hero-say">
            <h1>Có {money} triệu, ráp được máy này</h1>
            <LookSwatches build={build ?? SAMPLE_BUILD} />
          </div>
          <div className="hero-rig">
            {build && (
              <PcStage
                ref={stageRef}
                build={build}
                alt="Máy đã lắp đủ 8 linh kiện"
                poster={posterOf(build, BUDGET_LEVELS.find((item) => item.budget === money).cases, `may-game-${money}`)}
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
            <StageTools build={build ?? SAMPLE_BUILD} exploded={exploded} onPlay={play} onExplode={explode} />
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

      <section className="wrap section">
        <h2>Hai cách để có một máy</h2>
        <div className="ways">
          <Link to="/ai-builder">
            <img loading="lazy" src={artUrl('may-studio-45')} alt="" />
            <h3>Máy ráp sẵn</h3>
            <p>Nói nhu cầu và ngân sách, chọn một trong các máy đã phối đủ 8 món.</p>
          </Link>
          <Link to="/build">
            <img loading="lazy" src={artUrl('st1')} alt="" />
            <h3>Tự ráp từng món</h3>
            <p>Chọn từng bộ phận, có gợi ý ở mỗi bước. Chỉ cần vài món cũng được.</p>
          </Link>
        </div>
      </section>

      {ready && (
        <section className="wrap section">
          <div className="two">
            <h2>VGA dài hơn case là không đóng được nắp</h2>
            <p className="lead">
              Mỗi case chỉ chứa card tới một độ dài nhất định. Chọn thử một cặp bên dưới. Khi ráp máy, trang tự kiểm tra
              phép đo này cùng chân cắm CPU, loại RAM, cỡ bo, tản nhiệt và công suất nguồn.
            </p>
          </div>
          <GpuRuler gpus={picker.bySlot.GPU} cases={picker.bySlot.CASE} />
        </section>
      )}

      {ready && (
        <section className="wrap section pt-0!">
          <div className="two">
            <h2>{catalog.parts.length} linh kiện trên kệ</h2>
            <p className="lead">
              Chọn một loại để xem giá và thông số. Trong mỗi loại, bạn có thể lọc riêng những món vừa với máy đang ráp.
            </p>
          </div>
          <div className="bench">
            {SHELF.map(({ slot, image, size = '' }) => {
              const items = catalog.parts.filter((part) => part.slot === slot)
              if (!items.length) return null
              return (
                <Link key={slot} to={`/products?category=${slot}`} className={size}>
                  <b>
                    {SLOT_BY_KEY[slot].name}
                    <small>{items.length} món, từ {formatTrieu(Math.min(...items.map((part) => part.price)))}</small>
                  </b>
                  <img loading="lazy" src={artUrl(image)} alt="" />
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {levels.length > 1 && (
        <section className="wrap section">
          <h2>Thêm tiền thì máy khác gì?</h2>
          <table className="levels">
            <thead>
              <tr>
                <th scope="col">Ngân sách</th>
                <th scope="col">CPU</th>
                <th scope="col">VGA</th>
                <th scope="col">RAM</th>
                <th scope="col"><span className="sr-only">Mở cấu hình</span></th>
              </tr>
            </thead>
            <tbody>
              {levels.map((item) => (
                <tr key={item.budget}>
                  <th scope="row">{item.budget} triệu</th>
                  <td>{item.build.CPU.shortName}</td>
                  <td>{item.build.GPU.specs.chipset ?? item.build.GPU.shortName}, {item.build.GPU.specs.vramGb} GB</td>
                  <td>{item.build.RAM.specs.capacityGb} GB {item.build.RAM.specs.ramType}</td>
                  <td>
                    <button type="button" className="link" onClick={() => openLevel(item)}>
                      Mở cấu hình<span className="sr-only"> {item.budget} triệu</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="journey section">
        <div className="wrap">
          <h2>Đặt xong, theo dõi máy qua ba bước</h2>
          <ol>
            {JOURNEY.map((step) => (
              <li key={step.image}>
                <img loading="lazy" src={artUrl(step.image)} alt="" />
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  )
}
