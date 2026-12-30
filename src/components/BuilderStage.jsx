import { useImperativeHandle, useRef, useState } from 'react'
import { LookSwatches } from './LookSwatches'
import { PcStage } from './PcStage'
import { StageTools } from './StageTools'

const OPTIONS = { fit: 1 }

// Cột bên trái của trang ráp máy: ba nút điều khiển, thùng máy 3D và bảng màu.
export function BuilderStage({ ref, build, alt, poster, focus, onFocusSlot, onPickSlot, onReady }) {
  const stageRef = useRef(null)
  const [exploded, setExploded] = useState(false)

  const explode = (on) => {
    setExploded(on)
    stageRef.current?.setExploded(on)
  }

  useImperativeHandle(ref, () => ({ reject: (part) => stageRef.current?.reject(part) }), [])

  // Đổi máy thì thùng tự ráp lại, nút cũng phải trở về "Tách rời".
  const [prevBuild, setPrevBuild] = useState(build)
  if (prevBuild !== build) {
    setPrevBuild(build)
    setExploded(false)
  }

  return (
    <div className="rack-stage">
      <StageTools
        build={build}
        exploded={exploded}
        onExplode={explode}
        onPlay={() => {
          setExploded(false)
          stageRef.current?.play()
        }}
      />
      <PcStage
        ref={stageRef}
        build={build}
        alt={alt}
        poster={poster}
        options={OPTIONS}
        focus={focus}
        onFocusSlot={onFocusSlot}
        onPickSlot={onPickSlot}
        onReady={onReady}
      />
      <div className="looks-row">
        <LookSwatches build={build} />
      </div>
    </div>
  )
}
