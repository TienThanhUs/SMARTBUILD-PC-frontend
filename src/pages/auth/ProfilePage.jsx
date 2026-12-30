import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { authApi } from '../../api/auth'
import { useAuth } from '../../auth/AuthContext'
import { ROLES } from '../../auth/roles'
import { FormError } from '../../components/FormError'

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
  const rows = [
    ['Họ và tên', profile?.fullName],
    ['Email', profile?.email],
    ['Số điện thoại', profile?.phone],
    ['Loại tài khoản', ROLE_LABELS[profile?.role] ?? profile?.role],
  ]

  return (
    <>
      <h1>Tài khoản</h1>
      <div className="account">
        <section>
          <h2>Hồ sơ</h2>
          <dl className="specs mt-4">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || 'Chưa có'}</dd>
              </div>
            ))}
          </dl>
          {isCustomer && <Link to="/orders" className="link mt-3">Xem đơn hàng của tôi</Link>}
        </section>

        {isCustomer && (
          <section>
            <div className="bar">
              <h2>Sổ địa chỉ</h2>
              <Link to="/account/addresses" className="btn btn-line btn-small">Thêm hoặc sửa</Link>
            </div>
            {addresses.length === 0 ? (
              <p className="lead">Lưu địa chỉ một lần, lần sau chỉ cần chọn khi thanh toán.</p>
            ) : (
              <ul className="addresses">
                {addresses.map((address) => (
                  <li key={address.id}>
                    <div>
                      <h3>{address.recipientName}</h3>
                      <p>{address.phone}</p>
                      <p>{[address.street, address.ward, address.district, address.city].filter(Boolean).join(', ')}</p>
                      {address.isDefault && <p className="good">Địa chỉ mặc định</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </>
  )
}
