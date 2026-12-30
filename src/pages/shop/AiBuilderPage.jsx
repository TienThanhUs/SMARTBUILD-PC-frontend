import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { buildPcWithAi } from '../../api/aiBuilder'
import { BuilderHeader } from '../../components/BuilderHeader'
import { BuilderStage } from '../../components/BuilderStage'
import { FormError } from '../../components/FormError'
import { PartRows } from '../../components/PartRows'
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

const storageText = (gb) => (gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`)

// "Core i5-13400F, RTX 4060 Ti, 32 GB RAM, case NZXT H9 Flow, SSD 1 TB"
function describeSet(build) {
  const { CPU, GPU, RAM, CASE, STORAGE } = build
  return [
    CPU?.shortName.replace(/Intel |AMD /, ''),
    GPU && (GPU.specs.chipset ?? GPU.shortName).replace('GeForce ', ''),
    RAM && (RAM.specs.capacityGb ? `${RAM.specs.capacityGb} GB RAM` : RAM.shortName),
    CASE && `case ${CASE.shortName.replace(/ (Black|White|ARGB|RGB|Dual-Chamber)/g, '')}`,
    STORAGE && (STORAGE.specs.capacityGb ? `SSD ${storageText(STORAGE.specs.capacityGb)}` : STORAGE.shortName),
  ].filter(Boolean).join(', ')
}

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
  const listRef = useRef(null)
  const [focus, setFocus] = useState(null)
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
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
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
      <div className="rack">
        <BuilderStage
          build={shown}
          alt="Máy đang chọn"
          poster={current?.poster ?? 'may-game-30'}
          focus={focus}
          onFocusSlot={setFocus}
        />

        <div className="rack-list" ref={listRef}>
          <h2>Máy ráp sẵn</h2>
          <p className="muted">Mỗi máy đủ 8 món và đã kiểm tra lắp vừa nhau. Bấm vào một máy để xem.</p>

          {catalog.status !== 'ready' && <p className="mt-6" role="status">Đang tải linh kiện...</p>}
          {catalog.status === 'ready' && !sets.length && (
            <p className="mt-6">Kho chưa đủ 8 loại linh kiện hợp nhau để phối máy sẵn. Bạn vẫn có thể tự ráp từng món.</p>
          )}

          <ul className="sets">
            {sets.map((item, position) => {
              const open = position === index
              return (
                <li key={`${item.title}-${item.budget}`} className={open ? 'is-open' : ''}>
                  <button type="button" className="set-head" aria-expanded={open} onClick={() => choose(position)}>
                    {item.poster && <img src={artUrl(item.poster)} alt="" loading="lazy" />}
                    <b>{item.title}</b>
                    <span className="price">{formatDong(totalPrice(item.build))}</span>
                    <span className="muted">{describeSet(item.build)}</span>
                  </button>
                  {open && (
                    <SetDetail
                      item={item}
                      focus={focus}
                      onFocus={setFocus}
                      buying={buying}
                      buyError={buyError}
                      onBuy={() => buySet(item)}
                      onEdit={() => editSet(item)}
                    />
                  )}
                </li>
              )
            })}
          </ul>

          <form className="ask-ai" onSubmit={askAi} noValidate>
            <h3>Chưa thấy máy vừa ý? Mô tả để AI phối máy riêng</h3>
            <div className="field is-wide">
              <label htmlFor="ai-prompt">Mô tả nhu cầu</label>
              <textarea
                id="ai-prompt"
                rows={2}
                maxLength={500}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="Ví dụ: dựng phim 4K, chạy êm, dễ nâng cấp"
              />
            </div>
            <div className="field">
              <label htmlFor="ai-budget">Ngân sách (triệu đồng)</label>
              <input
                id="ai-budget"
                type="number"
                inputMode="numeric"
                min={MIN_AI_BUDGET}
                max={MAX_BUDGET}
                value={aiBudget ?? current?.budget ?? budget}
                onChange={(event) => setAiBudget(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="ai-color">Màu ưu tiên</label>
              <select id="ai-color" value={color} onChange={(event) => setColor(event.target.value)}>
                <option value="">Màu nào cũng được</option>
                <option value="BLACK">Đen</option>
                <option value="WHITE">Trắng</option>
              </select>
            </div>
            <button type="submit" className="btn" disabled={asking}>
              {asking ? 'Đang phối máy...' : 'Phối máy cho tôi'}
            </button>
            {askError && <p role="alert" className="bad">{askError}</p>}
          </form>
        </div>
      </div>
    </>
  )
}

function SetDetail({ item, focus, onFocus, buying, buyError, onBuy, onEdit }) {
  const problems = checkBuild(item.build).filter((check) => !check.ok || check.warn)
  return (
    <>
      {item.note && (
        <p className="mb-3 rounded-control bg-surface-muted p-4">
          {item.byRules ? 'Phối theo quy tắc có sẵn. ' : 'AI giải thích: '}
          {item.note}
        </p>
      )}
      <PartRows build={item.build} focus={focus} onFocus={onFocus} />
      {item.wattage > 0 && <p className="muted mt-3">Công suất ước tính khoảng {item.wattage} W</p>}
      {problems.map((check) => (
        <p key={check.title} className={`mt-2 ${check.ok ? 'caution' : 'bad'}`}>{check.detail}</p>
      ))}
      {item.serverWarnings?.map((warning) => <p key={warning} className="caution mt-2">{warning}</p>)}
      <FormError message={buyError} className="mt-3" />
      <div className="actions">
        <button type="button" className="btn" disabled={buying} onClick={onBuy}>
          {buying ? 'Đang thêm...' : 'Thêm cả bộ vào giỏ'}
        </button>
        <button type="button" className="btn btn-line" onClick={onEdit}>Đổi từng món</button>
      </div>
    </>
  )
}
