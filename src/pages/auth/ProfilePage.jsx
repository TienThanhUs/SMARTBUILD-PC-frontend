import { useEffect, useState } from 'react'
import { authApi } from '../../api/auth'
import { useAuth } from '../../auth/AuthContext'
import { FormError } from '../../components/FormError'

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
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="card p-6 space-y-4 animate-pulse">
          <div className="h-6 w-48 rounded bg-slate-200" />
          <div className="h-4 w-72 rounded bg-slate-100" />
          <div className="h-4 w-64 rounded bg-slate-100" />
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="card p-6 space-y-4">
          <FormError message={error} />
          <button type="button" onClick={handleRetry} className="btn-primary">
            Thử lại
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <section className="card p-6 space-y-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Hồ sơ cá nhân</h1>
          <p className="mt-1 text-sm text-text-muted">Thông tin tài khoản của bạn trên SmartBuild PC.</p>
        </div>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
          <div>
            <dt className="text-text-muted">Họ và tên</dt>
            <dd className="mt-1 font-medium text-ink">{profile?.fullName || '—'}</dd>
          </div>
          <div>
            <dt className="text-text-muted">Email</dt>
            <dd className="mt-1 font-medium text-ink">{profile?.email || '—'}</dd>
          </div>
          <div>
            <dt className="text-text-muted">Số điện thoại</dt>
            <dd className="mt-1 font-medium text-ink">{profile?.phone || '—'}</dd>
          </div>
          <div>
            <dt className="text-text-muted">Vai trò</dt>
            <dd className="mt-1 font-medium text-ink">{profile?.role || '—'}</dd>
          </div>
        </dl>
      </section>

      <section className="card p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">Sổ địa chỉ nhận hàng</h2>
          <p className="mt-1 text-sm text-text-muted">Danh sách địa chỉ giao hàng đã lưu.</p>
        </div>

        {addresses.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-text-muted">
            Bạn chưa có địa chỉ nhận hàng nào được lưu.
          </div>
        ) : (
          <ul className="space-y-3">
            {addresses.map((addr) => (
              <li key={addr.id} className="rounded-lg border border-border p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    {addr.recipientName} — {addr.phone}
                  </span>
                  {addr.isDefault && (
                    <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                      Mặc định
                    </span>
                  )}
                </div>
                <p className="mt-1 text-text-secondary">
                  {[addr.street, addr.ward, addr.district, addr.city].filter(Boolean).join(', ')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
