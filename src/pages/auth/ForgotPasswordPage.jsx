import { useState } from 'react'
import { Link } from 'react-router'
import { FormError } from '../../components/FormError'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message] = useState('')
  const [error, setError] = useState('')
  const [submitting] = useState(false)

  const onSubmit = (e) => {
    e.preventDefault()
    setError('Chức năng chưa được hỗ trợ')
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <h1>Quên mật khẩu</h1>
        <p className="muted mt-1">Nhập email, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.</p>
      </div>

      {message ? (
        <div className="space-y-5">
          <p className="rounded-lg border border-success-border bg-success-bg px-3 py-2.5 text-sm font-medium text-success-text">
            {message}
          </p>
          <Link to="/login" className="btn w-full">
            Quay lại đăng nhập
          </Link>
        </div>
      ) : (
        <>
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              className="input"
              value={email}
              onChange={(e) => {
                if (error) setError('')
                setEmail(e.target.value)
              }}
            />
          </div>

          {error && <FormError message={error} className="mt-2" />}

          <button type="submit" className="btn w-full" disabled={submitting}>
            {submitting ? 'Đang gửi...' : 'Gửi liên kết đặt lại'}
          </button>

          <p>
            <Link to="/login" className="link">
              Quay lại đăng nhập
            </Link>
          </p>
        </>
      )}
    </form>
  )
}
