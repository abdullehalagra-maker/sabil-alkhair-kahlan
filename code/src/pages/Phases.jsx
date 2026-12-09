import { useLiveShared } from '../lib/useLive'
import { CalendarDays, MapPin, Target, HandCoins, Images, Compass } from 'lucide-react'
import { usePhases, useSettings, useTotals } from '../hooks/useData'
import {
  fmtDate,
  num,
  phaseRaised,
  phaseTargetEq,
  phaseWorkProgress,
  shortMoney,
  sortPhasesDesc,
} from '../format'
import ProgressBar from '../components/ProgressBar'
import StatusBadge from '../components/StatusBadge'
import MediaGallery from '../components/MediaGallery'

export default function PhasesPage({ onDonate }) {
  const { phases, loading } = usePhases()
  const totals = useTotals()
  const settings = useSettings()
  const { data: mediaData } = useLiveShared('media', { order: 'sort_order' })
  const media = mediaData || []

  const rate = settings.sar_rate
  // الأحدث أولاً: المراحل والمسارات المتقدمة في المقدمة (6.2 · 6.1 · 5 · 4 ...)
  const phasesDesc = sortPhasesDesc(phases)

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 md:px-8 py-6 md:py-10 pb-28 md:pb-12">
      <header className="mb-7 rise">
        <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 border border-sky-200 px-3 py-1.5 text-[11px] font-bold text-sky-700">
          <Images size={13} /> التوثيق المرئي والمراحل
        </div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 mt-3">
          مراحل تنفيذ المشروع
        </h1>
        <p className="text-[12px] md:text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
          المراحل والمسارات مرتبة من الأحدث إلى الأقدم، والمرحلة ذات المسارين تظهر مستقلة برقم
          ترتيبها (5.1 و5.2 مثلًا): حالة كل مرحلة، ونسبة التبرع، والمبالغ بالريال اليمني والسعودي،
          ومعرض صور وفيديو يوثّق العمل قبل وأثناء وبعد الرصف.
        </p>
      </header>

      {loading && phases.length === 0 && (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card h-48 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && phases.length === 0 && (
        <div className="card p-10 text-center text-slate-400 text-sm">
          لم تُضف أي مرحلة بعد. يمكن للمشرف إضافتها من لوحة التحكم.
        </div>
      )}

      <div className="relative">
        {/* الخط الزمني */}
        <div className="hidden md:block absolute top-0 bottom-0 right-[27px] w-px bg-gradient-to-b from-sky-300 via-emerald-200 to-transparent" />

        <div className="space-y-5 md:space-y-7">
          {phasesDesc.map((p, i) => {
            const r = phaseRaised(totals.byPhase, p.id, rate)
            const t = phaseTargetEq(p, rate)
            const pct = phaseWorkProgress(p)
            const items = media.filter((m) => m.phase_id === p.id)
            return (
              <section
                key={p.id}
                className="relative md:pr-20 rise"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                {/* نقطة الخط الزمني */}
                <div className="hidden md:flex absolute right-0 top-6 w-14 h-14 rounded-2xl bg-white border border-sky-200 shadow-sm items-center justify-center">
                  <span className="font-display font-extrabold text-sky-600 text-lg">{p.code}</span>
                </div>

                <div className="card p-5 md:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-extrabold text-sky-600 bg-sky-50 rounded-lg px-2 py-1">
                          {p.label}
                        </span>
                        <StatusBadge status={p.status} />
                      </div>
                      <h2 className="font-display text-lg md:text-xl font-bold text-slate-900 mt-2 leading-snug">
                        {p.title}
                      </h2>
                    </div>
                    <div className="text-left">
                      <div className="text-2xl font-display font-extrabold text-sky-600 tabular-nums leading-none">
                        {pct}%
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 font-semibold">نسبة الإنجاز</div>
                    </div>
                  </div>

                  <p className="text-[12px] md:text-[13px] text-slate-600 leading-relaxed mt-3">
                    {p.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-[11px] text-slate-500 font-semibold">
                    {p.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} className="text-sky-500" /> {p.location}
                      </span>
                    )}
                    {(p.start_date || p.end_date) && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={12} className="text-sky-500" /> {fmtDate(p.start_date)} —{' '}
                        {fmtDate(p.end_date)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Images size={12} className="text-emerald-500" /> {items.length} وسائط
                    </span>
                  </div>

                  <div className="mt-4">
                    <ProgressBar percent={pct} height={10} />
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5">
                        <div className="text-[10px] text-emerald-700 font-bold">المُجمَّع</div>
                        <div className="text-[13px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                          {num(r.yer)} <span className="text-[10px] text-slate-500">ر.ي</span>
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">{num(r.sar)} ر.س</div>
                      </div>
                      <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-2.5">
                        <div className="text-[10px] text-sky-700 font-bold">المطلوب</div>
                        <div className="text-[13px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                          {num(p.target_yer)} <span className="text-[10px] text-slate-500">ر.ي</span>
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          {num(p.target_sar)} ر.س
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                        <div className="text-[10px] text-slate-500 font-bold">المتبقي</div>
                        <div className="text-[13px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                          {shortMoney(Math.max(0, t - r.eq))}
                        </div>
                        <div className="text-[10px] text-slate-400">معادل</div>
                      </div>
                      <div className="flex items-stretch">
                        {p.status !== 'completed' ? (
                          <button
                            onClick={onDonate}
                            className="btn-primary text-[12px] px-3 py-2 w-full self-center"
                          >
                            <HandCoins size={15} /> تبرع
                          </button>
                        ) : (
                          <div className="w-full rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-[11px] font-bold py-2 px-2 text-center self-center">
                            اكتملت بفضل الداعمين
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-[12px] font-bold text-slate-700 inline-flex items-center gap-1.5">
                        <Images size={14} className="text-sky-500" /> معرض التوثيق
                      </h3>
                      <span className="text-[10px] text-slate-400 inline-flex items-center gap-1 font-semibold">
                        <Target size={11} /> قبل / أثناء / بعد
                      </span>
                    </div>
                    {p.status === 'planning' && (
                      <div className="mb-3 flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11.5px] text-slate-600 leading-relaxed">
                        <Compass size={14} className="mt-0.5 shrink-0 text-slate-400" />
                        <span>
                          المخطط المستقبلي لهذه المرحلة قيد الإعداد — ستُضاف الصور والمخططات فور
                          اعتمادها من اللجنة.
                        </span>
                      </div>
                    )}
                    <MediaGallery items={items} emptyHint="لم تُرفع وسائط لهذه المرحلة بعد." />
                  </div>
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
