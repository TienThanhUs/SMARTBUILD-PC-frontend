import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FormError } from '../../components/FormError'
import { PasswordInput } from '../../components/PasswordInput'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting] = useState(false)

  if (!token) {
    return (
      <div className="space-y-5">
        <FormError message="Chức năng chưa được hỗ trợ" />
        <Link to="/forgot-password" className="link">
          Gửi lại liên kết
        </Link>
      </div>
    )
  }

  const onSubmit = (e) => {
    e.preventDefault()
    setError('Chức năng chưa được hỗ trợ')
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <h1>Đặt lại mật khẩu</h1>
        <p className="muted mt-1">Mật khẩu mới dùng cho lần đăng nhập sau.</p>
      </div>

      <div>
        <label htmlFor="password" className="label">Mật khẩu mới</label>
        <PasswordInput
          id="password"
          name="password"
          required
          autoComplete="new-password"
          aria-describedby="reset-password-hint"
          placeholder="Tối thiểu 8 ký tự"
          value={password}
          onChange={(e) => {
            if (error) setError('')
            setPassword(e.target.value)
          }}
        />
        <p id="reset-password-hint" className="muted mt-1">Mật khẩu cần ít nhất 8 ký tự.</p>
      </div>

      <div>
        <label htmlFor="confirm" className="label">Nhập lại mật khẩu mới</label>
        <PasswordInput
          id="confirm"
          name="confirm"
          required
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu mới"
          value={confirm}
          onChange={(e) => {
            if (error) setError('')
            setConfirm(e.target.value)
          }}
        />
      </div>

      {error && <FormError message={error} className="mt-2" />}

      <button type="submit" className="btn w-full" disabled={submitting}>
        {submitting ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
      </button>

      <p className="flex flex-wrap items-center gap-x-2">
        <Link to="/login" className="link">
          Quay lại đăng nhập
        </Link>
      </p>
    </form>
  )
}
