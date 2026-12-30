import { useMemo } from 'react'
import { usePartsCatalog } from '../context/StudioContext'
import { SAMPLE_BUILD } from '../data/sampleBuild'
import { artUrl } from '../utils/partArt'
import { PcStage } from './PcStage'

const OPTIONS = { yaw: 0.72, sway: true, fit: 0.9 }

// Máy dựng từ các sản phẩm trong giỏ hoặc trong đơn. Món nào không có thì dùng máy minh họa cho đủ thùng.
export function OrderStage({ productIds, startAt = 1, poster, alt, onReady, ref }) {
  const { byId, catalog } = usePartsCatalog()
  const key = productIds.join(',')
  const build = useMemo(() => {
    const parts = key.split(',').map((id) => byId.get(id)).filter(Boolean)
    return { ...SAMPLE_BUILD, ...Object.fromEntries(parts.map((part) => [part.slot, part])) }
  }, [key, byId])

  // Chờ có danh sách linh kiện mới dựng, để máy không bị đổi món giữa chừng.
  if (catalog.status !== 'ready') {
    return (
      <div className="pc-stage">
        <img className="pc-poster" src={artUrl(poster)} alt={alt} />
      </div>
    )
  }
  return <PcStage ref={ref} build={build} alt={alt} poster={poster} startAt={startAt} options={OPTIONS} onReady={onReady} />
}
