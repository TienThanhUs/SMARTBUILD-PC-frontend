import { useState } from 'react'
import { EMPTY_ADDRESS } from '../api/addresses'
import { FormError } from './FormError'

// Khớp validate của backend: ^(0|\+84)[0-9]{9}$
const PHONE_RE = /^(0|\+84)\d{9}$/

const FIELDS = [
  { name: 'receiverName', label: 'Họ tên người nhận', autoComplete: 'name' },
  { name: 'phone', label: 'Số điện thoại', autoComplete: 'tel', type: 'tel' },
  { name: 'province', label: 'Tỉnh / Thành phố', autoComplete: 'address-level1' },
  { name: 'district', label: 'Quận / Huyện', autoComplete: 'address-level2', optional: true },
  { name: 'ward', label: 'Phường / Xã', autoComplete: 'address-level3', optional: true },
  { name: 'street', label: 'Số nhà, tên đường', autoComplete: 'street-address', wide: true },
]

function validate(values) {
  const errors = {}
  for (const { name, label, optional } of FIELDS) {
    if (!optional && !values[name].trim()) errors[name] = `Vui lòng nhập ${label.toLowerCase()}.`
  }
  if (values.phone.trim() && !PHONE_RE.test(values.phone.replace(/\s/g, ''))) {
    errors.phone = 'Số điện thoại không hợp lệ.'
  }
  return errors
}

export function AddressForm({ initial, submitLabel = 'Lưu địa chỉ', onSubmit, onCancel }) {
  const [values, setValues] = useState({ ...EMPTY_ADDRESS, ...initial })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)

  const setField = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validate(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    setSubmitError('')
    try {
      await onSubmit(values)
    } catch (err) {
      setSubmitError(err.message || 'Không lưu được địa chỉ.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(({ name, label, autoComplete, type = 'text', wide, optional }) => (
          <div key={name} className={wide ? 'sm:col-span-2' : ''}>
            <label htmlFor={`addr-${name}`} className="label">
              {label}
              {optional && <span className="font-normal text-text-muted"> (không bắt buộc)</span>}
            </label>
            <input
              id={`addr-${name}`}
              type={type}
              className="input"
              autoComplete={autoComplete}
              value={values[name]}
              aria-invalid={Boolean(errors[name])}
              onChange={(event) => setField(name, event.target.value)}
            />
            {errors[name] && <p className="mt-1 text-xs text-error-text">{errors[name]}</p>}
          </div>
        ))}
      </div>

      <label className="flex items-center gap-2 text-sm text-text-secondary">
        <input
          type="checkbox"
          className="size-4 accent-brand-600"
          checked={values.isDefault}
          onChange={(event) => setField('isDefault', event.target.checked)}
        />
        Đặt làm địa chỉ mặc định
      </label>

      <FormError message={submitError} />

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Đang lưu...' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving}>
            Hủy
          </button>
        )}
      </div>
    </form>
  )
}
