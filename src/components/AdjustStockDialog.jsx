import { useEffect, useId, useRef, useState } from 'react'
import { FormError } from './FormError'
import { validateAdjustment } from '../utils/inventory'

// Hộp thoại nhập/xuất kho cho 1 sản phẩm. onSave({ delta, reason }) phải trả
// Promise; lỗi từ server hiện ngay trong hộp thoại.
export function AdjustStockDialog({ item, onClose, onSave }) {
  const ref = useRef(null)
  const titleId = useId()
  const [mode, setMode] = useState('in') // 'in' nhập thêm | 'out' xuất bớt
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState('')

  const open = Boolean(item)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const current = item?.quantity ?? 0
  const qty = amount === '' ? Number.NaN : Number(amount)
  const delta = mode === 'in' ? qty : -qty
  const validation = amount === '' ? 'Vui lòng nhập số lượng.' : qty <= 0 ? 'Số lượng phải lớn hơn 0.' : validateAdjustment({ current, delta, reason })
  const preview = Number.isInteger(delta) ? current + delta : null

  const close = () => {
    if (saving) return
    onClose()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setTouched(true)
    if (validation) return
    setSaving(true)
    setServerError('')
    try {
      await onSave({ delta, reason: reason.trim() })
    } catch (err) {
      setServerError(err.message || 'Không lưu được điều chỉnh.')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === ref.current) close()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-card border border-border bg-surface p-0 text-ink shadow-xl open:animate-pop-in"
    >
      {item && (
        <form className="space-y-4 p-6" onSubmit={handleSubmit} noValidate>
          <div>
            <h2 id={titleId} className="text-lg font-medium">Điều chỉnh tồn kho</h2>
            <p className="mt-1 line-clamp-2 text-sm text-text-muted">{item.name}</p>
          </div>

          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Loại điều chỉnh">
            {[
              { value: 'in', label: 'Nhập thêm' },
              { value: 'out', label: 'Xuất bớt' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={mode === option.value}
                className={`min-h-11 rounded-control border px-3 py-2 text-sm font-medium transition ${
                  mode === option.value ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-border text-text-secondary'
                }`}
                onClick={() => setMode(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor={`${titleId}-qty`} className="label">Số lượng</label>
            <input
              id={`${titleId}-qty`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <label htmlFor={`${titleId}-reason`} className="label">Lý do</label>
            <input
              id={`${titleId}-reason`}
              type="text"
              maxLength={255}
              className="input"
              placeholder="Ví dụ: Nhập hàng từ nhà cung cấp"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <p className="rounded-control bg-surface-muted px-4 py-3 text-sm">
            Tồn hiện tại <strong>{current}</strong>
            {preview !== null && (
              <>
                {' '}→ tồn mới <strong className={preview < 0 ? 'text-error-text' : 'text-brand-600'}>{preview}</strong>
              </>
            )}
          </p>

          <FormError message={serverError || (touched ? validation : '')} />

          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={close} disabled={saving}>
              Hủy
            </button>
            <button type="submit" className="btn-primary" disabled={saving || (touched && Boolean(validation))}>
              {saving ? 'Đang lưu...' : 'Lưu'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
