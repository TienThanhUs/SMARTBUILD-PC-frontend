import { ChevronLeftIcon, ChevronRightIcon } from './Icons'

// Phân trang Trước/Sau. `page` tính từ 0 như Spring.
export function Pagination({ page, totalPages, onChange, disabled = false }) {
  if (totalPages <= 1) return null
  return (
    <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Phân trang">
      <button
        type="button"
        className="btn-secondary"
        disabled={disabled || page <= 0}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeftIcon className="size-4" />
        Trước
      </button>
      <span className="text-text-muted">
        Trang {page + 1} / {totalPages}
      </span>
      <button
        type="button"
        className="btn-secondary"
        disabled={disabled || page >= totalPages - 1}
        onClick={() => onChange(page + 1)}
      >
        Sau
        <ChevronRightIcon className="size-4" />
      </button>
    </nav>
  )
}
