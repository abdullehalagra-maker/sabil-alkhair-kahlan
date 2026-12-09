export default function ProgressBar({ percent = 0, height = 12, showLabel = false }) {
  const p = Math.max(0, Math.min(100, Math.round(percent)))
  return (
    <div className="w-full">
      <div
        className="w-full rounded-full overflow-hidden relative"
        style={{ height, background: '#e8eff7' }}
      >
        <div
          className="h-full rounded-full progress-shine transition-all duration-700 ease-out"
          style={{ width: `${p}%`, minWidth: p > 0 ? 8 : 0 }}
        />
      </div>
      {showLabel && (
        <div className="mt-1.5 text-[11px] text-slate-500 font-bold tracking-wide">
          {p}% من الهدف
        </div>
      )}
    </div>
  )
}
