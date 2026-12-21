import { useState } from 'react'
import { EyeIcon, EyeOffIcon } from './Icons'

export function PasswordInput({
  id,
  name,
  value,
  onChange,
  placeholder,
  autoComplete = 'current-password',
  required = false,
  className = '',
  disabled = false,
  ...rest
}) {
  const [show, setShow] = useState(false)

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        disabled={disabled}
        className={`input pr-12 ${className}`}
        {...rest}
      />
      <button
        type="button"
        onClick={() => setShow((prev) => !prev)}
        className="absolute inset-y-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-r-xl text-text-muted transition hover:text-ink"
        aria-label={show ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
        title={show ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
      >
        {show ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
      </button>
    </div>
  )
}
