import { Link } from 'react-router'

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="flex shrink-0 items-center gap-2 whitespace-nowrap font-bold tracking-tight">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-600 text-sm text-white">SB</span>
      <span className="text-base sm:text-lg">
        SmartBuild <span className="text-brand-600">PC</span>
      </span>
    </Link>
  )
}
