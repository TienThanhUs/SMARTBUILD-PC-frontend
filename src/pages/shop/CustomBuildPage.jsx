import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { checkBuildCompatibility } from '../../api/aiBuilder'
import { BuildPlan } from '../../components/BuildPlan'
import { BuilderHeader } from '../../components/BuilderHeader'
import { BuilderStage } from '../../components/BuilderStage'
import { FormError } from '../../components/FormError'
import { PartPicture } from '../../components/PartPicture'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { PrintSheet } from '../../components/PrintSheet'
import { SavedBuildsDialog } from '../../components/SavedBuildsDialog'
import { SwapDialog } from '../../components/SwapDialog'
import { MAX_BUDGET, MIN_BUDGET, usePartsCatalog } from '../../context/StudioContext'
import { useToast } from '../../context/ToastContext'
import { hintFor } from '../../data/presets'
import { useBuyParts } from '../../hooks/useBuyParts'
import { useSavedBuilds } from '../../hooks/useSavedBuilds'
import {
  PURPOSES, SLOTS, SLOT_BY_KEY, checkBuild, conflictsOf, formatDong, formatTrieu, specLine, totalPrice,
} from '../../utils/pcBuild'
import { printPage } from '../../utils/printPage'
import { buildCode, readBuildCode } from '../../utils/savedBuilds'

const scrollMode = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')
const without = (list, key) => list.filter((item) => item !== key)

// Loại tiếp theo chưa chọn, tính từ `from` rồi vòng lại đầu.
function nextOpenSlot(from, build, skipped) {
  const start = Math.max(0, SLOTS.findIndex((slot) => slot.key === from))
  const ordered = [...SLOTS.slice(start), ...SLOTS.slice(0, start)]
  return ordered.find((slot) => !build[slot.key] && !skipped.includes(slot.key))?.key ?? null
}

export function CustomBuildPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const studio = usePartsCatalog()
  const { catalog, build, picker, byId, purpose, budget, owned, skipped, update, putParts } = studio
  const { buy, buying, error: buyError } = useBuyParts()

  const stageRef = useRef(null)
  const listRef = useRef(null)
  const [focus, setFocus] = useState(null)
  const [active, setActive] = useState(undefined) // undefined: tự chọn bước kế, null: không mở bước nào
  const [clash, setClash] = useState(null) // { part, problems, swaps }
  const [swapping, setSwapping] = useState(null)
  const { saved, save, remove: removeSaved } = useSavedBuilds()
  const [savedOpen, setSavedOpen] = useState(false)
  const [replacing, setReplacing] = useState(null) // { build, name } chờ khách đồng ý thay máy đang ráp
  const [shareLink, setShareLink] = useState('') // chỉ hiện khi trình duyệt không cho chép
  const [searchParams, setSearchParams] = useSearchParams()
  const [today] = useState(() => new Date().toLocaleDateString('vi-VN'))

  const ready = catalog.status === 'ready'
  const checks = useMemo(() => checkBuild(build), [build])
  const serverWarnings = useServerCheck(build, catalog.source)

  const warnings = checks.filter((item) => item.warn).length + serverWarnings.length

  const activeSlot = active === undefined ? nextOpenSlot('CPU', build, skipped) : active
  const chosen = SLOTS.filter((slot) => build[slot.key])
  const missing = SLOTS.filter((slot) => !build[slot.key])
  const openSlots = missing.filter((slot) => !skipped.includes(slot.key))
  const toBuy = chosen.filter((slot) => !owned.includes(slot.key)).map((slot) => build[slot.key])
  const noDisplay = build.CPU?.specs.hasIgpu === false && !build.GPU && skipped.includes('GPU')

  // Đưa món đang mở vào tầm nhìn và đặt con trỏ bàn phím ở nút đầu tiên.
  const showStep = () =>
    requestAnimationFrame(() => {
      const target = listRef.current?.querySelector('.step')
      target?.scrollIntoView({ block: 'nearest', behavior: scrollMode() })
      target?.querySelector('button:not(.link)')?.focus({ preventScroll: true })
    })

  const goTo = (slotKey) => {
    setClash(null)
    setActive(slotKey)
    showStep()
  }

  const openSlot = (slotKey) => {
    if (skipped.includes(slotKey)) update({ skipped: without(skipped, slotKey) })
    goTo(slotKey)
  }

  const putIn = (parts) => {
    const next = { ...build, ...Object.fromEntries(parts.map((part) => [part.slot, part])) }
    putParts(parts)
    setFocus(null)
    // Đổi món thì ở lại món đó, lắp món mới thì sang món kế.
    goTo(build[parts[0].slot] ? parts[0].slot : nextOpenSlot(parts[0].slot, next, skipped))
  }

  const rejectPart = useCallback(
    (part) => {
      setClash({ part, problems: conflictsOf(part, build), swaps: picker.fixFor(part, build) })
      setFocus(null)
      stageRef.current?.reject(part)
    },
    [build, picker],
  )

  const install = (part) => {
    setSwapping(null)
    if (conflictsOf(part, build).length) rejectPart(part)
    else putIn([part])
  }

  // Tới từ nút "Dùng cho máy đang ráp" ở trang chi tiết với một món không hợp: báo lỗi ngay khi thùng máy hiện lên.
  const tryId = location.state?.tryPart
  const tryPart = tryId === undefined ? null : byId.get(String(tryId))
  const [triedId, setTriedId] = useState(null)
  if (tryPart && triedId !== tryId) {
    setTriedId(tryId)
    setClash({ part: tryPart, problems: conflictsOf(tryPart, build), swaps: picker.fixFor(tryPart, build) })
  }

  const remove = (slotKey) => {
    const picks = { ...studio.picks }
    delete picks[slotKey]
    update({ picks, owned: without(owned, slotKey) })
    goTo(slotKey)
  }
  const skip = (slotKey) => {
    const next = [...skipped, slotKey]
    update({ skipped: next })
    goTo(nextOpenSlot(slotKey, build, next))
  }
  const restart = () => {
    update({ picks: {}, owned: [], skipped: [] })
    setClash(null)
    setActive('CPU')
    window.scrollTo({ top: 0, behavior: scrollMode() })
  }

  const openBuild = (next, name) => {
    studio.replaceBuild(next)
    setClash(null)
    setActive(undefined)
    setSavedOpen(false)
    setReplacing(null)
    toast(name ? `Đã mở ${name}` : 'Đã mở máy được gửi')
  }
  // Máy đang ráp chưa lưu thì hỏi trước khi thay.
  const code = buildCode(build)
  const isSaved = saved.some((item) => item.code === code)
  const askOpen = (next, name) => {
    setSavedOpen(false)
    if (code && !isSaved) setReplacing({ build: next, name })
    else openBuild(next, name)
  }

  // Link bạn bè gửi: /build?may=12.34.56. Đọc xong thì bỏ khỏi địa chỉ.
  const sharedCode = searchParams.get('may')
  const openShared = useEffectEvent(() => {
    setSearchParams({}, { replace: true })
    const shared = readBuildCode(sharedCode, byId)
    if (!Object.keys(shared.build).length) toast('Link này không còn món nào đang bán')
    else if (buildCode(shared.build) !== code) {
      askOpen(shared.build, '')
      if (shared.missing) toast(`${shared.missing} món trong link không còn bán`)
    }
  })
  useEffect(() => {
    if (!ready || !sharedCode) return
    const timer = setTimeout(openShared)
    return () => clearTimeout(timer)
  }, [ready, sharedCode])

  const share = async () => {
    const link = `${window.location.origin}/build?may=${code}`
    try {
      await navigator.clipboard.writeText(link)
      setShareLink('')
      toast('Đã chép link máy này')
    } catch {
      setShareLink(link)
    }
  }

  const fillRest = () => {
    const full = picker.fill(budget * 1e6, purpose, build)
    if (!full) {
      toast('Không phối được máy đủ món với các món đã chọn')
      return
    }
    const over = totalPrice(full) - budget * 1e6
    update({ skipped: [] })
    putIn(missing.map((slot) => full[slot.key]))
    toast(over > 0 ? `Đã điền đủ, vượt ngân sách ${formatTrieu(over)}` : 'Đã điền đủ 8 món')
  }
  const buyBuild = async () => {
    if (await buy(toBuy)) navigate('/cart')
  }

  return (
    <>
      <BuilderHeader current="/build" />
      <div className="rack">
        <BuilderStage
          ref={stageRef}
          build={build}
          alt="Máy bạn đang ráp. Món chưa chọn hiện mờ"
          poster="st0"
          focus={focus ?? activeSlot}
          onFocusSlot={setFocus}
          onPickSlot={(slot) => slot && openSlot(slot)}
          onReady={() => clash && stageRef.current?.reject(clash.part)}
        />

        <div className="rack-list" ref={listRef}>
          <div className="bar">
            <div className="contents">
              <h2 className="sr-only">Tự ráp từng món</h2>
              <p className="sr-only" role="status">Đã chọn {chosen.length} trên 8 món</p>
            </div>
            <BudgetField key={budget} budget={budget} onChange={(value) => update({ budget: value })} />
          </div>

          {ready && (
            <BuildPlan
              build={build}
              active={activeSlot}
              skipped={skipped}
              spent={toBuy.reduce((sum, part) => sum + part.price, 0)}
              budget={budget}
              onPick={openSlot}
            />
          )}
          {!ready && <p role="status">Đang tải linh kiện...</p>}
          {ready && clash && (
            <ClashNotice
              clash={clash}
              build={build}
              onFix={() => {
                toast(`Đã đổi ${clash.swaps.map((item) => SLOT_BY_KEY[item.slot].name).join(', ')} và lắp ${clash.part.shortName}`)
                putIn([clash.part, ...clash.swaps])
              }}
              onDismiss={() => setClash(null)}
            />
          )}
          {ready && !clash && activeSlot && build[activeSlot] && (
            <ChosenPart
              slot={SLOT_BY_KEY[activeSlot]}
              part={build[activeSlot]}
              notes={checks.filter((item) => item.warn && item.slots[0] === activeSlot)}
              owned={owned.includes(activeSlot)}
              next={SLOT_BY_KEY[nextOpenSlot(activeSlot, build, skipped)]}
              onOwned={(on) => update({ owned: on ? [...owned, activeSlot] : without(owned, activeSlot) })}
              onSwap={() => setSwapping(activeSlot)}
              onRemove={() => remove(activeSlot)}
              onNext={(slot) => goTo(slot?.key ?? null)}
            />
          )}
          {ready && !clash && activeSlot && !build[activeSlot] && (
            <StepPicker
              slot={SLOT_BY_KEY[activeSlot]}
              purpose={purpose}
              options={picker.advise(activeSlot, budget * 1e6, purpose, build)}
              total={picker.bySlot[activeSlot].length}
              onInstall={install}
              onSeeAll={() => setSwapping(activeSlot)}
              onSkip={() => skip(activeSlot)}
            />
          )}
          {ready && !clash && !activeSlot && <WholeBuild build={build} owned={owned} onOpen={openSlot} onHover={setFocus} />}

          {ready && (
            <div className="actions items-center">
              {missing.length > 0 && (
                <button type="button" className="btn btn-line btn-small" onClick={fillRest}>
                  Điền sẵn {chosen.length ? 'các món còn lại' : 'cả máy'}
                </button>
              )}
              {(chosen.length > 0 || saved.length > 0) && (
                <button type="button" className="btn btn-line btn-small" onClick={() => setSavedOpen(true)}>
                  {chosen.length > 0 && !isSaved ? 'Lưu máy' : 'Máy đã lưu'}{saved.length > 0 && ` (${saved.length})`}
                </button>
              )}
              {chosen.length > 0 && (
                <>
                  <button type="button" className="btn btn-line btn-small" onClick={share}>Chép link gửi bạn</button>
                  <button type="button" className="btn btn-line btn-small" onClick={() => printPage('Báo giá SmartBuild PC')}>In báo giá</button>
                  <button type="button" className="link" onClick={restart}>Làm lại từ đầu</button>
                </>
              )}
            </div>
          )}
          {shareLink && (
            <div className="field mt-3">
              <label htmlFor="share-link">Chép link này gửi bạn</label>
              <input id="share-link" readOnly value={shareLink} onFocus={(event) => event.target.select()} />
            </div>
          )}

          {(checks.length > 0 || serverWarnings.length > 0) && (
            <details className="check-box">
              <summary>
                Kiểm tra lắp ghép: {checks.filter((item) => item.ok && !item.warn).length} mục đạt
                {warnings > 0 && <span className="caution">, {warnings} lưu ý</span>}
              </summary>
              <ul className="checks">
                {checks.map((item) => <CheckRow key={`${item.title}-${item.slots}`} item={item} />)}
                {serverWarnings.map((text) => (
                  <CheckRow key={text} item={{ ok: true, warn: true, title: 'Máy chủ lưu ý', detail: text }} />
                ))}
              </ul>
            </details>
          )}

          <FormError message={buyError} className="mt-4" />
          <div className="pay-line">
            <p>
              <BuildState errors={checks.filter((item) => !item.ok)} noDisplay={noDisplay} chosen={chosen} openSlots={openSlots} complete={!missing.length} />
              <b>{formatDong(toBuy.reduce((sum, part) => sum + part.price, 0))}</b>
            </p>
            <button type="button" className="btn" disabled={!toBuy.length || buying} onClick={buyBuild}>
              {buying ? 'Đang thêm...' : toBuy.length ? `Mua ${toBuy.length} món` : 'Mua'}
            </button>
          </div>
        </div>
      </div>

      {swapping && (
        <SwapDialog
          slot={SLOT_BY_KEY[swapping]}
          parts={picker.bySlot[swapping]}
          build={build}
          onPick={install}
          onClose={() => setSwapping(null)}
        />
      )}
      {savedOpen && (
        <SavedBuildsDialog
          build={build}
          defaultName={`Máy ${PURPOSES[purpose].label.toLowerCase()} ${formatTrieu(totalPrice(build))}`}
          saved={saved}
          onSave={save}
          onOpen={(next, item) => askOpen(next, item.name)}
          onRemove={removeSaved}
          onClose={() => setSavedOpen(false)}
        />
      )}
      <ConfirmDialog
        open={Boolean(replacing)}
        tone="primary"
        title={replacing?.name ? `Mở ${replacing.name}?` : 'Mở máy được gửi?'}
        message={replacing ? `${Object.keys(replacing.build).length} món, ${formatDong(totalPrice(replacing.build))}. Máy bạn đang ráp chưa lưu và sẽ bị thay.` : ''}
        confirmLabel="Mở máy"
        cancelLabel="Giữ máy đang ráp"
        onConfirm={() => openBuild(replacing.build, replacing.name)}
        onCancel={() => setReplacing(null)}
      />
      {chosen.length > 0 && (
        <PrintSheet
          title="Báo giá cấu hình"
          date={today}
          rows={chosen.map((slot) => {
            const part = build[slot.key]
            const price = owned.includes(slot.key) ? 0 : part.price
            return { name: part.name, note: price ? '' : 'Khách đã có', quantity: 1, price, total: price }
          })}
          sums={[['Tổng cộng', toBuy.reduce((sum, part) => sum + part.price, 0)]]}
          foot="Giá tại thời điểm in, có thể thay đổi khi đặt hàng."
        />
      )}
    </>
  )
}

// Hỏi thêm backend về tương thích (POST /ai/check-compatibility). Không gọi được thì vẫn còn phần tự kiểm tra ở trên.
function useServerCheck(build, source) {
  const ids = SLOTS.map((slot) => build[slot.key]?.id).filter(Boolean)
  const key = source === 'api' && ids.length > 1 ? ids.join(',') : ''
  const [result, setResult] = useState({ key: '', warnings: [] })

  useEffect(() => {
    if (!key) return
    let ignore = false
    const timer = setTimeout(() => {
      checkBuildCompatibility(key.split(',').map((id) => (Number.isNaN(Number(id)) ? id : Number(id)))).then(
        (data) => !ignore && setResult({ key, warnings: data?.warnings ?? [] }),
        () => {},
      )
    }, 400)
    return () => {
      ignore = true
      clearTimeout(timer)
    }
  }, [key])

  return result.key === key ? result.warnings : []
}

function BudgetField({ budget, onChange }) {
  const [text, setText] = useState(String(budget))
  const commit = () => {
    const value = Math.min(MAX_BUDGET, Math.max(MIN_BUDGET, Number(text) || 20))
    setText(String(value))
    if (value !== budget) onChange(value)
  }
  return (
    <div className="field w-40">
      <label htmlFor="build-budget">Ngân sách (triệu)</label>
      <input
        id="build-budget"
        type="number"
        inputMode="numeric"
        min={MIN_BUDGET}
        max={MAX_BUDGET}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === 'Enter' && commit()}
      />
    </div>
  )
}

function ChosenPart({ slot, part, notes, owned, next, onOwned, onSwap, onRemove, onNext }) {
  return (
    <section className="step" data-slot={slot.key} aria-label={`${slot.name} đã lắp`}>
      <div className="chosen">
        <PartPicture part={part} />
        <div>
          <p className="muted">{slot.name}</p>
          <h3><Link to={`/products/${part.id}`} className="hover:underline">{part.shortName}</Link></h3>
          <p className="muted">{specLine(part)}</p>
          <p className="price">{owned ? 'Đã có' : formatDong(part.price)}</p>
        </div>
      </div>
      {notes.map((note) => <p key={note.title} className="caution mt-2">{note.detail}</p>)}
      <div className="actions">
        <button type="button" className="btn btn-small" onClick={onSwap}>Đổi món khác</button>
        <button type="button" className="btn btn-line btn-small" onClick={onRemove}>Tháo ra</button>
      </div>
      <div className="step-foot">
        <label className="own">
          <input type="checkbox" checked={owned} onChange={(event) => onOwned(event.target.checked)} />
          Đã có, không mua
        </label>
        <button type="button" className="link" onClick={() => onNext(next)}>
          {next ? `Chọn tiếp ${next.name}` : 'Xem cả máy'}
        </button>
      </div>
    </section>
  )
}

function WholeBuild({ build, owned, onOpen, onHover }) {
  return (
    <ul className="step whole" aria-label="Các món trong máy" onPointerLeave={() => onHover(null)}>
      {SLOTS.filter((slot) => build[slot.key]).map((slot) => (
        <li key={slot.key}>
          <button type="button" onClick={() => onOpen(slot.key)} onPointerMove={() => onHover(slot.key)}>
            <span>{slot.name}</span>
            <b>{build[slot.key].shortName}</b>
            <span>{owned.includes(slot.key) ? 'Đã có' : formatDong(build[slot.key].price)}</span>
            <u>Sửa</u>
          </button>
        </li>
      ))}
    </ul>
  )
}

function StepPicker({ slot, purpose, options, total, onInstall, onSeeAll, onSkip }) {
  return (
    <section className="step" data-slot={slot.key} aria-label={`Chọn ${slot.name}`}>
      <h3>Chọn {slot.name}</h3>
      <p className="step-hint">{hintFor(slot.key, purpose)}</p>
      {options.length === 0 && (
        <p className="caution mt-3">Không có {slot.name} nào hợp với các món đã chọn. Hãy đổi một món khác.</p>
      )}
      <ul>
        {options.map((part, index) => (
          <li key={part.id} className="option">
            <PartPicture part={part} />
            <div>
              <h3>{part.shortName}</h3>
              <p>{specLine(part)}</p>
            </div>
            <div className="option-side">
              <b>{formatDong(part.price)}</b>
              <button type="button" className={`btn btn-small ${index ? 'btn-line' : ''}`} onClick={() => onInstall(part)}>
                Lắp<span className="sr-only"> {part.shortName}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="step-foot">
        <button type="button" className="link" onClick={onSeeAll}>Xem cả {total} món</button>
        <button type="button" className="link" onClick={onSkip}>Bỏ qua</button>
      </div>
    </section>
  )
}

function ClashNotice({ clash, build, onFix, onDismiss }) {
  const boxRef = useRef(null)
  const { part, problems, swaps } = clash

  useEffect(() => {
    boxRef.current?.focus({ preventScroll: true })
    boxRef.current?.scrollIntoView({ block: 'nearest', behavior: scrollMode() })
  }, [part.id])

  const priceChange = (swap) => {
    const old = build[swap.slot]
    if (!old) return formatDong(swap.price)
    const gap = swap.price - old.price
    return `${gap >= 0 ? '+' : '−'}${formatDong(Math.abs(gap))}`
  }

  return (
    <div className="clash" role="alert" tabIndex={-1} ref={boxRef}>
      <h3>{part.shortName} không lắp được</h3>
      <ul>
        {problems.map((item) => <li key={item.title}><b>{item.title}.</b> {item.detail}.</li>)}
      </ul>
      {swaps?.length > 0 && (
        <p>
          Muốn dùng món này thì đổi{' '}
          {swaps.map((swap, index) => (
            <span key={swap.id}>
              {index > 0 && ' và '}
              {SLOT_BY_KEY[swap.slot].name} sang <b>{swap.shortName}</b> ({priceChange(swap)})
            </span>
          ))}
          .
        </p>
      )}
      <div className="actions">
        {swaps?.length > 0 && (
          <button type="button" className="btn btn-small" onClick={onFix}>
            Đổi {swaps.length > 1 ? 'các món này' : SLOT_BY_KEY[swaps[0].slot].name} và lắp
          </button>
        )}
        <button type="button" className="btn btn-line btn-small" onClick={onDismiss}>Giữ máy như cũ</button>
      </div>
    </div>
  )
}

const CHECK_ICONS = {
  ok: { label: 'Đạt', path: 'm3 10.5 5 5L17.5 5' },
  warn: { label: 'Lưu ý', path: 'M10 3v9M10 15.5v1.5' },
  bad: { label: 'Lỗi', path: 'M4 4l12 12M16 4 4 16' },
}

function CheckRow({ item }) {
  const kind = !item.ok ? 'bad' : item.warn ? 'warn' : 'ok'
  return (
    <li className={`is-${kind}`}>
      <svg viewBox="0 0 20 20" role="img" aria-label={CHECK_ICONS[kind].label}><path d={CHECK_ICONS[kind].path} /></svg>
      <b>{item.title}</b>
      <span>{item.detail}</span>
    </li>
  )
}

function BuildState({ errors, noDisplay, chosen, openSlots, complete }) {
  if (errors.length) return <span className="bad">{errors[0].title}: {errors[0].detail}</span>
  if (noDisplay) return <span className="bad">CPU này không có đồ họa tích hợp, thiếu VGA thì không lên hình</span>
  if (!chosen.length) return 'Chưa chọn món nào'
  if (openSlots.length > 2) return `Còn trống ${openSlots.length} món`
  if (openSlots.length) return `Còn trống: ${openSlots.map((slot) => slot.name).join(', ')}`
  return <span className="good">Đủ {complete ? '8 món' : 'các món bạn cần'}, lắp vừa nhau</span>
}
