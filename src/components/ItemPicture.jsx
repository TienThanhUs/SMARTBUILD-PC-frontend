import { usePartsCatalog } from '../context/StudioContext'
import { pictureOf } from '../utils/partArt'
import { PartPicture } from './PartPicture'

// Hình của một dòng trong giỏ, đơn hàng hoặc kho. Các dòng này chỉ có mã sản phẩm nên tra linh kiện theo mã.
export function ItemPicture({ productId, imageUrl }) {
  const { byId, catalog } = usePartsCatalog()
  const part = byId.get(String(productId))
  if (part) return <PartPicture part={part} />
  return (
    <span className="part-pic">
      {catalog.status === 'ready' && <img src={pictureOf({ imageUrl }, 'st0')} alt="" loading="lazy" />}
    </span>
  )
}
