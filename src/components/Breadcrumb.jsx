import { Link } from 'react-router'
import { ChevronRightIcon } from './Icons'

export function Breadcrumb({ items }) {
  if (!items || items.length === 0) return null

  return (
    <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`} className="inline-flex min-w-0 items-center gap-1.5">
              {index > 0 && <ChevronRightIcon className="size-3.5 shrink-0 text-text-muted" aria-hidden="true" />}
              {isLast || !item.to ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={isLast ? 'truncate font-medium text-ink' : 'truncate'}
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.to}
                  className="inline-flex min-h-11 items-center rounded-md px-1 transition hover:text-brand-600 sm:min-h-0 sm:py-0.5"
                >
                  {item.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
