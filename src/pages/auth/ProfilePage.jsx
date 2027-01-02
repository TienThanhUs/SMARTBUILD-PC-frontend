import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { authApi } from '../../api/auth'
import { orderApi } from '../../api/orders'
import { useAuth } from '../../auth/AuthContext'
import { ROLES } from '../../auth/roles'
import { FormError } from '../../components/FormError'
import { OrderProgress } from '../../components/OrderProgress'
import { PcStage } from '../../components/PcStage'
import { SavedBuildList } from '../../components/SavedBuildList'
import { usePartsCatalog } from '../../context/StudioContext'
import { useSavedBuilds } from '../../hooks/useSavedBuilds'
import { ORDER_STATUS_LABELS, normalizeOrder } from '../../utils/orderStatus'
import { artUrl } from '../../utils/partArt'
import { formatDong, totalPrice } from '../../utils/pcBuild'
import { buildCode } from '../../utils/savedBuilds'

const STAGE_OPTIONS = { fit: 1 }
const ROLE_LABELS = { [ROLES.CUSTOMER]: 'Khách hàng', [ROLES.STAFF]: 'Nhân viên', [ROLES.ADMIN]: 'Quản trị' }

export function ProfilePage() {
  const { updateUser } = useAuth()
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error'
  const [profile, setProfile] = useState(null)
  const [addresses, setAddresses] = useState([])
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let ignore = false

    authApi
      .getProfile()
      .then((data) => {
        if (ignore) return
        setProfile(data.userProfile)
        setAddresses(data.addressList ?? [])
        if (data.userProfile) {
          updateUser(data.userProfile)
        }
        setStatus('success')
      })
      .catch((err) => {
        if (ignore) return
        setError(err.message || 'Không thể tải thông tin hồ sơ.')
        setStatus('error')
      })

    return () => {
      ignore = true
    }
  }, [reloadCount, updateUser])

  const handleRetry = () => {
    setStatus('loading')
    setError('')
    setReloadCount((c) => c + 1)
  }

  if (status === 'loading') {
    return <p role="status" className="lead">Đang tải hồ sơ...</p>
  }

  if (status === 'error') {
    return (
      <>
        <h1>Chưa mở được hồ sơ</h1>
        <FormError message={error} className="my-5 max-w-xl" />
        <button type="button" onClick={handleRetry} className="btn">Thử lại</button>
      </>
    )
  }

  const isCustomer = profile?.role === ROLES.CUSTOMER
  const address = addresses.find((item) => item.isDefault) ?? addresses[0]

  const person = (
    <section className="me-box">
      <h2>{profile?.fullName}</h2>
      <p>{profile?.email}</p>
      <p>{profile?.phone || 'Chưa có số điện thoại'}</p>
      {!isCustomer && <p>{ROLE_LABELS[profile?.role] ?? profile?.role}</p>}
    </section>
  )

  return (
    <>
      <h1>Tài khoản</h1>
      {isCustomer ? (
        <div className="me">
          <div>
            <MyBuild />
            <SavedBuilds />
            <LastOrder />
          </div>
          <div>
            {person}
            <section className="me-box">
              <div className="me-head">
                <h2>Giao tới</h2>
                <Link to="/account/addresses" className="link">{address ? 'Sửa' : 'Thêm địa chỉ'}</Link>
              </div>
              {address ? (
                <>
                  <p>{address.recipientName}, {address.phone}</p>
                  <p>{[address.street, address.ward, address.district, address.city].filter(Boolean).join(', ')}</p>
                </>
              ) : (
                <p>Chưa có địa chỉ</p>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="me">{person}</div>
      )}
    </>
  )
}

function MyBuild() {
  const { build, catalog } = usePartsCatalog()
  const count = Object.keys(build).length

  return (
    <section className="me-rig">
      <div className="me-pic">
        {count ? <PcStage build={build} alt="Máy bạn đang ráp" poster="st0" options={STAGE_OPTIONS} /> : <img src={artUrl('st0')} alt="" />}
      </div>
      <div>
        <h2>Máy đang ráp</h2>
        <p className="price">
          {catalog.status !== 'ready' ? 'Đang tải...' : count ? `${count} món, ${formatDong(totalPrice(build))}` : 'Chưa chọn món nào'}
        </p>
        <Link to="/build" className="btn">{count ? 'Mở máy' : 'Ráp máy'}</Link>
      </div>
    </section>
  )
}

function SavedBuilds() {
  const { build } = usePartsCatalog()
  const { saved, remove } = useSavedBuilds()
  const navigate = useNavigate()
  if (!saved.length) return null

  return (
    <section className="me-box">
      <h2>Máy đã lưu</h2>
      <SavedBuildList
        saved={saved}
        currentCode={buildCode(build)}
        onOpen={(_, item) => navigate(`/build?may=${item.code}`)}
        onRemove={remove}
      />
    </section>
  )
}

function LastOrder() {
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    let ignore = false
    orderApi.getMyOrders({ page: 0, size: 1 }).then(
      ({ items }) => !ignore && setState({ status: 'ready', order: items[0] && normalizeOrder(items[0]) }),
      () => !ignore && setState({ status: 'error' }),
    )
    return () => {
      ignore = true
    }
  }, [])

  const { status, order } = state
  return (
    <section className="me-box">
      <div className="me-head">
        <h2>Đơn gần nhất</h2>
        <Link to="/orders" className="link">Tất cả đơn</Link>
      </div>
      {order ? (
        <>
          <p>
            <Link to={`/orders/${order.id}`} className="font-bold hover:underline">Đơn #{order.orderCode}</Link>, {formatDong(order.totalAmount)}
          </p>
          {order.status === 'CANCELLED' ? <p className="muted">{ORDER_STATUS_LABELS.CANCELLED}</p> : <OrderProgress status={order.status} />}
        </>
      ) : (
        <p>{{ loading: 'Đang tải...', error: 'Chưa tải được đơn hàng', ready: 'Chưa có đơn nào' }[status]}</p>
      )}
    </section>
  )
}
