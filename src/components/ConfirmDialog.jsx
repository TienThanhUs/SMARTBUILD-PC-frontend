import { useEffect, useId, useRef } from 'react'
import { AlertCircleIcon } from './Icons'

// Hộp thoại xác nhận thay cho window.confirm. Dùng <dialog> gốc nên có sẵn
// giữ focus bên trong, đóng bằng Esc và nền mờ phía sau.
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null)
  const titleId = useId()
  const messageId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const confirmClass =
    tone === 'danger'
      ? 'inline-flex min-h-11 items-center justify-center rounded-control bg-error-text px-4 py-2.5 text-sm font-semibold text-surface transition hover:opacity-90 disabled:opacity-60'
      : 'btn-primary'

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={message ? messageId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
      onClick={(event) => {
        // Bấm ra ngoài khung (vào nền mờ) thì đóng.
        if (event.target === ref.current && !busy) onCancel()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-card border border-border bg-surface p-0 text-ink shadow-xl open:animate-pop-in"
    >
      <div className="space-y-4 p-6">
        <div className="flex gap-3">
          {tone === 'danger' && (
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-error-bg text-error-text">
              <AlertCircleIcon />
            </span>
          )}
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-medium">{title}</h2>
            {message && <p id={messageId} className="mt-1 text-sm text-text-muted">{message}</p>}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy} autoFocus>
            {cancelLabel}
          </button>
          <button type="button" className={confirmClass} onClick={onConfirm} disabled={busy}>
            {busy ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}
