import { AlertCircleIcon } from './Icons'

export function FormError({ message, className = '' }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className={`flex items-center gap-2 rounded-control border border-error-border bg-error-bg px-3 py-2.5 text-sm font-medium text-error-text ${className}`}
    >
      <AlertCircleIcon className="size-4 shrink-0 text-error-text" />
      <span>{message}</span>
    </div>
  )
}
