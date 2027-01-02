import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BuilderHeader } from '../../components/BuilderHeader'
import { FormError } from '../../components/FormError'
import { LookSwatches } from '../../components/LookSwatches'
import { PcStage } from '../../components/PcStage'
import { StageTools } from '../../components/StageTools'
import { usePartsCatalog } from '../../context/StudioContext'
import { useToast } from '../../context/ToastContext'
import { GAMES, RESOLUTIONS, SOURCES } from '../../data/fpsData'
import { READY_SETS } from '../../data/presets'
import { useBuyParts } from '../../hooks/useBuyParts'
import { SMOOTH, cpuOf, estimateFps, feelOf, gameOf, gpuOf, upgradeFor } from '../../utils/fps'
import { artUrl, posterOf } from '../../utils/partArt'
import { formatDong, totalPrice } from '../../utils/pcBuild'

const STAGE_OPTIONS = { sway: true, fit: 0.92 }
const DEFAULT_RESOLUTION = '2K'

// Chọn game trước (bốn máy kèm FPS và giá), bấm một máy thì xem kỹ máy đó.
// Game, độ phân giải và máy nằm trên địa chỉ trang nên nút quay lại và gửi link đều dùng được.
export function FpsPage() {
  const { catalog, preset } = usePartsCatalog()
  const [params, setParams] = useSearchParams()
  const sets = useMemo(
    () =>
      READY_SETS.game
        .map((item) => ({ ...item, build: preset(item.budget, 'game', item.cases) }))
        .filter((item) => item.build)
        .map((item) => ({ ...item, poster: posterOf(item.build, item.cases, `may-game-${item.budget}`) })),
    [preset],
  )
  const game = gameOf(params.get('game'))
  const resolution = Math.max(0, RESOLUTIONS.indexOf(params.get('hinh') ?? DEFAULT_RESOLUTION))
  const current = sets.find((item) => String(item.budget) === params.get('may'))
  const change = (next, options = { replace: true, preventScrollReset: true }) =>
    setParams((old) => ({ ...Object.fromEntries(old), ...next }), options)
  const shared = { sets, game, resolution, change }

  return (
    <>
      <BuilderHeader current="/fps" />
      {current ? (
        <MachineView key={current.budget} {...shared} current={current} parts={catalog.parts} />
      ) : sets.length ? (
        <GameView {...shared} />
      ) : (
        <p role="status" className="wrap py-10">
          {catalog.status === 'ready' ? 'Kho chưa đủ linh kiện để phối máy.' : 'Đang tải linh kiện...'}
        </p>
      )}
    </>
  )
}

function ResolutionButtons({ resolution, change }) {
  return (
    <div className="seg" role="group" aria-label="Độ phân giải màn hình">
      {RESOLUTIONS.map((name, index) => (
        <button key={name} type="button" aria-pressed={index === resolution} onClick={() => change({ hinh: name })}>
          {name}
        </button>
      ))}
    </div>
  )
}

function GameView({ sets, game, resolution, change }) {
  const toast = useToast()
  const { buy, buying, error } = useBuyParts()
  const rows = sets.map((item) => ({ ...item, result: estimateFps(item.build, game, resolution) }))
  const best = rows.find((row) => row.result?.fps >= SMOOTH)
  const buySet = async (item) => {
    const items = Object.values(item.build)
    if (await buy(items)) toast(`Đã thêm ${items.length} món vào giỏ`)
  }

  return (
    <section className="wrap fps-shop" aria-label="Chọn máy theo game">
      <div className="fps-ask">
        <h1>Bạn chơi game gì?</h1>
        <div className="seg fps-games" role="group" aria-label="Game">
          {GAMES.map((item) => (
            <button key={item.key} type="button" aria-pressed={item === game} onClick={() => change({ game: item.key })}>
              {item.name}
            </button>
          ))}
        </div>
        <ResolutionButtons resolution={resolution} change={change} />
      </div>
      <p className="fps-note">
        {best
          ? `Máy ${formatDong(totalPrice(best.build))} là rẻ nhất mà vẫn chơi mượt ${game.name} ở ${RESOLUTIONS[resolution]}, đồ họa ${game.level}.`
          : `Chưa có máy nào đạt ${SMOOTH} FPS với ${game.name} ở ${RESOLUTIONS[resolution]}, đồ họa ${game.level}. Bạn thử độ phân giải thấp hơn.`}
      </p>
      <ul className="fps-cards">
        {rows.map((row) => (
          <li key={row.budget} className={row === best ? 'is-best' : ''}>
            <div className="fps-photo">
              <img src={artUrl(row.poster)} alt="" />
              {row === best && <span>Rẻ nhất mà mượt</span>}
            </div>
            <h2>
              <Link to={`/fps?game=${game.key}&hinh=${RESOLUTIONS[resolution]}&may=${row.budget}`}>{row.title}</Link>
            </h2>
            {row.result ? (
              <p className="fps-score">
                <strong>{row.result.fps}</strong> FPS <b>{feelOf(row.result.fps)}</b>
              </p>
            ) : (
              <p className="fps-score">Chưa có số đo</p>
            )}
            <dl>
              <dt>VGA</dt>
              <dd>{gpuOf(row.build.GPU)?.name ?? row.build.GPU.shortName}</dd>
              <dt>CPU</dt>
              <dd>{cpuOf(row.build.CPU)?.name ?? row.build.CPU.shortName}</dd>
              <dt>RAM</dt>
              <dd>{row.build.RAM.specs.capacityGb} GB {row.build.RAM.specs.ramType}</dd>
            </dl>
            <p className="price">{formatDong(totalPrice(row.build))}</p>
            <button type="button" className="btn" disabled={buying} onClick={() => buySet(row)}>Thêm vào giỏ</button>
          </li>
        ))}
      </ul>
      <FormError message={error} className="mt-3" />
      <Sources />
    </section>
  )
}

function Sources() {
  return (
    <p className="fps-source">
      {SMOOTH} FPS trở lên là mượt. Số liệu dựa trên bài test của{' '}
      {SOURCES.map((item, index) => (
        <span key={item.name}>
          {index > 0 && ', '}
          <a href={item.url} target="_blank" rel="noreferrer">{item.name}</a>
        </span>
      ))}
      . Máy thật có thể chênh tùy bản game và cài đặt.
    </p>
  )
}

function MachineView({ sets, current, parts, game, resolution, change }) {
  const toast = useToast()
  const { buy, buying, error } = useBuyParts()
  const stageRef = useRef(null)
  const [exploded, setExploded] = useState(false)
  const [swap, setSwap] = useState(null) // món đang lắp thử
  const build = useMemo(() => (swap ? { ...current.build, [swap.slot]: swap } : current.build), [current.build, swap])
  const result = estimateFps(build, game, resolution)
  const upgrade = useMemo(() => upgradeFor(build, parts, game, resolution), [build, parts, game, resolution])

  const explode = (on) => {
    setExploded(on)
    stageRef.current?.setExploded(on)
  }
  const play = () => {
    setExploded(false)
    stageRef.current?.play()
  }
  const tryPart = (part) => {
    setExploded(false)
    setSwap(part)
  }
  const buyAll = async () => {
    const items = Object.values(build)
    if (await buy(items)) toast(`Đã thêm ${items.length} món vào giỏ`)
  }

  return (
    <section className="show" aria-label="FPS của máy">
      <ul className="show-sets" aria-label="Chọn máy">
        {sets.map((item) => (
          <li key={item.budget}>
            <button type="button" aria-pressed={item === current} onClick={() => change({ may: String(item.budget) })}>
              <img src={artUrl(item.poster)} alt="" />
              <span>
                <b>{item.title}</b>
                {formatDong(totalPrice(item.build))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <PcStage ref={stageRef} build={build} alt="Máy đang xem" poster={current.poster} options={STAGE_OPTIONS} />
      <div className="show-tools">
        <StageTools exploded={exploded} onPlay={play} onExplode={explode} />
        <LookSwatches build={build} />
      </div>
      <div className="show-bill fps">
        <div className="fps-head">
          <h1>Máy này chạy được gì</h1>
          <Link className="link" to={`/fps?game=${game.key}&hinh=${RESOLUTIONS[resolution]}`}>So các máy</Link>
        </div>
        <ResolutionButtons resolution={resolution} change={change} />
        {result ? (
          <ul className="fps-list">
            {GAMES.map((item) => (
              <FpsRow
                key={item.key}
                game={item}
                result={estimateFps(build, item, resolution)}
                selected={item === game}
                onSelect={() => change({ game: item.key })}
              />
            ))}
          </ul>
        ) : (
          <p role="status" className="fps-list">Chưa có số đo cho CPU hoặc VGA của máy này.</p>
        )}
        {result && (
          <div className="fps-tip" aria-live="polite">
            {upgrade ? (
              <p>
                <b>{result.limit === 'CPU' ? 'CPU' : 'VGA'} đang giới hạn {game.name}.</b> Đổi {upgrade.part.slot === 'CPU' ? 'CPU' : 'VGA'} sang{' '}
                {gpuOf(upgrade.part)?.name ?? upgrade.part.shortName}: {upgrade.from} lên {upgrade.to} FPS, thêm {formatDong(upgrade.extra)}.
              </p>
            ) : (
              <p>Kho chưa có CPU hay VGA lắp vừa mà nhanh hơn rõ.</p>
            )}
          </div>
        )}
        <p className="show-sum">Cả bộ <b>{formatDong(totalPrice(build))}</b></p>
        <div className="actions">
          <button type="button" className="btn" disabled={buying} onClick={buyAll}>
            {buying ? 'Đang thêm...' : 'Thêm cả bộ vào giỏ'}
          </button>
          {swap ? (
            <button type="button" className="btn btn-line" onClick={() => tryPart(null)}>Trả lại</button>
          ) : (
            upgrade && <button type="button" className="btn btn-line" onClick={() => tryPart(upgrade.part)}>Lắp thử</button>
          )}
        </div>
        <FormError message={error} className="mt-3" />
      </div>
    </section>
  )
}

function FpsRow({ game, result, selected, onSelect }) {
  return (
    <li>
      <button type="button" aria-pressed={selected} onClick={onSelect}>
        <span>
          <b>{game.name}</b>
          <small>{game.level}{result.measured ? '' : ', ước tính'}</small>
        </span>
        <span className="fps-number"><strong>{result.fps}</strong> FPS</span>
        <i style={{ '--level': Math.min(1, result.fps / 200) }} />
        <em>{feelOf(result.fps)}</em>
      </button>
    </li>
  )
}
