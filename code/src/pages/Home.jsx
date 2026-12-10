import { Link } from 'react-router-dom'
import {
  HandCoins,
  Users,
  CheckCircle2,
  Banknote,
  Coins,
  ArrowLeft,
  CalendarDays,
  MapPin,
  TrendingUp,
  Layers,
  ShieldCheck,
  FileCheck2,
  Images,
  Film,
  Play,
} from 'lucide-react'
import { useMemo } from 'react'
import { useLiveShared } from '../lib/useLive'
import { usePhases, useTotals, useSettings } from '../hooks/useData'
import {
  clampPct,
  fmtDate,
  num,
  phaseLabel,
  phaseRaised,
  phaseTargetEq,
  phaseWorkProgress,
  shortMoney,
  sortPhasesDesc,
} from '../format'
import ProgressBar from '../components/ProgressBar'
import StatusBadge from '../components/StatusBadge'
import SafeImage from '../components/SafeImage'
import NewsTicker from '../components/NewsTicker'
import { normalizeNewsItem } from '../lib/project-data'

const HERO_IMG =
  'https://api.whacka.app/storage/v1/object/public/app-images/11c72e1d-54bb-4024-9ff2-0bf044b100b8/71968deb-30e9-4619-b2e5-9581c401038f.jpg'

function StatCard({ icon: Icon, label, value, sub, delay, tone = 'sky' }) {
  const tones = {
    sky: 'bg-sky-50 text-sky-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    amber: 'bg-amber-50 text-amber-600',
  }
  return (
    <div
      className="card p-4 md:p-5 rise hover:-translate-y-0.5 hover:shadow-lg transition-all duration-300"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tones[tone]}`}>
        <Icon size={17} />
      </div>
      <div className="mt-3 text-xl md:text-2xl font-display font-extrabold text-slate-900 tabular-nums">
        {value}
      </div>
      <div className="text-[11px] font-bold text-slate-500 mt-1">{label}</div>
      {sub && <div className="text-[10px] text-sky-600 font-semibold mt-1.5">{sub}</div>}
    </div>
  )
}

export default function HomePage({ onDonate }) {
  const { phases, loading } = usePhases()
  const totals = useTotals()
  const settings = useSettings()
  const { data: newsData } = useLiveShared('news', { order: '-date', limit: 3 })
  const news = (newsData || []).map(normalizeNewsItem)
  const { data: mediaData } = useLiveShared('media', { order: 'sort_order' })
  const media = mediaData || []

  const rate = settings.sar_rate
  // العرض من الأحدث إلى الأقدم: المسارات والمراحل المتقدمة في المقدمة دائماً
  const phasesDesc = useMemo(() => sortPhasesDesc(phases), [phases])
  const active =
    [...phases].reverse().find((p) => p.status === 'active') || phases[phases.length - 1] || null
  const raised = active ? phaseRaised(totals.byPhase, active.id, rate) : { yer: 0, sar: 0, eq: 0 }
  const target = active ? phaseTargetEq(active, rate) : 0
  const pct = phaseWorkProgress(active)
  const remaining = Math.max(0, target - raised.eq)
  const completed = phases.filter((p) => p.status === 'completed').length

  return (
    <div className="pb-28 md:pb-12">
      {/* شريط الأخبار المتحرك */}
      <NewsTicker />

      {/* الواجهة الرئيسية */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-[0.07]"
          style={{ backgroundImage: `url(${HERO_IMG})` }}
        />
        <div className="absolute -top-24 -left-16 w-72 h-72 rounded-full bg-sky-200/50 blur-3xl" />
        <div className="absolute -bottom-28 -right-10 w-80 h-80 rounded-full bg-emerald-200/40 blur-3xl" />

        <div className="relative max-w-[1400px] mx-auto w-full px-4 md:px-8 py-9 md:py-16">
          <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-8 lg:gap-12 items-center">
            <div className="rise">
              <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 border border-sky-200 px-3 py-1.5 text-[11px] font-bold text-sky-700">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />
                مبادرة مجتمعية موثوقة
              </div>
              <h1 className="font-display text-[29px] leading-[1.35] md:text-[46px] md:leading-[1.25] font-extrabold mt-4 text-slate-900">
                مبادرة <span className="accent-text">سبيل الخير - كحلان</span>
                <br /> رصف طريق نقيل حصن كحلان (بيت السباعي)
              </h1>
              <p className="mt-4 text-[13.5px] md:text-base leading-relaxed text-slate-600 max-w-xl">
                منصة مجتمعية موثقة لتوثيق وتتبع مساهمات وتبرعات أهالي الخير في رصف طريق نقيل حصن كحلان الطريق الرئيسية لأربع قرى (بيت السباعي - الشياح - بيت الأقرع - شمظة) بمراحل واضحة وشفافة
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button onClick={onDonate} className="btn-primary">
                  <HandCoins size={18} />
                  تبرع الآن
                </button>
                <Link to="/phases" className="btn-outline">
                  <Layers size={17} />
                  استعراض المراحل
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[11px] font-bold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-500" /> سجل مفتوح لكل مساهمة
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileCheck2 size={14} className="text-sky-500" /> توثيق مصوّر بالمراحل
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users size={14} className="text-indigo-500" /> خيارات الاسم الأربعة
                </span>
              </div>
            </div>

            {/* بطاقة المرحلة الجارية */}
            <div className="rise" style={{ animationDelay: '120ms' }}>
              <div className="card p-5 md:p-6 ring-1 ring-sky-100">
                {loading && !active ? (
                  <div className="space-y-3 animate-pulse">
                    <div className="h-4 w-2/3 bg-slate-100 rounded" />
                    <div className="h-3 w-1/2 bg-slate-100 rounded" />
                    <div className="h-3 w-full bg-slate-100 rounded-full" />
                  </div>
                ) : active ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-400">
                        المرحلة الجارية · {phaseLabel(active)}
                      </span>
                      <StatusBadge status={active.status} />
                    </div>
                    <h2 className="font-display text-lg md:text-xl font-bold text-slate-900 mt-2 leading-snug">
                      {active.title}
                    </h2>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-2 flex-wrap font-semibold">
                      {active.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} className="text-sky-500" /> {active.location}
                        </span>
                      )}
                      {active.end_date && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={12} className="text-sky-500" /> ينتهي{' '}
                          {fmtDate(active.end_date)}
                        </span>
                      )}
                    </div>

                    <div className="mt-5">
                      <div className="flex items-end justify-between mb-2">
                        <span className="flex flex-col items-start">
                          <span className="text-[32px] font-display font-extrabold text-sky-600 tabular-nums leading-none">
                            {pct}%
                          </span>
                          <span className="text-[10px] text-slate-400 mt-1 font-semibold">
                            نسبة الإنجاز
                          </span>
                        </span>
                        <span className="text-[11px] text-slate-500 font-bold">
                          {num(raised.yer)} ر.ي + {num(raised.sar)} ر.س
                        </span>
                      </div>
                      <ProgressBar percent={pct} height={14} />
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-5">
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3">
                        <div className="text-[10px] text-emerald-700 font-bold">المُجمَّع</div>
                        <div className="text-sm font-extrabold text-slate-900 mt-0.5 tabular-nums">
                          {shortMoney(raised.yer)}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          + {shortMoney(raised.sar, 'SAR')}
                        </div>
                      </div>
                      <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-3">
                        <div className="text-[10px] text-sky-700 font-bold">المطلوب</div>
                        <div className="text-sm font-extrabold text-slate-900 mt-0.5 tabular-nums">
                          {shortMoney(active.target_yer)}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          + {shortMoney(active.target_sar, 'SAR')}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-500">المتبقي للهدف</span>
                      <span className="text-emerald-600 tabular-nums">{shortMoney(remaining)} (معادل)</span>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-6 text-sm text-slate-400">
                    لا توجد مراحل منشورة بعد.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* البطاقات الإحصائية */}
      <section className="max-w-[1400px] mx-auto w-full px-4 md:px-8 -mt-4 md:-mt-6 relative z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <StatCard
            icon={Banknote}
            label="إجمالي التبرعات بالريال اليمني"
            value={num(totals.yer)}
            sub="ريال يمني (YER)"
            tone="sky"
            delay={0}
          />
          <StatCard
            icon={Coins}
            label="إجمالي التبرعات بالريال السعودي"
            value={num(totals.sar)}
            sub="ريال سعودي (SAR)"
            tone="emerald"
            delay={70}
          />
          <StatCard
            icon={Users}
            label="عدد التبرعات المسجّلة"
            value={num(totals.count)}
            sub="سجل مفتوح للجميع"
            tone="indigo"
            delay={140}
          />
          <StatCard
            icon={CheckCircle2}
            label="مراحل مكتملة"
            value={`${num(completed)} / ${num(phases.length)}`}
            sub={`معادل التحويل: 1 ر.س = ${num(rate)} ر.ي`}
            tone="amber"
            delay={210}
          />
        </div>
      </section>

      {/* المراحل — ترتيب تنازلي: الأحدث أولاً */}
      <section className="max-w-[1400px] mx-auto w-full px-4 md:px-8 mt-9 md:mt-14">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-extrabold text-slate-900">
              مراحل المشروع
            </h2>
            <p className="text-[12px] text-slate-500 mt-1 font-semibold">
              مرتبة من الأحدث إلى الأقدم — كل مرحلة ومسار بحالته ونسبة تبرعاته ومعرض توثيقه
            </p>
          </div>
          <Link
            to="/phases"
            className="shrink-0 inline-flex items-center gap-1 text-[12px] font-bold text-sky-600 hover:gap-2 transition-all"
          >
            عرض الكل <ArrowLeft size={14} />
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-3 md:gap-4">
          {phasesDesc.map((p, i) => {
            const r = phaseRaised(totals.byPhase, p.id, rate)
            const t = phaseTargetEq(p, rate)
            const pp = clampPct(r.eq, t)
            return (
              <Link
                key={p.id}
                to="/phases"
                className="card p-5 hover:border-sky-300 hover:-translate-y-0.5 hover:shadow-lg transition-all group rise"
                style={{ animationDelay: `${i * 70}ms` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold text-sky-600 bg-sky-50 rounded-lg px-2 py-1">
                    {p.label}
                    <span className="text-sky-400 font-bold"> · {p.code}</span>
                  </span>
                  <StatusBadge status={p.status} />
                </div>
                <h3 className="font-bold text-[14px] text-slate-900 mt-3 leading-snug group-hover:text-sky-700 transition-colors">
                  {p.title}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                  {p.description}
                </p>
                <div className="mt-4">
                  <ProgressBar percent={pp} height={8} />
                  <div className="flex justify-between text-[10px] font-bold text-slate-500 mt-2">
                    <span className="text-sky-600">{pp}%</span>
                    <span className="tabular-nums">
                      {shortMoney(r.eq)} / {shortMoney(t)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Images size={11} className="text-emerald-500" />
                    {media.filter((m) => m.phase_id === p.id).length} صورة/فيديو
                  </span>
                  <span className="text-sky-600">المعرض</span>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* الأخبار */}
      <section className="max-w-[1400px] mx-auto w-full px-4 md:px-8 mt-10 md:mt-14">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-extrabold text-slate-900">
              آخر الأخبار والتحديثات
            </h2>
            <p className="text-[12px] text-slate-500 mt-1 font-semibold">
              مستجدات العمل الميداني والتقارير المالية الدورية
            </p>
          </div>
          <Link
            to="/news"
            className="shrink-0 inline-flex items-center gap-1 text-[12px] font-bold text-sky-600 hover:gap-2 transition-all"
          >
            كل الأخبار <ArrowLeft size={14} />
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-3 md:gap-4">
          {news.length === 0 && (
            <div className="md:col-span-3 rounded-2xl border border-dashed border-slate-300 bg-white py-10 text-center text-sm text-slate-400">
              لا توجد أخبار منشورة بعد.
            </div>
          )}
          {news.map((n, i) => (
            <article
              key={n.id}
              className="card overflow-hidden hover:border-sky-300 hover:shadow-lg transition-all rise"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              {n.cover_image && (
                <SafeImage
                  src={n.cover_image}
                  alt={n.title}
                  wrapperClassName="aspect-[16/9]"
                  className="w-full h-full object-cover"
                  fallbackText={n.title}
                />
              )}
              {n.images.length > 1 && (
                <div className="flex gap-1.5 px-3 pt-2">
                  {n.images.slice(1).map((url, imageIndex) => (
                    <SafeImage
                      key={`${url}-${imageIndex}`}
                      src={url}
                      alt={`${n.title} - ${imageIndex + 2}`}
                      wrapperClassName="w-10 aspect-square rounded-md"
                      className="w-full h-full object-cover"
                    />
                  ))}
                </div>
              )}
              <div className="p-4">
                <div className="flex items-center gap-2 text-[10px] font-bold">
                  <span
                    className={`px-2 py-0.5 rounded-md ${
                      n.category === 'project'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-sky-50 text-sky-700'
                    }`}
                  >
                    {n.category === 'project' ? 'مشروع قادم' : n.category === 'report' ? 'تقرير' : 'خبر'}
                  </span>
                  <span className="text-slate-400 inline-flex items-center gap-1">
                    <TrendingUp size={11} /> {fmtDate(n.date)}
                  </span>
                </div>
                <h3 className="font-bold text-[14px] text-slate-900 mt-2 leading-snug line-clamp-2">
                  {n.title}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                  {n.content}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* مكتبة الوسائط */}
      <section className="max-w-[1400px] mx-auto w-full px-4 md:px-8 mt-10 md:mt-14">
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-extrabold text-slate-900">
              من مكتبة الوسائط
            </h2>
            <p className="text-[12px] text-slate-500 mt-1 font-semibold">
              صور ومقاطع توثيق أعمال الرصف — الصور والفيديوهات في أقسام مستقلة داخل المكتبة
            </p>
          </div>
          <Link
            to="/media"
            className="shrink-0 inline-flex items-center gap-1 text-[12px] font-bold text-sky-600 hover:gap-2 transition-all"
          >
            المكتبة كاملة <ArrowLeft size={14} />
          </Link>
        </div>

        {media.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-10 text-center text-sm text-slate-400">
            لا توجد وسائط مضافة بعد.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 md:gap-3">
            {media.slice(0, 6).map((m, i) => (
              <Link
                key={m.id || i}
                to="/media"
                className="group relative rounded-2xl overflow-hidden border border-slate-200 bg-white block rise"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                {m.media_type === 'video_url' ? (
                  <div className="aspect-[4/3] flex items-center justify-center bg-gradient-to-br from-sky-100 via-sky-50 to-emerald-100">
                    <span className="w-9 h-9 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <Play size={15} fill="currentColor" />
                    </span>
                  </div>
                ) : (
                  <SafeImage
                    src={m.url}
                    alt={m.caption || 'صورة توثيقية'}
                    wrapperClassName="aspect-[4/3]"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    fallbackText={m.caption}
                  />
                )}
                <div className="absolute top-1.5 left-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[8px] font-extrabold text-sky-700">
                    {m.media_type === 'video_url' ? <Film size={8} /> : <Images size={8} />}
                    {m.media_type === 'video_url' ? 'فيديو' : 'صورة'}
                  </span>
                </div>
                {String(m.caption || '').trim() && (
                  <div className="px-2 py-1.5">
                    <p className="text-[10px] font-semibold text-slate-600 line-clamp-1">
                      {m.caption}
                    </p>
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* شفافية */}
      <section className="max-w-[1400px] mx-auto w-full px-4 md:px-8 mt-10 md:mt-14">
        <div className="card p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 bg-gradient-to-l from-sky-50 to-emerald-50/60">
          <div>
            <h3 className="font-display text-lg md:text-xl font-extrabold text-slate-900">
              الشفافية أولاً
            </h3>
            <p className="text-[12px] md:text-sm text-slate-600 mt-1.5 max-w-lg leading-relaxed">
              كل تبرع يُسجَّل بالاسم الصريح أو «فاعل خير» أو «فاعلة خير» أو «عن طريق الأخ / فلان»
              بحسب رغبة المتبرع، ويُعرض في سجل مفتوح يمكن البحث فيه وتصفيته بحسب المرحلة.
            </p>
          </div>
          <Link to="/donors" className="btn-outline shrink-0">
            <Users size={17} />
            سجل المتبرعين
          </Link>
        </div>
      </section>

      <footer className="max-w-[1400px] mx-auto w-full px-4 md:px-8 mt-10 pb-4 text-center">
        <p className="text-[10px] text-slate-400 leading-relaxed">
          مبادرة سبيل الخير — كحلان لرصف الطرق · منصة مجتمعية لتوثيق التبرعات
        </p>
        <p className="text-[10px] text-slate-400 leading-relaxed">
          مبادرة سبيل الخير - كحلان لرصف طريق نقيل حصن كحلان وخدمة مناطق بيت السباعي، الشياح، بيت الأقرع، وشمظة في عزلة كحلان - مديرية الرضمة - محافظة إب. يهدف المشروع إلى تسهيل حركة الأهالي والمركبات، وتخفيف مشقة التنقل في طريق كحلان، ودعم الأعمال الخيرية والتبرعات المجتمعية لخدمة المنطقة وأهلها.
        </p>
      </footer>
    </div>
  )
}
