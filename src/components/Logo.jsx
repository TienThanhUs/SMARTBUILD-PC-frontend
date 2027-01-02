import { Link } from 'react-router'

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-xl font-bold">
      SmartBuild PC
    </Link>
  )
}
