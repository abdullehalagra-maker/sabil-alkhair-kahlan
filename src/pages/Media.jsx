import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Images,
  Film,
  Play,
  X,
  ChevronRight,
  ChevronLeft,
  Camera,
  Layers,
  ImageOff,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { usePhases } from '../hooks/useData'
import { sortPhasesDesc } from '../format'
import SafeImage from '../components/SafeImage'
import { youtubeEmbed, isDirectVideo } from '../components/MediaGallery'

const TABS = [
  { key: 'image', label: 'الصور', icon: Images, hint: 'لقطات توثيقية من الميدان' },
  { key: 'video', label: 'الفيديوهات', icon: Film, hint: 'مقاطع من سير العمل' },
]

function VideoPoster({ url, caption }) {
  const yt = youtubeEmbed(url)
  const thumb = yt ? `https://img.youtube.com/vi/${yt.split('/embed/')[1]}/hqdefault.jpg` : null
  if (thumb) {
    return (
      <SafeImage
        src={thumb}
        alt={caption || 'فيديو'}
        wrapperClassName="aspect-video"
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        fallbackText="فيديو"
      />
    )
  }
  return (
    <div className="aspect-video flex items-center justify-center bg-gradient-to-br from-sky-100 via-sky-50 to-emerald-100">
      <span className="w-12 h-12 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
        <Play size={20} fill="currentColor" />
      </span>
    </div>
  )
}

function Viewer({ items, index, onClose, onMove }) {
  const current = items[index]
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onMove(1)
      if (e.key === 'ArrowRight') onMove(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onMove])

  if (!current) return null
  const isVideo = current.media_type === 'video_url'

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-slate-900/90 backdrop-blur-sm flex items-center justify-center p-3 md:p-6"
      onClick={onClose}
    >
      <button
        className="absolute top-4 left-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
        onClick={onClose}
        aria-label="إغلاق"
      >
        <X size={20} />
      </button>
      <div
        className="w-full max-w-4xl"
        style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 2rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {isVideo ? (
          youtubeEmbed(current.url) ? (
            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black">
              <iframe
                src={youtubeEmbed(current.url)}
                title={current.caption || 'فيديو'}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : isDirectVideo(current.url) ? (
            <video
              src={current.url}
              controls
              autoPlay
              playsInline
              className="w-full max-h-[72vh] rounded-2xl bg-black"
            />
          ) : (
            <div className="text-center">
              <a
                href={current.url}
                target="_blank"
                rel="noreferrer"
                className="btn-outline inline-flex"
              >
                فتح رابط الفيديو
              </a>
            </div>
          )
        ) : (
          <img
            src={current.url}
            alt={current.caption || ''}
            className="w-full max-h-[72vh] object-contain rounded-2xl bg-white"
          />
        )}

        <div className="mt-3 flex items-center justify-between gap-3 text-sm text-white">
          <button
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25"
            onClick={() => onMove(-1)}
            aria-label="السابق"
          >
            <ChevronRight size={18} />
          </button>
          <div className="text-center flex-1 min-w-0">
            {current.caption ? (
              <div className="font-semibold leading-relaxed">{current.caption}</div>
            ) : null}
            {current.credit && (
              <div className="text-[11px] text-white/70 mt-1 inline-flex items-center gap-1">
                <Camera size={11} /> تصوير: {current.credit}
              </div>
            )}
            <div className="text-[10px] text-white/50 mt-1">
              {index + 1} من {items.length}
            </div>
          </div>
          <button
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25"
            onClick={() => onMove(1)}
            aria-label="التالي"
          >
            <ChevronLeft size={18} />
          </button>
        </div>
      </div>
    </div>,
    document.getElementById('app-shell') || document.body,
  )
}

export default function MediaPage() {
  const { data, loading } = useLiveShared('media', { order: 'sort_order' })
  const { phases } = usePhases()
  const [tab, setTab] = useState('image')
  const [phaseFilter, setPhaseFilter] = useState('all')
  const [open, setOpen] = useState(-1)

  const all = data || []
  const phaseMap = useMemo(() => {
    const m = {}
    for (const p of phases) m[p.id] = p
    return m
  }, [phases])

  const filtered = useMemo(
    () => (phaseFilter === 'all' ? all : all.filter((m) => m.phase_id === phaseFilter)),
    [all, phaseFilter],
  )

  const images = filtered.filter((m) => m.media_type !== 'video_url')
  const videos = filtered.filter((m) => m.media_type === 'video_url')
  const items = tab === 'image' ? images : videos

  // المراحل التي لديها وسائط فعلاً فقط — مرتبة من الأحدث إلى الأقدم
  const phasesWithMedia = useMemo(() => {
    const ids = new Set(all.map((m) => m.phase_id).filter(Boolean))
    return sortPhasesDesc(phases).filter((p) => ids.has(p.id))
  }, [all, phases])

  useEffect(() => {
    setOpen(-1)
  }, [tab, phaseFilter])

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 md:px-8 py-6 md:py-10 pb-28 md:pb-12">
      <header className="rise">
        <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 border border-sky-200 px-3 py-1.5 text-[11px] font-bold text-sky-700">
          <Images size={13} /> أرشيف مصوّر
        </div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 mt-3">
          مكتبة الوسائط
        </h1>
        <p className="text-[12px] md:text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
          كل صور ومقاطع توثيق مراحل الرصف في مكان واحد — الصور في قسم مستقل والفيديوهات في قسم
          مستقل، مع تعليق مختصر أسفل كل وسائط عند توفره.
        </p>
      </header>

      {/* التبويبات */}
      <div className="mt-6 grid grid-cols-2 gap-3 max-w-xl">
        {TABS.map(({ key, label, icon: Icon, hint }) => {
          const count = key === 'image' ? images.length : videos.length
          const on = tab === key
          return (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-2xl border p-4 text-right transition-all ${
                on
                  ? 'bg-sky-600 border-sky-600 text-white shadow-lg shadow-sky-200'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-sky-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon size={18} className={on ? 'text-white' : 'text-sky-500'} />
                <span
                  className={`text-[11px] font-extrabold tabular-nums px-2 py-0.5 rounded-md ${
                    on ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </div>
              <div className="text-[13px] font-display font-extrabold mt-2">{label}</div>
              <div className={`text-[10px] font-semibold mt-0.5 ${on ? 'text-white/70' : 'text-slate-400'}`}>
                {hint}
              </div>
            </button>
          )
        })}
      </div>

      {/* تصفية بالمرحلة */}
      {phasesWithMedia.length > 0 && (
        <div className="flex gap-2 overflow-x-auto mt-4 pb-1 -mx-1 px-1">
          <button
            onClick={() => setPhaseFilter('all')}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-[11px] font-bold border transition-colors ${
              phaseFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Layers size={12} /> كل المراحل
            </span>
          </button>
          {phasesWithMedia.map((p) => {
            const on = phaseFilter === p.id
            return (
              <button
                key={p.id}
                onClick={() => setPhaseFilter(p.id)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-[11px] font-bold border whitespace-nowrap transition-colors ${
                  on
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300'
                }`}
              >
                {p.label}
                <span className={on ? 'text-white/60' : 'text-slate-400'}> · {p.code}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* الشبكة */}
      <div className="mt-5">
        {loading && all.length === 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="rounded-2xl bg-slate-100 animate-pulse aspect-[4/3]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="card py-16 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-50 text-sky-500 flex items-center justify-center">
              {tab === 'image' ? <ImageOff size={22} /> : <Film size={22} />}
            </div>
            <p className="text-sm text-slate-500 mt-3">
              {tab === 'image' ? 'لا توجد صور بعد في هذا القسم.' : 'لا توجد فيديوهات بعد في هذا القسم.'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              تُضاف الوسائط من لوحة التحكم ← تبويب «الوسائط».
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
            {items.map((m, i) => {
              const phase = phaseMap[m.phase_id]
              return (
                <button
                  key={m.id || i}
                  onClick={() => setOpen(i)}
                  className="group text-right rounded-2xl overflow-hidden border border-slate-200 bg-white hover:border-sky-300 hover:shadow-lg transition-all rise"
                  style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
                >
                  <div className="relative">
                    {m.media_type === 'video_url' ? (
                      <VideoPoster url={m.url} caption={m.caption} />
                    ) : (
                      <SafeImage
                        src={m.url}
                        alt={m.caption || 'صورة توثيقية'}
                        wrapperClassName="aspect-[4/3]"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        fallbackText={m.caption}
                      />
                    )}
                    {m.media_type === 'video_url' && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[9px] font-extrabold text-sky-700">
                        <Film size={9} /> فيديو
                      </span>
                    )}
                    {phase && (
                      <span className="absolute bottom-2 right-2 rounded-md bg-slate-900/70 text-white px-1.5 py-0.5 text-[9px] font-bold backdrop-blur">
                        {phase.label}
                      </span>
                    )}
                  </div>
                  {/* الشرح أسفل الوسائط — يختفي تلقائياً إن لم يُكتب */}
                  {String(m.caption || '').trim() ? (
                    <div className="px-3 py-2.5">
                      <p className="text-[11px] font-semibold text-slate-700 line-clamp-2 leading-relaxed">
                        {m.caption}
                      </p>
                      {m.credit && (
                        <p className="text-[9px] text-slate-400 mt-1 inline-flex items-center gap-1">
                          <Camera size={9} /> {m.credit}
                        </p>
                      )}
                    </div>
                  ) : null}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {open >= 0 && items[open] && (
        <Viewer
          items={items}
          index={open}
          onClose={() => setOpen(-1)}
          onMove={(dir) => setOpen((i) => Math.min(items.length - 1, Math.max(0, i + dir)))}
        />
      )}
    </div>
  )
}
