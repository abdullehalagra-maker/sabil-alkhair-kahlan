import { useEffect, useState } from 'react'
import { Play, X, ChevronRight, ChevronLeft, Camera, Film } from 'lucide-react'
import SafeImage from './SafeImage'

export function youtubeEmbed(url = '') {
  const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/)
  return m ? `https://www.youtube.com/embed/${m[1]}` : null
}

export const isDirectVideo = (url = '') => /\.(mp4|webm|ogv|ogg|mov|m4v)(\?|#|$)/i.test(String(url))

export default function MediaGallery({ items = [], emptyHint = 'لا توجد وسائط بعد لهذه المرحلة.' }) {
  const [open, setOpen] = useState(-1)
  const visible = items || []

  useEffect(() => {
    if (open < 0) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(-1)
      if (e.key === 'ArrowLeft') setOpen((i) => Math.min(visible.length - 1, i + 1))
      if (e.key === 'ArrowRight') setOpen((i) => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, visible.length])

  if (!visible.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 py-8 text-center text-sm text-slate-400">
        {emptyHint}
      </div>
    )
  }

  const current = open >= 0 ? visible[open] : null

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        {visible.map((m, i) => {
          const isVideo = m.media_type === 'video_url'
          return (
            <button
              key={m.id || i}
              onClick={() => setOpen(i)}
              className="group relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 text-right"
            >
              {isVideo ? (
                <div className="aspect-[4/3] flex items-center justify-center bg-gradient-to-br from-sky-100 via-sky-50 to-emerald-100">
                  <span className="w-11 h-11 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                    <Play size={18} fill="currentColor" />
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
              {isVideo && (
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[9px] font-extrabold text-sky-700">
                  <Film size={9} /> فيديو
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/85 to-transparent px-3 pt-6 pb-2">
                <div className="text-[11px] font-semibold text-white line-clamp-2">
                  {m.caption || (isVideo ? 'مقطع توثيقي' : 'صورة من التنفيذ')}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {current && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(-1)}
        >
          <button
            className="absolute top-4 left-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
            onClick={() => setOpen(-1)}
            aria-label="إغلاق"
          >
            <X size={20} />
          </button>
          <div className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            {current.media_type === 'video_url' ? (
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
                  className="w-full max-h-[75vh] rounded-2xl bg-black"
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
                className="w-full max-h-[75vh] object-contain rounded-2xl bg-white"
              />
            )}
            <div className="mt-3 flex items-center justify-between gap-3 text-sm text-white">
              <button
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25"
                onClick={() => setOpen((i) => Math.max(0, i - 1))}
                aria-label="السابق"
              >
                <ChevronRight size={18} />
              </button>
              <div className="text-center flex-1">
                <div className="font-semibold">{current.caption || 'بدون وصف'}</div>
                {current.credit && (
                  <div className="text-[11px] text-white/70 mt-1 inline-flex items-center gap-1">
                    <Camera size={11} /> تصوير: {current.credit}
                  </div>
                )}
                <div className="text-[10px] text-white/50 mt-1">
                  {open + 1} من {visible.length}
                </div>
              </div>
              <button
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25"
                onClick={() => setOpen((i) => Math.min(visible.length - 1, i + 1))}
                aria-label="التالي"
              >
                <ChevronLeft size={18} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
