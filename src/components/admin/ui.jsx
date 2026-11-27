export function Field({ label, children, hint, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="block text-[10px] text-slate-400 mt-1">{hint}</span>}
    </label>
  )
}

export function AdminCard({ title, desc, children, action }) {
  return (
    <section className="card p-5 md:p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-base md:text-lg font-bold text-slate-900">{title}</h2>
          {desc && <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{desc}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Notice({ kind = 'ok', children }) {
  if (!children) return null
  const tone =
    kind === 'error'
      ? 'bg-red-50 border-red-200 text-red-700'
      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
  return (
    <div className={`rounded-xl border px-3 py-2.5 text-[12px] font-bold ${tone} mb-3`}>
      {children}
    </div>
  )
}

export function RowActions({ onEdit, onDelete }) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      {onEdit && (
        <button
          onClick={onEdit}
          className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          تعديل
        </button>
      )}
      {onDelete && (
        <button
          onClick={onDelete}
          className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
        >
          حذف
        </button>
      )}
    </div>
  )
}
