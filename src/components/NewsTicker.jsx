import { Link } from 'react-router-dom'
import { Megaphone, Radio } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { fmtDate } from '../format'

// أنماط شارة كل نوع خبر في الشريط
const BADGE = {
  news: { label: 'خبر', cls: 'bg-sky-100 text-sky-700' },
  project: { label: 'مشروع', cls: 'bg-emerald-100 text-emerald-700' },
  alert: { label: 'تنبيه', cls: 'bg-amber-100 text-amber-700' },
}

// شريط إخباري متحرك — يقرأ من قائمة «ticker» القابلة للتعديل من لوحة التحكم،
// وإن كانت القائمة فارغة يعود تلقائياً إلى آخر الأخبار المنشورة.
export default function NewsTicker() {
  const { data: customData } = useLiveShared('ticker', { order: 'sort_order' })
  const { data: newsData } = useLiveShared('news', { order: '-date', limit: 12 })

  const custom = (customData || [])
    .filter((t) => t.active !== false && String(t.text || '').trim())
    .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0))

  const items = custom.length
    ? custom.map((t) => ({
        id: t.id,
        text: String(t.text).trim(),
        badge: BADGE[t.badge] ? t.badge : 'news',
        date: t.date || '',
      }))
    : (newsData || []).map((n) => ({
        id: n.id,
        text: n.title,
        badge: n.category === 'project' ? 'project' : 'news',
        date: n.date,
      }))

  if (!items.length) return null

  // نُكرّر العناصر حتى يمتلئ الشريط، ثم ننسخ المجموعة مرة واحدة لحلقة متصلة بلا فجوات
  const repeats = Math.max(1, Math.ceil(7 / items.length))
  const base = []
  for (let r = 0; r < repeats; r++) {
    for (const it of items) base.push({ ...it, key: `${it.id}-${r}` })
  }
  const loop = [...base, ...base]
  const duration = Math.min(90, Math.max(26, base.length * 8))

  return (
    <div className="bg-white border-b border-slate-200">
      <div className="max-w-[1400px] mx-auto w-full px-4 md:px-8 py-2 flex items-center gap-3">
        <div className="shrink-0 inline-flex items-center gap-2 rounded-full bg-gradient-to-l from-sky-600 to-emerald-600 text-white px-3 py-1.5 text-[11px] font-extrabold shadow-sm">
          <Radio size={13} className="animate-pulse" />
          <span className="hidden sm:inline">آخر المستجدات</span>
          <span className="sm:hidden">مستجدات</span>
        </div>

        <div className="ticker-wrap relative flex-1 min-w-0 overflow-hidden ticker-fade">
          <div className="ticker-track" dir="rtl" style={{ animationDuration: `${duration}s` }}>
            {loop.map((n) => {
              const badge = BADGE[n.badge] || BADGE.news
              return (
                <Link
                  key={n.key}
                  to="/news"
                  className="inline-flex items-center gap-2 whitespace-nowrap px-4 text-[12px] font-bold text-slate-700 hover:text-sky-700 transition-colors"
                >
                  <span className={`text-[9px] px-1.5 py-0.5 rounded ${badge.cls}`}>
                    {badge.label}
                  </span>
                  <Megaphone size={11} className="text-amber-500 shrink-0" />
                  <span>{n.text}</span>
                  {n.date && (
                    <span className="text-[10px] text-slate-400 font-semibold">
                      {fmtDate(n.date)}
                    </span>
                  )}
                  <span className="text-sky-300 px-1">•</span>
                </Link>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
