import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  Filter,
  Users,
  HandCoins,
  Banknote,
  Coins,
  UserRound,
  Layers,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { projectSupabase } from '../lib/project-data'
import { usePhases } from '../hooks/useData'
import { useDonationContacts } from '../hooks/useDonationContacts'
import DonationDeliveryToggle from '../components/DonationDeliveryToggle'
import DonationWhatsAppButton from '../components/DonationWhatsAppButton'
import {
  CUR_NAME,
  displayNameFull,
  fmtDate,
  hasInKind,
  inKindList,
  money,
  nameInitial,
  num,
  sortPhasesDesc,
  statusOf,
} from '../format'

export default function DonorsPage() {
  const { data: donationsData, loading, error: donationsError } = useLiveShared('donations', {
    order: '-createdAt',
  })
  const { phases } = usePhases()

  const [q, setQ] = useState('')
  const [phaseFilter, setPhaseFilter] = useState('all')
  const [currencyFilter, setCurrencyFilter] = useState('all')
  const [isAdmin, setIsAdmin] = useState(false)
  const [deliveryError, setDeliveryError] = useState('')
  const { contacts, error: contactsError } = useDonationContacts(donationsData || [], isAdmin)

  useEffect(() => {
    if (!projectSupabase) return undefined
    projectSupabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setDeliveryError(error.message)
        return
      }
      setIsAdmin(data?.session?.user?.app_metadata?.role === 'admin')
    })
    const { data } = projectSupabase.auth.onAuthStateChange((_event, session) => {
      setIsAdmin(session?.user?.app_metadata?.role === 'admin')
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // الأحدث أولاً: تاريخ التبرع تنازلياً، وعند تساوي التاريخ يبقى الأحدث إدخالاً في الأعلى
  // (الخادم يُرجع السجلات بترتيب الإنشاء تنازلياً، والفرز هنا مستقر فيحفظ ذلك الترتيب)
  const donations = useMemo(() => {
    const list = [...(donationsData || [])]
    return list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
  }, [donationsData])

  const phaseName = useMemo(() => {
    const m = {}
    for (const p of phases) m[p.id] = p.label || p.title
    return m
  }, [phases])

  const rows = useMemo(() => {
    const needle = q.trim()
    return donations.filter((d) => {
      if (phaseFilter !== 'all' && d.phase_id !== phaseFilter) return false
      if (currencyFilter !== 'all' && d.currency !== currencyFilter) return false
      if (needle) {
        const hay = `${displayNameFull(d)} ${d.donor_name || ''} ${d.via_name || ''} ${
          d.phrase || ''
        } ${inKindList(d)
          .map((x) => `${x.item} ${x.unit}`)
          .join(' ')} ${phaseName[d.phase_id] || ''}`.toLowerCase()
        if (!hay.includes(needle.toLowerCase())) return false
      }
      return true
    })
  }, [donations, phaseFilter, currencyFilter, q, phaseName])
  const rowsWithContacts = useMemo(
    () =>
      rows.map((donation) => ({
        ...donation,
        donor_phone: contacts[donation.id] || donation.donor_phone || '',
      })),
    [rows, contacts],
  )

  const shownYer = rows
    .filter((r) => r.currency !== 'SAR')
    .reduce((s, r) => s + (Number(r.amount) || 0), 0)
  const shownSar = rows
    .filter((r) => r.currency === 'SAR')
    .reduce((s, r) => s + (Number(r.amount) || 0), 0)

  // الإجماليات تُحسب من الصفوف المعروضة فعلياً في الجدول (بعد المرحلة والبحث وتصفية العملة)
  // حتى تتطابق البطاقات العلوية تماماً مع عدد النتائج أسفل الصفحة
  const isAllPhases = phaseFilter === 'all'
  const scopePhase = isAllPhases ? null : phases.find((p) => p.id === phaseFilter) || null
  const uniqueDonors = new Set(rows.map((r) => displayNameFull(r))).size
  const inKindCount = rows.filter(hasInKind).length
  const scope = { yer: shownYer, sar: shownSar, count: rows.length }
  const scopeLabel = isAllPhases
    ? 'إجمالي المشروع العام — جميع المراحل'
    : `إجماليات ${scopePhase?.label || scopePhase?.title || 'المرحلة المختارة'} فقط`

  // المراحل والمسارات معروضة تنازلياً: الأحدث أولاً (6.2 · 6.1 · 5 · 4 ... حتى الأولى)
  // أي مرحلة أو مسار جديد يُدرج تلقائياً في بداية الشريط يميناً دون تعديل الكود
  const phaseBar = useMemo(() => sortPhasesDesc(phases), [phases])

  // عدد التبرعات لكل مرحلة محسوب من السجلات نفسها المعروضة في الأزرار
  const countByPhase = {}
  for (const d of donations) {
    if (!d.phase_id) continue
    countByPhase[d.phase_id] = (countByPhase[d.phase_id] || 0) + 1
  }

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 md:px-8 py-6 md:py-10 pb-28 md:pb-12">
      <header className="rise">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
          <Users size={13} /> سجل الشفافية
        </div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 mt-3">
          سجل المتبرعين
        </h1>
        <p className="text-[12px] md:text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
          كل تبرع موثّق بالاسم أو «فاعل خير» أو «فاعلة خير» أو «عن طريق الأخ» — مع إمكانية دمج
          الاسم الصريح بعبارة توضيحية — إلى جانب المبلغ والعملة والمرحلة والتاريخ، والتبرعات العينية
          بموادها ووحداتها (زفة نيس، كيس أسمنت، شاص حجار…). جميع مراحل المشروع معروضة كأزرار مستقلة أسفل الصفحة: اضغط على
          «إجمالي المشروع العام» لعرض الإجماليات الكلية لكل المراحل مجتمعة، أو اضغط على أي مرحلة
          (الأولى، الثانية، الثالثة…) لتقتصر الإجماليات ومتبرعوها على تلك المرحلة وحدها فوراً.
          الأزرار مرتبة من الأحدث إلى الأقدم، فأي مرحلة جديدة تُضاف تأخذ أول الشريط تلقائياً.
        </p>
      </header>
      {(deliveryError || contactsError || donationsError) && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-bold text-red-700">
          {deliveryError
            ? `تعذّر تحديث حالة التسليم: ${deliveryError}`
            : contactsError
              ? `تعذّر تحميل أرقام المتبرعين: ${contactsError}`
              : `تعذّر تحميل سجل التبرعات: ${donationsError?.message || donationsError}`}
        </p>
      )}

      {/* شريط نطاق الإجماليات */}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white px-3.5 py-1.5 text-[11px] font-bold">
          <Layers size={13} /> {scopeLabel}
        </div>
        <span className="text-[10px] font-semibold text-slate-400">
          {isAllPhases ? 'عرض مجمّع لكل المراحل' : 'عرض مقصور على المرحلة المختارة'}
        </span>
      </div>

      {/* ملخص */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
        {[
          {
            icon: HandCoins,
            label: 'عدد التبرعات',
            value: num(scope.count),
            tone: 'bg-sky-50 text-sky-600',
            hint: 'مطابق لعدد الصفوف في الجدول',
          },
          {
            icon: Banknote,
            label: 'إجمالي الريال اليمني',
            value: num(scope.yer),
            tone: 'bg-emerald-50 text-emerald-600',
          },
          {
            icon: Coins,
            label: 'إجمالي الريال السعودي',
            value: num(scope.sar),
            tone: 'bg-indigo-50 text-indigo-600',
          },
          {
            icon: UserRound,
            label: 'عدد المتبرعين',
            value: num(uniqueDonors),
            tone: 'bg-amber-50 text-amber-600',
            hint: inKindCount
              ? `منها ${num(inKindCount)} تبرعاً عينياً`
              : 'أسماء مختلفة في العرض الحالي',
          },
        ].map(({ icon: Icon, label, value, tone, hint }) => (
          <div key={label} className="card p-4">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tone}`}>
              <Icon size={15} />
            </div>
            <div className="font-display font-extrabold text-slate-900 text-lg mt-2 tabular-nums">
              {value}
            </div>
            <div className="text-[10px] text-slate-500 font-bold mt-0.5">{label}</div>
            <div className="text-[9px] text-slate-400 font-semibold mt-1 truncate">
              {hint || (isAllPhases ? 'جميع المراحل' : scopePhase?.label || '—')}
            </div>
          </div>
        ))}
      </div>

      {/* أدوات التصفية */}
      <div className="card p-4 mt-4 md:mt-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-[11px] font-bold text-slate-500">
            نطاق الإجماليات والتصفية — اختر مرحلة
          </div>
          <div className="text-[10px] font-semibold text-slate-400">
            {num(phases.length)} مرحلة · الأحدث أولاً
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
          <button
            onClick={() => setPhaseFilter('all')}
            className={`shrink-0 snap-start rounded-2xl px-4 py-2 text-right border transition-colors ${
              isAllPhases
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300 hover:text-sky-700'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold">
              <Layers size={13} /> إجمالي المشروع العام
            </span>
            <span
              className={`block text-[10px] mt-0.5 font-bold ${
                isAllPhases ? 'text-white/70' : 'text-slate-400'
              }`}
            >
              جميع المراحل · {num(donations.length)} تبرع
            </span>
          </button>
          {phaseBar.map((p) => {
            const on = phaseFilter === p.id
            return (
              <button
                key={p.id}
                onClick={() => setPhaseFilter(p.id)}
                className={`shrink-0 snap-start rounded-2xl px-4 py-2 text-right border transition-colors ${
                  on
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300 hover:text-sky-700'
                }`}
              >
                <span className="block text-[12px] font-extrabold whitespace-nowrap">
                  {p.label}
                  <span className={on ? 'text-white/60' : 'text-slate-400'}> · {p.code}</span>
                </span>
                <span
                  className={`block text-[10px] mt-0.5 font-bold truncate max-w-[170px] ${
                    on ? 'text-white/75' : 'text-slate-400'
                  }`}
                >
                  {num(countByPhase[p.id] || 0)} تبرع · {statusOf(p.status).label}
                </span>
              </button>
            )
          })}
        </div>

        <div className="grid md:grid-cols-[1.6fr_1fr] gap-3 mt-3">
          <div className="relative">
            <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث باسم المتبرع أو المرحلة..."
              className="field pr-9"
            />
          </div>
          <div className="relative">
            <Filter
              size={15}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="field pr-9"
            >
              <option value="all">كل العملات</option>
              <option value="YER">ريال يمني (YER)</option>
              <option value="SAR">ريال سعودي (SAR)</option>
            </select>
          </div>
        </div>
      </div>

      {/* الجدول */}
      <div className="card mt-4 overflow-hidden">
        {loading && donations.length === 0 ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : donationsError && donations.length === 0 ? (
          <div role="alert" className="py-14 text-center text-sm font-bold text-red-600">
            تعذّر تحميل سجل التبرعات: {donationsError.message || String(donationsError)}
          </div>
        ) : rows.length === 0 ? (
          <div className="py-14 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-50 text-sky-500 flex items-center justify-center">
              <Search size={22} />
            </div>
            <p className="text-sm text-slate-500 mt-3">لا توجد تبرعات مطابقة لبحثك.</p>
            <button
              onClick={() => {
                setQ('')
                setPhaseFilter('all')
                setCurrencyFilter('all')
              }}
              className="text-[12px] font-bold text-sky-600 mt-3 hover:underline"
            >
              إعادة تعيين البحث
            </button>
          </div>
        ) : (
          <>
            {/* سطح المكتب */}
            <div className="hidden md:block">
              <table className="w-full text-right">
                <thead>
                  <tr className="text-[11px] text-slate-500 bg-slate-50 border-b border-slate-200">
                    <th className="px-5 py-3 font-bold">المتبرع</th>
                    <th className="px-3 py-3 font-bold">المبلغ</th>
                    <th className="px-3 py-3 font-bold">العملة</th>
                    <th className="px-3 py-3 font-bold">تبرعات عينية</th>
                    <th className="px-3 py-3 font-bold">المرحلة</th>
                    <th className="px-5 py-3 font-bold">تاريخ التبرع</th>
                  </tr>
                </thead>
                <tbody>
                  {rowsWithContacts.map((d) => (
                    <tr
                      key={d.id}
                      className="border-b border-slate-100 last:border-0 hover:bg-sky-50/50 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-sky-50 text-sky-600 text-[11px] font-bold flex items-center justify-center shrink-0">
                            {nameInitial(d)}
                          </div>
                          <span className="text-[13px] font-bold text-slate-900">
                            {displayNameFull(d)}
                          </span>
                          {isAdmin && (
                            <DonationDeliveryToggle
                              donation={d}
                              onError={(error) => setDeliveryError(error?.message || 'تعذّر تحديث حالة التسليم.')}
                            />
                          )}
                          {isAdmin && <DonationWhatsAppButton donation={d} />}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-[13px] font-extrabold text-sky-700 tabular-nums">
                        {Number(d.amount) > 0 ? (
                          num(d.amount)
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-amber-50 text-amber-700">
                            عيني
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-slate-100 text-slate-600">
                          {CUR_NAME[d.currency] || 'ريال يمني'}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        {hasInKind(d) ? (
                          <div className="flex flex-wrap gap-1">
                            {inKindList(d).map((x, i) => (
                              <span
                                key={i}
                                className="text-[10px] font-bold px-2 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200"
                              >
                                {x.item || 'تبرع عيني'}
                                {x.qty ? ` · ${x.qty}${x.unit ? ` ${x.unit}` : ''}` : ''}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-[12px] text-slate-600">
                        {phaseName[d.phase_id] || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-[12px] text-slate-500">{fmtDate(d.date)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50">
                    <td className="px-5 py-3 text-[12px] font-bold text-slate-600">
                      الإجمالي المعروض
                    </td>
                    <td className="px-3 py-3 text-[12px] font-extrabold text-sky-700 tabular-nums">
                      {num(shownYer)} ر.ي
                    </td>
                    <td className="px-3 py-3 text-[12px] font-extrabold text-emerald-700 tabular-nums">
                      {num(shownSar)} ر.س
                    </td>
                    <td className="px-3 py-3 text-[11px] font-bold text-amber-700">
                      {inKindCount ? `${num(inKindCount)} تبرع عيني` : '—'}
                    </td>
                    <td colSpan={2} className="px-5 py-3 text-[11px] text-slate-400 font-semibold">
                      {rows.length} تبرع
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* الجوال */}
            <div className="md:hidden divide-y divide-slate-100">
              {rowsWithContacts.map((d) => (
                <div key={d.id} className="p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-sky-50 text-sky-600 text-[12px] font-bold flex items-center justify-center shrink-0">
                    {nameInitial(d)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-slate-900 truncate">
                        {displayNameFull(d)}
                      </span>
                      {isAdmin && (
                        <DonationDeliveryToggle
                          donation={d}
                          onError={(error) => setDeliveryError(error?.message || 'تعذّر تحديث حالة التسليم.')}
                        />
                      )}
                      {isAdmin && <DonationWhatsAppButton donation={d} />}
                      <span className="text-[13px] font-extrabold text-sky-700 tabular-nums shrink-0">
                        {Number(d.amount) > 0 ? (
                          money(d.amount, d.currency)
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700">
                            عيني
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 truncate">
                      {phaseName[d.phase_id] || '—'}
                    </div>
                    {hasInKind(d) && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {inKindList(d).map((x, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200"
                          >
                            {x.item || 'تبرع عيني'}
                            {x.qty ? ` · ${x.qty}${x.unit ? ` ${x.unit}` : ''}` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400 mt-1">{fmtDate(d.date)}</div>
                  </div>
                </div>
              ))}
              <div className="p-4 bg-slate-50 flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-600">الإجمالي المعروض</span>
                <span className="text-sky-700 tabular-nums">
                  {num(shownYer)} ر.ي · {num(shownSar)} ر.س
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      <p className="text-[10px] text-slate-400 text-center mt-4 leading-relaxed">
        يُعرض سجل المتبرعين المعلن. من فضّل عدم ذكر اسمه يظهر بعبارة «فاعل خير» أو «فاعلة خير»، ومن
        سجّل تبرعاً نيابةً عن غيره يظهر بعبارة «عن طريق الأخ / ...».
      </p>
    </div>
  )
}
