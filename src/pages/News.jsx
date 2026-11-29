import { useMemo, useState } from 'react'
import { useLiveShared } from '../lib/useLive'
import { Newspaper, FolderKanban, X, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { fmtDate } from '../format'
import SafeImage from '../components/SafeImage'
import { normalizeNewsItem } from '../lib/project-data'

const TABS = [
  { key: 'all', label: 'الكل', icon: Newspaper },
  { key: 'news', label: 'خبر', icon: Newspaper },
  { key: 'report', label: 'تقرير', icon: Newspaper },
  { key: 'project', label: 'مشروع قادم', icon: FolderKanban },
]

export default function NewsPage() {
  const { data, loading } = useLiveShared('news', { order: '-date' })
  const items = (data || []).map(normalizeNewsItem)
  const [tab, setTab] = useState('all')
  const [active, setActive] = useState(null)
  const [activeImage, setActiveImage] = useState(0)

  const rows = useMemo(
    () => (tab === 'all' ? items : items.filter((n) => n.category === tab)),
    [items, tab],
  )
  const activeImages = active?.images || []

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 md:px-8 py-6 md:py-10 pb-28 md:pb-12">
      <header className="rise">
        <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 border border-sky-200 px-3 py-1.5 text-[11px] font-bold text-sky-700">
          <Newspaper size={13} /> لوحة الإعلانات
        </div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 mt-3">
          الأخبار والمشاريع
        </h1>
        <p className="text-[12px] md:text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
          مستجدات العمل الميداني، الفيديوهات، التقارير المالية الدورية، والمشاريع المجتمعية القادمة.
        </p>
      </header>

      <div className="flex flex-wrap gap-2 mt-5">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12px] font-bold transition-colors ${
              tab === key
                ? 'bg-sky-500 text-white shadow-sm shadow-sky-200'
                : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {loading && items.length === 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card h-64 animate-pulse" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="card mt-5 py-16 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-50 text-sky-500 flex items-center justify-center">
            <Newspaper size={22} />
          </div>
          <p className="text-sm text-slate-500 mt-3">لا توجد عناصر في هذا القسم بعد.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
          {rows.map((n, i) => (
            <button
              key={n.id}
              onClick={() => {
                setActive(n)
                setActiveImage(0)
              }}
              className="card overflow-hidden text-right hover:border-sky-300 hover:shadow-lg hover:-translate-y-0.5 transition-all rise"
              style={{ animationDelay: `${i * 60}ms` }}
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
                      wrapperClassName="w-12 aspect-square rounded-md"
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
                    <CalendarDays size={11} /> {fmtDate(n.date)}
                  </span>
                </div>
                <h2 className="font-display font-bold text-[15px] text-slate-900 mt-2 leading-snug line-clamp-2">
                  {n.title}
                </h2>
                <p className="text-[12px] text-slate-500 mt-1.5 line-clamp-3 leading-relaxed">
                  {n.content}
                </p>
                <span className="inline-block mt-3 text-[11px] font-bold text-sky-600">
                  اقرأ المزيد ←
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {active && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6"
          style={{ height: 'var(--visual-height, 100dvh)' }}
          onClick={() => setActive(null)}
        >
          <div
            className="w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-3xl overflow-y-auto shadow-2xl"
            style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={activeImages.length ? 'relative' : 'flex justify-end p-3'}>
              {activeImages.length > 0 && (
                <SafeImage
                  src={activeImages[activeImage]}
                  alt={active.title}
                  wrapperClassName="aspect-[16/9]"
                  className="w-full h-full object-cover"
                  fallbackText={active.title}
                />
              )}
              {activeImages.length > 1 && (
                <>
                  <button
                    onClick={() => setActiveImage((index) => (index + activeImages.length - 1) % activeImages.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-slate-700 flex items-center justify-center shadow"
                    aria-label="الصورة السابقة"
                  >
                    <ChevronRight size={20} />
                  </button>
                  <button
                    onClick={() => setActiveImage((index) => (index + 1) % activeImages.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-slate-700 flex items-center justify-center shadow"
                    aria-label="الصورة التالية"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <div className="absolute bottom-3 right-1/2 translate-x-1/2 rounded-full bg-slate-900/70 px-2.5 py-1 text-[10px] font-bold text-white">
                    {activeImage + 1} / {activeImages.length}
                  </div>
                </>
              )}
              <button
                onClick={() => setActive(null)}
                className={`${activeImages.length ? 'absolute top-3 left-3' : ''} w-10 h-10 rounded-full bg-white/90 text-slate-700 flex items-center justify-center hover:bg-white shadow`}
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 md:p-6">
              {activeImages.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-2 mb-3">
                  {activeImages.map((url, index) => (
                    <button
                      key={`${url}-${index}`}
                      onClick={() => setActiveImage(index)}
                      className={`shrink-0 rounded-lg overflow-hidden border-2 ${activeImage === index ? 'border-sky-500' : 'border-transparent'}`}
                      aria-label={`عرض الصورة ${index + 1}`}
                    >
                      <SafeImage
                        src={url}
                        alt={`${active.title} - ${index + 1}`}
                        wrapperClassName="w-16 h-12"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
              {active.people_photos.length > 0 && (
                <section className="mt-4">
                  <h3 className="text-sm font-bold text-slate-800 mb-3">صور الأشخاص</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {active.people_photos.map((person, index) => (
                      <figure key={`${person.image || 'person'}-${index}`} className="min-w-0">
                        {person.image && (
                          <SafeImage
                            src={person.image}
                            alt={person.name || `صورة الشخص ${index + 1}`}
                            wrapperClassName="aspect-square rounded-xl border border-slate-200"
                            className="w-full h-full object-cover"
                          />
                        )}
                        <figcaption className="mt-1.5 text-center text-sm font-bold text-slate-800 break-words">
                          {person.name || 'الاسم غير متوفر'}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              )}
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span
                  className={`px-2 py-0.5 rounded-md ${
                    active.category === 'project'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-sky-50 text-sky-700'
                  }`}
                >
                  {active.category === 'project' ? 'مشروع قادم' : active.category === 'report' ? 'تقرير' : 'خبر'}
                </span>
                <span className="text-slate-400">{fmtDate(active.date)}</span>
              </div>
              <h2 className="font-display text-xl font-extrabold text-slate-900 mt-3 leading-snug">
                {active.title}
              </h2>
              <p className="text-[13px] text-slate-600 leading-loose mt-3 whitespace-pre-line">
                {active.content}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
