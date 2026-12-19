import { Link } from 'react-router'
import { CheckIcon } from './Icons'

const STEPS = [
  { label: 'Giỏ hàng', to: '/cart' },
  { label: 'Thanh toán', to: '/checkout' },
  { label: 'Hoàn tất' },
]

// current: 1 = Giỏ hàng, 2 = Thanh toán, 3 = Hoàn tất. Bước đã qua có thể bấm để quay lại.
export function CheckoutSteps({ current }) {
  return (
    <nav aria-label="Các bước đặt hàng">
      <ol className="flex items-center gap-2 sm:gap-3">
        {STEPS.map((step, index) => {
          const number = index + 1
          const done = number < current
          const active = number === current
          const content = (
            <>
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold transition ${
                  done
                    ? 'bg-brand-600 text-white'
                    : active
                      ? 'bg-brand-600 text-white ring-4 ring-brand-100'
                      : 'bg-surface-muted text-text-muted'
                }`}
              >
                {done ? <CheckIcon className="size-4" /> : number}
              </span>
              <span
                className={`text-sm ${
                  active ? 'font-semibold text-ink' : done ? 'font-medium text-brand-700' : 'text-text-muted'
                } ${active ? '' : 'hidden sm:inline'}`}
              >
                {step.label}
              </span>
            </>
          )

          return (
            <li key={step.label} className="flex min-w-0 items-center gap-2 sm:gap-3" aria-current={active ? 'step' : undefined}>
              {done && step.to ? (
                <Link to={step.to} className="flex items-center gap-2 rounded-lg hover:opacity-80">
                  {content}
                </Link>
              ) : (
                <span className="flex items-center gap-2">{content}</span>
              )}
              {number < STEPS.length && (
                <span
                  aria-hidden="true"
                  className={`h-0.5 w-6 rounded-full sm:w-12 ${done ? 'bg-brand-600' : 'bg-border-strong'}`}
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
