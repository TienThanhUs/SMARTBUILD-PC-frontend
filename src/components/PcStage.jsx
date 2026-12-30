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
    const slot = focus && build[focus] ? focus : null
    if (slot && scene.exp < 0.5 && scene.asm < 1) scene.setAsm(1)
    scene.setFocus(slot)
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
const CALLOUT_GAP = 58

// Tên từng món khi tách rời: xếp hai cột hai bên, kẻ đường nối tới món đó.
function placeCallouts(scene, build, layer) {
  if (!layer) return
  const width = layer.clientWidth
  const height = layer.clientHeight
  const visible = scene.exp > 0.75 && scene.expTo > 0 && width > WIDE_ENOUGH_FOR_CALLOUTS
  if (!visible) {
    if (layer.firstChild) layer.replaceChildren()
    return
  }

  if (!layer.firstChild) {
    const lines = document.createElementNS(SVG_NS, 'svg')
    lines.append(document.createElementNS(SVG_NS, 'path'))
    layer.append(lines)
    for (const slot of SLOTS) {
      const part = build[slot.key]
      if (!part || slot.key === 'CASE') continue
      const label = document.createElement('span')
      const title = document.createElement('b')
      const detail = document.createElement('i')
      label.dataset.slot = slot.key
      title.textContent = slot.name
      detail.textContent = part.shortName
        .replace(/^(Intel|AMD|Asus Dual|MSI|Corsair|DeepCool) (GeForce )?/, '')
        .replace(/ (DDR|GDDR|\(2x).*/, '')
      label.append(title, detail)
      layer.append(label)
    }
  }

  const labels = [...layer.querySelectorAll('span')]
    .map((label) => {
      const [x, y] = scene.at(label.dataset.slot)
      return { label, x: (x * width) / 100, y: (y * height) / 100 }
    })
    .sort((a, b) => a.x - b.x)
  const half = Math.ceil(labels.length / 2)
  let path = ''
  for (const [right, column] of [[false, labels.slice(0, half)], [true, labels.slice(half)]]) {
    column.sort((a, b) => a.y - b.y)
    let nextY = height * 0.1
    column.forEach(({ label, x, y }, index) => {
      const top = Math.max(nextY, Math.min(y, height * 0.92 - (column.length - index) * CALLOUT_GAP))
      nextY = top + CALLOUT_GAP
      label.className = right ? 'is-right' : ''
      label.style.top = `${top}px`
      const edge = right ? width - 24 - label.offsetWidth - 8 : 24 + label.offsetWidth + 8
      path += `M${edge} ${top}L${right ? edge - 18 : edge + 18} ${top}L${x} ${y}`
    })
  }
  layer.querySelector('path').setAttribute('d', path)
}
