import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { buildPcWithAi } from '../../api/aiBuilder'
import { BuilderHeader } from '../../components/BuilderHeader'
import { FormError } from '../../components/FormError'
import { LookSwatches } from '../../components/LookSwatches'
import { PartRows } from '../../components/PartRows'
import { PcStage } from '../../components/PcStage'
import { StageTools } from '../../components/StageTools'
import { MAX_BUDGET, usePartsCatalog } from '../../context/StudioContext'
import { useToast } from '../../context/ToastContext'
import { DEFAULT_SET_INDEX, READY_SETS } from '../../data/presets'
import { SAMPLE_BUILD } from '../../data/sampleBuild'
import { useBuyParts } from '../../hooks/useBuyParts'
import { normalizeProduct } from '../../types/store'
import { toPart } from '../../utils/part'
import { artUrl, posterOf } from '../../utils/partArt'
import { PURPOSES, SLOTS, checkBuild, formatDong, totalPrice } from '../../utils/pcBuild'

const MIN_AI_BUDGET = 5
const STAGE_OPTIONS = { sway: true, fit: 0.92 }

// Cấu hình AI trả về dùng mã danh mục của backend; đổi sang linh kiện của trang và bổ sung thông số còn thiếu.
function readAiBuild(components, byId) {
  return Object.fromEntries(
    SLOTS.map(({ key }) => {
      const raw = components?.[key]
      if (!raw) return null
      const product = normalizeProduct({ categoryCode: key, ...raw })
      return [key, byId.get(String(product.id)) ?? toPart({ ...product, category: key, categoryCode: key })]
    }).filter((entry) => entry?.[1]),
  )
}

export function AiBuilderPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { catalog, preset, picker, byId, purpose, budget, update, replaceBuild } = usePartsCatalog()
  const { buy, buying, error: buyError } = useBuyParts()
  const showRef = useRef(null)
  const stageRef = useRef(null)
  const [focus, setFocus] = useState(null)
  const [exploded, setExploded] = useState(false)
  const [selected, setSelected] = useState(DEFAULT_SET_INDEX)
  const [custom, setCustom] = useState(null) // máy AI phối theo mô tả, luôn đứng đầu danh sách

  const [prompt, setPrompt] = useState('')
  const [aiBudget, setAiBudget] = useState(null) // null: theo ngân sách của máy đang chọn
  const [color, setColor] = useState('')
  const [asking, setAsking] = useState(false)
  const [askError, setAskError] = useState('')

  const sets = useMemo(() => {
    const ready = READY_SETS[purpose]
      .map((item) => ({ ...item, build: preset(item.budget, purpose, item.cases) }))
      .filter((item) => item.build)
      .map((item) => ({ ...item, poster: posterOf(item.build, item.cases, `may-${purpose}-${item.budget}`) }))
    return custom?.purpose === purpose ? [custom, ...ready] : ready
  }, [purpose, preset, custom])

  const index = Math.min(selected, sets.length - 1)
  const current = sets[index]
  const shown = current?.build ?? SAMPLE_BUILD

  const explode = (on) => {
    setExploded(on)
    stageRef.current?.setExploded(on)
  }
  const play = () => {
    setExploded(false)
    stageRef.current?.play()
  }
  // Đổi máy thì thùng tự ráp lại, nút cũng phải trở về "Tách rời".
  const [prevShown, setPrevShown] = useState(shown)
  if (prevShown !== shown) {
    setPrevShown(shown)
    setExploded(false)
  }

  const choose = (next) => {
    setSelected(next)
    setFocus(null)
    update({ budget: sets[next].budget })
  }
  const editSet = (item) => {
    replaceBuild(item.build, { budget: item.budget })
    navigate('/build')
  }
  const buySet = async (item) => {
    const parts = Object.values(item.build)
    if (await buy(parts)) toast(`Đã thêm ${parts.length} món vào giỏ`)
  }

  const showCustom = (item) => {
    setCustom({ ...item, purpose })
    setSelected(0)
    requestAnimationFrame(() => showRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const askAi = async (event) => {
    event.preventDefault()
    const money = Number(aiBudget ?? current?.budget ?? budget)
    if (!prompt.trim()) {
      setAskError('Vui lòng nhập mô tả nhu cầu sử dụng.')
      return
    }
    if (!(money >= MIN_AI_BUDGET)) {
      setAskError(`Ngân sách tối thiểu là ${MIN_AI_BUDGET} triệu đồng.`)
      return
    }
    setAsking(true)
    setAskError('')
    try {
      const result = await buildPcWithAi({
        userPrompt: prompt.trim(),
        maxBudget: Math.round(money * 1e6),
        purpose: PURPOSES[purpose].api,
        preferredColor: color || null,
      })
      const build = readAiBuild(result.components, byId)
      if (!Object.keys(build).length) throw new Error('AI chưa tìm được linh kiện nào phù hợp.')
      showCustom({
        name: 'Máy AI phối',
        title: `Máy theo mô tả của bạn, ${money.toLocaleString('vi-VN')} triệu`,
        budget: money,
        build,
        note: result.aiExplanation,
        byRules: Boolean(result.fallbackUsed),
        wattage: result.estimatedWattage,
        serverWarnings: result.warnings ?? [],
      })
    } catch (err) {
      // AI không trả lời được thì vẫn đưa ra một máy phối theo quy tắc, và nói rõ điều đó.
      const build = picker.pick(money * 1e6, purpose)
      if (build) {
        showCustom({
          name: 'Máy theo ngân sách',
          title: `Máy theo ngân sách ${money.toLocaleString('vi-VN')} triệu`,
          budget: money,
          build,
          note: 'AI chưa trả lời được nên máy này chỉ dựa trên ngân sách và nhu cầu bạn chọn, chưa xét phần mô tả.',
          byRules: true,
        })
      }
      setAskError(err.message || 'Không thể tạo cấu hình. Vui lòng thử lại.')
    } finally {
      setAsking(false)
    }
  }

  return (
    <>
      <BuilderHeader current="/ai-builder" />
      <section className="show" ref={showRef} aria-label="Máy ráp sẵn">
        <ul className="show-sets" aria-label="Chọn máy">
          {sets.map((item, position) => (
            <li key={`${item.title}-${item.budget}`}>
              <button type="button" aria-pressed={position === index} onClick={() => choose(position)}>
                <img src={artUrl(item.poster ?? 'may-game-30')} alt="" />
                <span>
                  <b>{item.name ?? item.title}</b>
                  {formatDong(totalPrice(item.build))}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <PcStage
          ref={stageRef}
          build={shown}
          alt="Máy đang chọn"
          poster={current?.poster ?? 'may-game-30'}
          options={STAGE_OPTIONS}
          focus={focus}
          onFocusSlot={setFocus}
        />

        <div className="show-tools">
          <StageTools build={shown} exploded={exploded} onPlay={play} onExplode={explode} />
          <LookSwatches build={shown} />
        </div>

        <div className="show-bill">
          {current ? (
            <>
              <h2>{current.title}</h2>
              <SetNotes item={current} />
              <PartRows build={current.build} focus={focus} onFocus={setFocus} />
              <p className="show-sum">
                Cả bộ <b>{formatDong(totalPrice(current.build))}</b>
              </p>
              <SetChecks item={current} />
              <div className="actions">
                <button type="button" className="btn" disabled={buying} onClick={() => buySet(current)}>
                  {buying ? 'Đang thêm...' : 'Thêm cả bộ vào giỏ'}
                </button>
                <button type="button" className="btn btn-line" onClick={() => editSet(current)}>Đổi từng món</button>
              </div>
              <FormError message={buyError} className="mt-3" />
            </>
          ) : (
            <p role="status">
              {catalog.status === 'ready'
                ? 'Kho chưa đủ 8 loại linh kiện hợp nhau để phối máy sẵn. Bạn vẫn có thể tự ráp từng món.'
                : 'Đang tải linh kiện...'}
            </p>
          )}
        </div>
      </section>

      <form className="ask-ai" onSubmit={askAi} noValidate>
        <h3>Chưa thấy máy vừa ý?</h3>
        <label className="ask-ai-text">
          <span className="sr-only">Mô tả nhu cầu</span>
          <input
            type="text"
            maxLength={500}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Mô tả cho AI: dựng phim 4K, chạy êm, dễ nâng cấp"
          />
        </label>
        <label>
          Ngân sách (triệu)
          <input
            type="number"
            inputMode="numeric"
            min={MIN_AI_BUDGET}
            max={MAX_BUDGET}
            value={aiBudget ?? current?.budget ?? budget}
            onChange={(event) => setAiBudget(event.target.value)}
          />
        </label>
        <label>
          Màu
          <select value={color} onChange={(event) => setColor(event.target.value)}>
            <option value="">Màu nào cũng được</option>
            <option value="BLACK">Đen</option>
            <option value="WHITE">Trắng</option>
          </select>
        </label>
        <button type="submit" className="btn" disabled={asking}>
          {asking ? 'Đang phối máy...' : 'Phối máy cho tôi'}
        </button>
        {askError && <p role="alert" className="bad">{askError}</p>}
      </form>
    </>
  )
}

// Một dòng dưới tổng giá: máy lắp vừa nhau, hoặc chỗ cần lưu ý.
function SetChecks({ item }) {
  const problems = checkBuild(item.build).filter((check) => !check.ok || check.warn)
  if (!problems.length) return <p className="good">{Object.keys(item.build).length} món, đã kiểm tra lắp vừa nhau</p>
  return problems.map((check) => (
    <p key={check.title} className={check.ok ? 'caution' : 'bad'}>{check.detail}</p>
  ))
}

// Lời giải thích và cảnh báo của máy do AI phối.
function SetNotes({ item }) {
  if (!item.note && !item.wattage && !item.serverWarnings?.length) return null
  return (
    <div className="show-note">
      {item.note && (
        <p>
          {item.byRules ? 'Phối theo quy tắc có sẵn. ' : 'AI giải thích: '}
          {item.note}
        </p>
      )}
      {item.wattage > 0 && <p className="muted mt-2">Công suất ước tính khoảng {item.wattage} W</p>}
      {item.serverWarnings?.map((warning) => <p key={warning} className="caution mt-2">{warning}</p>)}
    </div>
  )
}
