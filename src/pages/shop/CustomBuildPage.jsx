import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { checkBuildCompatibility } from '../../api/aiBuilder'
import { BuildPlan } from '../../components/BuildPlan'
import { BuilderHeader } from '../../components/BuilderHeader'
import { BuilderStage } from '../../components/BuilderStage'
import { FormError } from '../../components/FormError'
import { PartPicture } from '../../components/PartPicture'
import { SwapDialog } from '../../components/SwapDialog'
import { MAX_BUDGET, MIN_BUDGET, usePartsCatalog } from '../../context/StudioContext'
import { useToast } from '../../context/ToastContext'
import { hintFor } from '../../data/presets'
import { useBuyParts } from '../../hooks/useBuyParts'
import {
  PURPOSES, SLOTS, SLOT_BY_KEY, checkBuild, conflictsOf, formatDong, formatTrieu, specLine, totalPrice,
} from '../../utils/pcBuild'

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

  const ready = catalog.status === 'ready'
  const checks = useMemo(() => checkBuild(build), [build])
  const serverWarnings = useServerCheck(build, catalog.source)

  const activeSlot = active === undefined ? nextOpenSlot('CPU', build, skipped) : active
  const chosen = SLOTS.filter((slot) => build[slot.key])
  const missing = SLOTS.filter((slot) => !build[slot.key])
  const openSlots = missing.filter((slot) => !skipped.includes(slot.key))
  const toBuy = chosen.filter((slot) => !owned.includes(slot.key)).map((slot) => build[slot.key])
  const noDisplay = build.CPU?.specs.hasIgpu === false && !build.GPU && skipped.includes('GPU')

  // Sau khi đổi bước, đưa bước mới vào tầm nhìn và đặt con trỏ bàn phím ở nút "Lắp" đầu tiên.
  const showStep = () =>
    requestAnimationFrame(() => {
      const target = listRef.current?.querySelector('.step') ?? listRef.current?.querySelector('.pay-line')
      target?.scrollIntoView({ block: 'nearest', behavior: scrollMode() })
      target?.querySelector('button:not(.link)')?.focus({ preventScroll: true })
    })

  const goTo = (slotKey) => {
    setClash(null)
    setActive(slotKey)
    showStep()
  }

  const openSlot = (slotKey) => {
    update({ skipped: without(skipped, slotKey) })
    goTo(slotKey)
  }
  // Món đã chọn thì cuộn tới, chưa chọn thì mở bước chọn.
  const showSlot = (slotKey) => {
    if (!build[slotKey]) openSlot(slotKey)
    else listRef.current?.querySelector(`[data-slot=${slotKey}]`)?.scrollIntoView({ block: 'center', behavior: scrollMode() })
  }

  const putIn = (parts) => {
    const next = { ...build, ...Object.fromEntries(parts.map((part) => [part.slot, part])) }
    putParts(parts)
    setFocus(null)
    goTo(nextOpenSlot(parts[0].slot, next, skipped))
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
          focus={focus}
          onFocusSlot={setFocus}
          onPickSlot={(slot) =>
            slot && listRef.current?.querySelector(`[data-slot=${slot}]`)?.scrollIntoView({ block: 'nearest', behavior: scrollMode() })
          }
          onReady={() => clash && stageRef.current?.reject(clash.part)}
        />

        <div className="rack-list" ref={listRef}>
          <div className="bar">
            <div>
              <h2>Tự ráp từng món</h2>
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
              onPick={showSlot}
            />
          )}
          {!ready && <p role="status">Đang tải linh kiện...</p>}
          {ready && (
            <div className="actions mt-0! mb-2 items-center">
              {missing.length > 0 && (
                <button type="button" className="btn btn-line btn-small" onClick={fillRest}>
                  Điền sẵn {chosen.length ? 'các món còn lại' : 'cả máy'}
                </button>
              )}
              {chosen.length > 0 && <button type="button" className="link" onClick={restart}>Làm lại từ đầu</button>}
            </div>
          )}

          {ready && SLOTS.map((slot) => {
            const part = build[slot.key]
            const clashHere = clash?.part.slot === slot.key && (
              <ClashNotice
                clash={clash}
                build={build}
                onFix={() => {
                  toast(`Đã đổi ${clash.swaps.map((item) => SLOT_BY_KEY[item.slot].name).join(', ')} và lắp ${clash.part.shortName}`)
                  putIn([clash.part, ...clash.swaps])
                }}
                onDismiss={() => setClash(null)}
              />
            )
            if (part && activeSlot !== slot.key) {
              return (
                <ChosenSlot
                  key={slot.key}
                  slot={slot}
                  part={part}
                  hot={focus === slot.key}
                  onHover={setFocus}
                  notes={checks.filter((item) => item.warn && item.slots[0] === slot.key)}
                  owned={owned.includes(slot.key)}
                  onOwned={(on) => update({ owned: on ? [...owned, slot.key] : without(owned, slot.key) })}
                  onSwap={() => setSwapping(slot.key)}
                  onRemove={() => remove(slot.key)}
                >
                  {clashHere}
                </ChosenSlot>
              )
            }
            if (activeSlot === slot.key) {
              return (
                <StepPicker
                  key={slot.key}
                  slot={slot}
                  purpose={purpose}
                  options={picker.advise(slot.key, budget * 1e6, purpose, build)}
                  total={picker.bySlot[slot.key].length}
                  onInstall={install}
                  onSeeAll={() => setSwapping(slot.key)}
                  onSkip={() => skip(slot.key)}
                >
                  {clashHere}
                </StepPicker>
              )
            }
            return (
              <div key={slot.key} className="slot is-idle" data-slot={slot.key}>
                <h3>{slot.name}</h3>
                <div className="slot-side">
                  <span className="muted">{skipped.includes(slot.key) ? 'Không cần' : 'Chưa chọn'}</span>
                  <button
                    type="button"
                    className="link"
                    onClick={() => openSlot(slot.key)}
                  >
                    Chọn<span className="sr-only"> {slot.name}</span>
                  </button>
                </div>
                {clashHere}
              </div>
            )
          })}

          {(checks.length > 0 || serverWarnings.length > 0) && (
            <details className="check-box" open={checks.some((item) => item.warn) || serverWarnings.length > 0}>
              <summary>Kiểm tra lắp ghép: {checks.filter((item) => item.ok && !item.warn).length} mục đạt</summary>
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
              <BuildState noDisplay={noDisplay} chosen={chosen} openSlots={openSlots} complete={!missing.length} />
              <b>{formatDong(toBuy.reduce((sum, part) => sum + part.price, 0))}</b>
            </p>
            <button type="button" className="btn" disabled={!toBuy.length || buying} onClick={buyBuild}>
              {buying ? 'Đang thêm...' : `Thêm ${toBuy.length || ''} món vào giỏ`}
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

function ChosenSlot({ slot, part, hot, onHover, notes, owned, onOwned, onSwap, onRemove, children }) {
  return (
    <div
      className={`slot ${hot ? 'is-hot' : ''}`}
      data-slot={slot.key}
      onPointerEnter={() => onHover(slot.key)}
      onPointerLeave={() => onHover(null)}
    >
      <PartPicture part={part} />
      <h3>
        <small>{slot.name}</small>
        <Link to={`/products/${part.id}`} className="hover:underline">{part.shortName}</Link>
      </h3>
      <div className="slot-side">
        <b className="block">{owned ? 'Có sẵn' : formatDong(part.price)}</b>
        <button type="button" className="link" onClick={onSwap}>Đổi<span className="sr-only"> {slot.name}</span></button>
        <button type="button" className="link" onClick={onRemove}>Bỏ<span className="sr-only"> {slot.name}</span></button>
      </div>
      <div className="slot-more">
        <span>{specLine(part)}</span>
        {notes.map((note) => <p key={note.title} className="caution">{note.detail}</p>)}
        <label className="own">
          <input type="checkbox" checked={owned} onChange={(event) => onOwned(event.target.checked)} />
          Mình có sẵn món này
        </label>
      </div>
      {children}
    </div>
  )
}

function StepPicker({ slot, purpose, options, total, onInstall, onSeeAll, onSkip, children }) {
  return (
    <section className="step" data-slot={slot.key} aria-label={`Chọn ${slot.name}`}>
      <h3>Chọn {slot.name}</h3>
      <p className="step-hint">{hintFor(slot.key, purpose)}</p>
      {children}
      {options.length === 0 && (
        <p className="caution mt-3">Không có {slot.name} nào hợp với các món đã chọn. Hãy đổi một món khác.</p>
      )}
      <ul>
        {options.map((part, index) => (
          <li key={part.id} className="option">
            <PartPicture part={part} />
            <div>
              {index === 0 && <p className="good">Gợi ý cho {PURPOSES[purpose].label.toLowerCase()}</p>}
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
      <div className="flex flex-wrap gap-x-6">
        <button type="button" className="link" onClick={onSeeAll}>Xem cả {total} món</button>
        <button type="button" className="link" onClick={onSkip}>Bỏ qua, không cần món này</button>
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

function BuildState({ noDisplay, chosen, openSlots, complete }) {
  if (noDisplay) return <span className="bad">CPU này không có đồ họa tích hợp, thiếu VGA thì không lên hình</span>
  if (!chosen.length) return 'Chưa chọn món nào'
  if (openSlots.length > 2) return `Còn trống ${openSlots.length} món`
  if (openSlots.length) return `Còn trống: ${openSlots.map((slot) => slot.name).join(', ')}`
  return <span className="good">Đủ {complete ? '8 món' : 'các món bạn cần'}, lắp vừa nhau</span>
}
