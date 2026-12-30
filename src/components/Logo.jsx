import { Link } from 'react-router'

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="shrink-0 whitespace-nowrap text-xl font-bold">
      SmartBuild PC
    </Link>
  )
}
