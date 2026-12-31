import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useStudio } from '../context/StudioContext'
import { artUrl, modelConfig, modelNodes } from '../utils/partArt'
import { SLOTS, SLOT_BY_KEY, isComplete } from '../utils/pcBuild'

// Khung xem thùng máy 3D. Cả ứng dụng dùng chung một cảnh WebGL, chuyển trang thì cảnh được gắn sang khung mới.
// Chưa tải xong, hoặc trình duyệt không có WebGL, thì người xem vẫn thấy ảnh dựng sẵn (`poster`).
//
// Trang điều khiển qua `ref`: play, setAssembly, setExploded, setPower, setSolo, reject, animateAssembly.

let scenePromise = null
function getScene() {
  scenePromise ??= import('../three/PcScene').then(({ PcScene }) => (PcScene.supported() ? new PcScene() : null))
  return scenePromise
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const WIDE_ENOUGH_FOR_CALLOUTS = 640

// Những khối cần bay vào khi đổi từ máy cũ sang máy mới.
function changedNodes(before, after) {
  const nodes = SLOTS.flatMap(({ key }) =>
    key !== 'CASE' && after[key] && before[key]?.id !== after[key].id ? modelNodes(key, after) : [],
  )
  if (isComplete(after) && !isComplete(before)) nodes.push(...modelNodes('CASE', after))
  return nodes
}

export function PcStage({
  ref,
  build,
  alt,
  poster = 'may-game-30', // tên ảnh trong public/pc, hoặc một phần tử React
  focus = null, // loại linh kiện đang được chỉ tới
  onFocusSlot, // rê chuột hoặc bấm vào một món trong thùng
  onPickSlot,
  onAssembly, // (0..1, tên bước) khi thanh lắp ráp chạy
  onReady,
  startAt = 1, // mức lắp ráp lúc mở: 0 là thùng trống, 1 là máy hoàn chỉnh
  options, // yaw, pitch, fit, sway, spin, solo
}) {
  const { look, dark } = useStudio()
  const hostRef = useRef(null)
  const tagRef = useRef(null)
  const calloutRef = useRef(null)
  const sceneRef = useRef(null)
  const shownBuild = useRef(build)
  const [live, setLive] = useState(false)

  // Cảnh 3D sống lâu hơn một lần render, nên luôn đọc giá trị mới nhất qua ref.
  const latest = useRef({})
  useEffect(() => {
    latest.current = { build, look, dark, onFocusSlot, onPickSlot, onAssembly, onReady, startAt, options }
  })

  useEffect(() => {
    let cancelled = false
    const host = hostRef.current

    getScene()
      .then(async (scene) => {
        if (!scene || cancelled) return
        const now = latest.current
        const complete = isComplete(now.build)
        Object.assign(scene, { anim: null, powTo: null, onasm: null, onrejected: null })
        scene.setLook(now.look)
        scene.darkTo = scene.dark = now.dark ? 1 : 0
        scene.asm = 1
        scene.power = complete ? 1 : 0
        scene.setBuild(modelConfig(now.build))
        shownBuild.current = now.build
        const mounted = await scene.mount(host, {
          ...now.options,
          build: () => latest.current.build,
          onframe: () => {
            placeTag(scene, tagRef.current)
            placeCallouts(scene, latest.current.build, calloutRef.current)
          },
          onhover: (slot) => latest.current.onFocusSlot?.(slot),
          onpick: (slot) => {
            latest.current.onFocusSlot?.(slot)
            latest.current.onPickSlot?.(slot)
          },
          onlost: () => setLive(false),
        })
        if (!mounted || cancelled) return
        sceneRef.current = scene
        scene.onasm = (level) => latest.current.onAssembly?.(level, scene.stepName(level))
        // Món bị từ chối bật ra xong thì trả thùng về máy đang ráp.
        scene.onrejected = () => {
          scene.setBuild(modelConfig(latest.current.build))
          scene.setPower(isComplete(latest.current.build))
        }
        if (now.startAt < 1) scene.setAsm(now.startAt)
        setLive(true)
        now.onReady?.()
      })
      .catch((error) => console.warn('Không dựng được 3D, giữ ảnh tĩnh.', error))

    return () => {
      cancelled = true
      sceneRef.current = null
      host.replaceChildren()
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.setLook(look)
  }, [look])

  useEffect(() => {
    sceneRef.current?.setDark(dark)
  }, [dark])

  useEffect(() => {
    const scene = sceneRef.current
    const before = shownBuild.current
    if (!scene || before === build) return
    shownBuild.current = build
    scene.setExplode(0)
    scene.setBuild(modelConfig(build), changedNodes(before, build))
    if (isComplete(before) !== isComplete(build)) scene.setPower(isComplete(build))
  }, [build, live])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || scene.solo) return
    scene.setFocus(focus && build[focus] ? focus : null)
  }, [focus, build, live])

  useImperativeHandle(ref, () => ({
    play: () => {
      sceneRef.current?.setExplode(0)
      sceneRef.current?.setFocus(null)
      sceneRef.current?.play()
    },
    setAssembly: (level) => {
      sceneRef.current?.setExplode(0)
      sceneRef.current?.setAsm(level)
    },
    // Ráp tiếp từ mức hiện tại tới mức mới, dùng cho trang theo dõi đơn.
    animateAssembly: (target, seconds = 3.2) => {
      const scene = sceneRef.current
      if (!scene) return
      const from = scene.asm
      const start = performance.now()
      const step = () => {
        if (sceneRef.current !== scene) return
        const progress = Math.min(1, (performance.now() - start) / (reducedMotion() ? 1 : seconds * 1000))
        scene.setAsm(from + (target - from) * progress)
        if (progress < 1) requestAnimationFrame(step)
        else if (target === 1) scene.setPower(true)
      }
      step()
    },
    setExploded: (on) => {
      const scene = sceneRef.current
      if (!scene) return
      if (on) {
        scene.setFocus(null)
        if (scene.asm < 1) scene.setAsm(1)
      }
      scene.setExplode(on ? 1 : 0)
    },
    setPower: (on) => sceneRef.current?.setPower(on),
    // Xem riêng một món, hoặc món đó nằm trong máy (các món khác mờ đi).
    setSolo: (slot, inside) => {
      const scene = sceneRef.current
      if (!scene) return
      scene.setSolo(slot, inside)
      scene.opts.spin = !inside
      scene.opts.fit = inside ? 0.98 : 0.86
      scene.yawTo = 0.5
    },
    // Món không lắp được: đưa vào, chạm rồi bật ra, tô đỏ.
    reject: (part) => {
      const trial = { ...latest.current.build, [part.slot]: part }
      sceneRef.current?.setExplode(0)
      sceneRef.current?.setFocus(null)
      sceneRef.current?.reject(modelNodes(part.slot, trial), modelConfig(trial))
    },
  }), [])

  return (
    <div className={`pc-stage ${live ? 'is-live' : ''}`}>
      {typeof poster === 'string' ? (
        <img className="pc-poster" src={artUrl(poster)} alt={live ? '' : alt} />
      ) : (
        <div className="pc-poster" role="img" aria-label={alt}>{poster}</div>
      )}
      <div ref={hostRef} className="pc-host" />
      <div ref={calloutRef} className="pc-callouts" aria-hidden="true" />
      <span ref={tagRef} className="pc-tag" aria-hidden="true" hidden />
    </div>
  )
}

// Hai hàm dưới chạy mỗi khung hình nên ghi thẳng vào DOM, không qua state của React.

// Nhãn tên đi theo món đang được chỉ tới.
function placeTag(scene, tag) {
  if (!tag) return
  const point = scene.focus && scene.at(scene.focus)
  tag.hidden = !point
  if (!point) return
  tag.textContent = SLOT_BY_KEY[scene.focus].name
  tag.style.left = `${point[0]}%`
  tag.style.top = `${point[1]}%`
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const LABEL_HEIGHT = 40
const LABEL_GAP = 8
const BENDS = [20, 32, 46, 64, 88] // độ dài đoạn dọc nối tên với đoạn ngang
const LIFTS = [0, 0.6, -0.6] // chỗ chấm trên món: giữa, gần đỉnh, gần đáy

// Khoảng cao mà một tên cùng đoạn dọc của nó chiếm trong cột.
const spanOf = ({ y, top }) => [Math.min(y, top - LABEL_HEIGHT / 2), Math.max(y, top + LABEL_HEIGHT / 2)]

const collides = (a, b) => {
  const [from, to] = spanOf(a)
  const [otherFrom, otherTo] = spanOf(b)
  return from < otherTo + LABEL_GAP && otherFrom < to + LABEL_GAP
}

// Đường thẳng ra tên và đường gập lên (hoặc xuống) tên, trong một cột thì hai kiểu xen nhau.
// Xếp từ trên xuống, ở mỗi món chỉ giữ cách rẻ nhất cho từng mép dưới, nên chạy nhanh dù thử rất nhiều kiểu.
function arrangeColumn(items, right, { width, height, inner }) {
  let states = [{ cost: 0, bottom: 0, rows: [] }]
  for (const { slot, spots } of [...items].sort((a, b) => a.spots[0].y - b.spots[0].y)) {
    const next = new Map()
    for (const { lift, x, y } of spots) {
      const reach = (right ? width - x : x) * 0.3 // đường càng dài càng rối
      const room = (right ? width - x : x) - inner // chỗ cho đoạn thẳng trước khi chạm chữ
      for (const way of [0, -1, 1]) {
        for (const bend of way ? BENDS : [0]) {
          const straight = !way
          const row = { slot, lift, right, x, y, straight, top: straight ? y : y + way * (bend + LABEL_HEIGHT / 2) }
          const [from, to] = spanOf(row)
          const outside = from < 4 || to > height - 4
          const own = reach + (outside ? 3000 : 0) + (way > 0 ? 70 : 0) + (lift ? 20 : 0) + (straight ? (room < 24 ? 3000 : 0) : Math.abs(bend - 32))
          for (const state of states) {
            const repeated = state.rows.at(-1)?.straight === straight
            const cost = state.cost + own + (repeated ? 400 : 0) + (state.rows.length && from < state.bottom + LABEL_GAP ? 5000 : 0)
            const bottom = Math.max(state.bottom, to)
            const key = Math.round(bottom / 6) * 2 + (straight ? 1 : 0)
            if (!(next.get(key)?.cost <= cost)) next.set(key, { cost, bottom, rows: [...state.rows, row] })
          }
        }
      }
    }
    states = [...next.values()]
  }
  return states.reduce((best, state) => (state.cost < best.cost ? state : best))
}

// Thử mọi cách chia các món ra hai cột, lấy cách gọn nhất.
function arrangeLabels(items, size) {
  let best = { cost: Infinity }
  for (let split = 0; split < 2 ** items.length; split++) {
    const left = items.filter((_, i) => split & (1 << i))
    if (Math.abs(left.length * 2 - items.length) > 3) continue // hai cột không lệch nhau quá ba món
    const columns = [arrangeColumn(left, false, size), arrangeColumn(items.filter((item) => !left.includes(item)), true, size)]
    const cost = columns[0].cost + columns[1].cost
    if (cost < best.cost) best = { cost, rows: [...columns[0].rows, ...columns[1].rows] }
  }
  return best.rows ?? []
}

const countClashes = (rows) =>
  rows.reduce((sum, row, i) => {
    const tooShort = !row.straight && Math.abs(row.top - row.y) < LABEL_HEIGHT / 2 + 8
    return sum + tooShort + rows.slice(i + 1).filter((other) => other.right === row.right && collides(row, other)).length
  }, 0)

// Tên từng món khi tách rời: xếp hai cột hai bên, kẻ đường tới món đó.
function placeCallouts(scene, build, layer) {
  if (!layer) return
  const width = layer.clientWidth
  const height = layer.clientHeight
  const visible = scene.exp > 0.97 && scene.expTo > 0 && width > WIDE_ENOUGH_FOR_CALLOUTS
  if (!visible) {
    if (layer.firstChild) layer.replaceChildren()
    return
  }

  if (!layer.firstChild) {
    const lines = document.createElementNS(SVG_NS, 'svg')
    for (let i = 0; i < 3; i++) lines.append(document.createElementNS(SVG_NS, 'path')) // đường, viền sáng của chấm, chấm
    layer.append(lines)
    layer.arranged = null
    for (const slot of SLOTS) {
      const part = build[slot.key]
      if (!part || slot.key === 'CASE') continue
      const label = document.createElement('span')
      const title = document.createElement('b')
      const detail = document.createElement('i')
      label.dataset.slot = slot.key
      title.textContent = slot.name
      detail.textContent = part.shortName
        .replace(/^(Intel|AMD|Asus Dual|Asus|ASRock|MSI|Gigabyte|Corsair|DeepCool|Thermalright) (GeForce )?/, '')
        .replace(/ (DDR|GDDR|\(2x).*/, '')
      label.append(title, detail)
      layer.append(label)
    }
  }

  const labels = new Map([...layer.querySelectorAll('span')].map((label) => [label.dataset.slot, label]))
  const spotOf = (slot, lift) => {
    const [x, y] = scene.at(slot, lift)
    return { lift, x: (x * width) / 100, y: (y * height) / 100 }
  }

  // Giữ nguyên chỗ đứng của các tên khi máy đung đưa; chỉ xếp lại khi đổi cỡ khung hoặc khi xoay máy làm chúng đè nhau.
  const size = `${width}x${height}`
  const old = layer.arranged
  let rows = old?.size === size && old.rows.map((row) => {
    const spot = spotOf(row.slot, row.lift)
    return { ...row, ...spot, top: row.straight ? spot.y : row.top }
  })
  layer.classList.toggle('is-tight', width < 900) // khung hẹp thì tên đè lên máy, cần nền trắng cho dễ đọc
  // khung rộng thì kéo hai cột chữ lại gần máy cho đường nối khỏi dài
  const side = Math.max(16, width / 2 - 560)
  if (!rows || countClashes(rows) > old.clashes) {
    const inner = side + Math.max(...[...labels.values()].map((label) => label.offsetWidth)) + LABEL_GAP
    rows = arrangeLabels([...labels.keys()].map((slot) => ({ slot, spots: LIFTS.map((lift) => spotOf(slot, lift)) })), { width, height, inner })
    layer.arranged = { size, rows, clashes: countClashes(rows) }
  }

  const columnAt = (right) => {
    const widest = Math.max(0, ...rows.filter((row) => row.right === right).map((row) => labels.get(row.slot).offsetWidth))
    return right ? width - side - widest / 2 : side + widest / 2
  }
  const columns = { false: columnAt(false), true: columnAt(true) }
  let path = ''
  let dots = ''
  for (const { slot, x, y, top, right, straight } of rows) {
    const label = labels.get(slot)
    const column = columns[right]
    label.style.top = `${top}px`
    label.style.left = `${column}px`
    path += straight
      ? `M${x} ${y}H${column + (right ? -1 : 1) * (label.offsetWidth / 2 + LABEL_GAP)}`
      : `M${x} ${y}H${column}V${top + (top < y ? 1 : -1) * (LABEL_HEIGHT / 2 + 1)}`
    dots += `M${x} ${y}h0`
  }
  const [line, halo, dot] = layer.querySelectorAll('path')
  line.setAttribute('d', path)
  halo.setAttribute('d', dots)
  dot.setAttribute('d', dots)
}
