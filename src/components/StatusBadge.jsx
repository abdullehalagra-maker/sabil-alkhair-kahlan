import { statusOf } from '../format'

export default function StatusBadge({ status, className = '' }) {
  const s = statusOf(status)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${s.bg} ${s.tone} ${s.ring} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  )
}
