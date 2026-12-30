import { useStudio } from '../context/StudioContext'
import { artUrl } from '../utils/partArt'
import { PartPicture } from './PartPicture'

// Hình của một dòng trong giỏ hoặc đơn hàng. Giỏ chỉ có mã sản phẩm nên tra linh kiện theo mã.
export function ItemPicture({ productId, imageUrl }) {
  const { byId } = useStudio()
  const part = byId.get(String(productId))
  if (part) return <PartPicture part={part} />
  return (
    <span className="part-pic">
      <img src={imageUrl || artUrl('st0')} alt="" loading="lazy" />
    </span>
  )
}
