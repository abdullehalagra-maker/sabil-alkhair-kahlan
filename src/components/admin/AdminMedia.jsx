import { useMemo, useState } from 'react'
import {
  Upload,
  Loader2,
  X,
  Images,
  Film,
  ImagePlus,
  Check,
  Pencil,
  Link2,
  Trash2,
} from 'lucide-react'
import { db } from '../../lib/db'
import { storage } from '../../lib/storage'
import { useLiveShared } from '../../lib/useLive'
import { usePhases } from '../../hooks/useData'
import { num, sortPhasesDesc } from '../../format'
import SafeImage from '../SafeImage'
import { AdminCard, Field, Notice } from './ui'

const EMPTY = { phase_id: '', media_type: 'image', caption: '', credit: '', url: '' }

const VIDEO_RE = /\.(mp4|webm|ogv|ogg|mov|m4v)(\?|#|$)/i
const guessType = (file) =>
  String(file?.type || '').startsWith('video/') || VIDEO_RE.test(String(file?.name || ''))
    ? 'video_url'
    : 'image'

const MAX_MB = 25

export default function AdminMedia() {
  const { phases } = usePhases()
  const { data } = useLiveShared('media', { order: 'sort_order' })
  const media = data || []
  const [form, setForm] = useState(EMPTY)
  // طابور الرفع المتعدد: صور وفيديوهات معاً، لكل ملف شرح اختياري
  const [queue, setQueue] = useState([])
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [editId, setEditId] = useState(null)
  const [editCap, setEditCap] = useState('')

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const grouped = useMemo(() => {
    const general = media.filter((m) => !m.phase_id)
    const list = sortPhasesDesc(phases).map((p) => ({
      phase: p,
      items: media.filter((m) => m.phase_id === p.id),
    }))
    if (general.length) list.push({ phase: null, items: general })
    return list
  }, [phases, media])

  // ── رفع متعدد غير محدود (صور + فيديو في اختيار واحد) ──────────────────
  const onFiles = async (files) => {
    const list = Array.from(files || [])
    if (!list.length) return
    setUploading(true)
    setMsg(null)
    setProgress({ done: 0, total: list.length })
    const added = []
    const failed = []
    for (const file of list) {
      try {
        const { url } = await storage.upload(file, file.name)
        added.push({
          key: `${url}-${Math.random().toString(36).slice(2, 7)}`,
          url,
          type: guessType(file),
          name: file.name,
          caption: '',
        })
      } catch (err) {
        failed.push(file.name)
      }
      setProgress((p) => ({ ...p, done: p.done + 1 }))
      // نعرض ما رُفع أولاً بأول حتى لو كان العدد كبيراً
      if (added.length) setQueue((q) => [...q, ...added.splice(0)])
    }
    setUploading(false)
    setProgress({ done: 0, total: 0 })
    if (failed.length) {
      setMsg({
        kind: 'error',
        text: `تعفّل رفع ${num(failed.length)} ملفاً (الحد ${MAX_MB} ميجابايت للملف). يمكنك حفظ الباقي.`,
      })
    } else {
      setMsg({
        kind: 'ok',
        text: `تم رفع ${num(list.length)} ملفاً — اكتب شرحاً اختيارياً لكل ملف ثم اضغط «حفظ الكل».`,
      })
    }
  }

  const setQueueCaption = (key, caption) =>
    setQueue((q) => q.map((f) => (f.key === key ? { ...f, caption } : f)))

  const removeFromQueue = (key) => setQueue((q) => q.filter((f) => f.key !== key))

  const saveQueue = async () => {
    if (!queue.length) return
    setBusy(true)
    setMsg(null)
    try {
      const base = form.phase_id
        ? media.filter((m) => m.phase_id === form.phase_id).length
        : media.filter((m) => !m.phase_id).length
      const rows = queue.map((f, i) => ({
        phase_id: form.phase_id,
        media_type: f.type,
        url: f.url,
        caption: f.caption.trim(),
        credit: form.credit.trim(),
        sort_order: base + i + 1,
      }))
      for (let i = 0; i < rows.length; i += 500) {
        await db.insertManyShared('media', rows.slice(i, i + 500))
      }
      const imgs = rows.filter((r) => r.media_type === 'image').length
      setMsg({
        kind: 'ok',
        text: `تم حفظ ${num(rows.length)} وسائط (${num(imgs)} صورة · ${num(
          rows.length - imgs,
        )} فيديو) في المكتبة.`,
      })
      setQueue([])
      setForm((f) => ({ ...f, caption: '', url: '' }))
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحفظ.' })
    } finally {
      setBusy(false)
    }
  }

  // ── إضافة فيديو برابط (يوتيوب أو رابط مباشر) ─────────────────────────
  const addVideoLink = async (e) => {
    e.preventDefault()
    setMsg(null)
    if (!form.url.trim()) {
      setMsg({ kind: 'error', text: 'أدخل رابط الفيديو.' })
      return
    }
    setBusy(true)
    try {
      const base = form.phase_id
        ? media.filter((m) => m.phase_id === form.phase_id).length
        : media.filter((m) => !m.phase_id).length
      await db.insertShared('media', {
        phase_id: form.phase_id,
        media_type: 'video_url',
        url: form.url.trim(),
        caption: form.caption.trim(),
        credit: form.credit.trim(),
        sort_order: base + 1,
      })
      setMsg({ kind: 'ok', text: 'تمت إضافة الفيديو إلى المكتبة.' })
      setForm((f) => ({ ...f, url: '', caption: '' }))
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحفظ.' })
    } finally {
      setBusy(false)
    }
  }

  // ── تعديل الشرح بعد الرفع ─────────────────────────────────────────────
  const startEdit = (m) => {
    setEditId(m.id)
    setEditCap(m.caption || '')
  }
  const saveEdit = async (m) => {
    try {
      await db.updateShared('media', m.id, { caption: editCap.trim() })
      setEditId(null)
      setMsg({ kind: 'ok', text: 'تم تحديث الشرح.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل التحديث.' })
    }
  }

  const remove = async (m) => {
    if (!window.confirm('حذف هذه الوسائط من المكتبة؟')) return
    try {
      await db.deleteShared('media', m.id)
      setMsg({ kind: 'ok', text: 'تم حذف الوسائط.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحذف.' })
    }
  }

  const phaseOptions = sortPhasesDesc(phases)
  const totalImg = media.filter((m) => m.media_type === 'image').length
  const totalVid = media.filter((m) => m.media_type === 'video_url').length

  return (
    <div className="space-y-4">
      <AdminCard
        title="رفع متعدد — صور وفيديوهات دفعة واحدة"
        desc="اختر أي عدد من الصور والفيديوهات في وقت واحد، أضف شرحاً اختيارياً لكل ملف، وحدّد المرحلة (أو اتركها فارغة لمكتبة عامة) ثم احفظ الكل."
      >
        <Notice kind={msg?.kind}>{msg?.text}</Notice>

        <div className="grid md:grid-cols-2 gap-3">
          <Field
            label="المرحلة (اختياري)"
            hint="بدون مرحلة = تُعرض في مكتبة الوسائط العامة وفي الصفحة الرئيسية."
          >
            <select
              className="field"
              value={form.phase_id}
              onChange={(e) => set('phase_id', e.target.value)}
            >
              <option value="">— مكتبة عامة (بدون مرحلة) —</option>
              {phaseOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.code}) — {p.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="حقوق التصوير (اختياري — تُطبَّق على الدفعة)">
            <input
              className="field"
              value={form.credit}
              onChange={(e) => set('credit', e.target.value)}
              placeholder="اسم المصوّر"
            />
          </Field>
        </div>

        <label className="mt-3 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/70 py-8 px-4 text-center cursor-pointer hover:bg-sky-100/70 transition-colors">
          {uploading ? (
            <Loader2 size={26} className="animate-spin text-sky-600" />
          ) : (
            <div className="w-12 h-12 rounded-2xl bg-white border border-sky-200 text-sky-600 flex items-center justify-center">
              <Upload size={22} />
            </div>
          )}
          <div className="text-[13px] font-extrabold text-sky-800">
            {uploading
              ? `جارٍ الرفع… ${num(progress.done)} من ${num(progress.total)}`
              : 'اختيار صور وفيديوهات من الجهاز (بلا حد لعدد الملفات)'}
          </div>
          <div className="text-[10px] text-sky-700/70 font-semibold">
            الصور والفيديوهات تُصنَّف تلقائياً في القسم المناسب لها · حد الملف الواحد {MAX_MB} ميجابايت
          </div>
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              onFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </label>

        {queue.length > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <div className="text-[11px] font-bold text-slate-600">
                {num(queue.length)} ملفاً جاهزاً للحفظ — {num(queue.filter((f) => f.type === 'image').length)}{' '}
                صورة · {num(queue.filter((f) => f.type === 'video_url').length)} فيديو
              </div>
              <button
                type="button"
                onClick={() => setQueue([])}
                className="text-[10px] font-bold text-red-500 hover:underline"
              >
                إفراغ الطابور
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[420px] overflow-y-auto pe-1">
              {queue.map((f) => (
                <div
                  key={f.key}
                  className="rounded-xl border border-slate-200 bg-white p-2 flex gap-2 items-start"
                >
                  {f.type === 'image' ? (
                    <SafeImage
                      src={f.url}
                      alt={f.caption || f.name}
                      wrapperClassName="w-14 h-14 rounded-lg shrink-0"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-sky-50 text-sky-700 shrink-0 flex items-center justify-center">
                      <Film size={18} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-[9px] font-bold text-slate-400 truncate mb-1">
                      {f.type === 'image' ? 'صورة' : 'فيديو'} · {f.name}
                    </div>
                    <input
                      className="field py-1.5 text-[11px]"
                      value={f.caption}
                      onChange={(e) => setQueueCaption(f.key, e.target.value)}
                      placeholder="شرح مختصر (اختياري)"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromQueue(f.key)}
                    className="w-7 h-7 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 shrink-0"
                    aria-label="إزالة"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={saveQueue}
              disabled={busy || uploading}
              className="btn-primary text-sm mt-3 disabled:opacity-60"
            >
              {busy ? 'جارٍ الحفظ...' : `حفظ الكل (${num(queue.length)})`}
            </button>
          </div>
        )}
      </AdminCard>

      <AdminCard
        title="إضافة فيديو برابط"
        desc="يوتيوب أو رابط فيديو مباشر (.mp4) — يظهر في قسم الفيديوهات بمكتبة الوسائط."
      >
        <form onSubmit={addVideoLink} className="grid md:grid-cols-3 gap-3">
          <Field label="رابط الفيديو" className="md:col-span-2">
            <input
              className="field"
              value={form.url}
              onChange={(e) => set('url', e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              dir="ltr"
            />
          </Field>
          <Field label="الشرح (اختياري)">
            <input
              className="field"
              value={form.caption}
              onChange={(e) => set('caption', e.target.value)}
              placeholder="أعمال الرصف — بعد التنفيذ"
            />
          </Field>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={busy || uploading}
              className="btn-outline text-sm inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Link2 size={15} /> إضافة الفيديو
            </button>
          </div>
        </form>
      </AdminCard>

      <AdminCard
        title={`المكتبة (${num(media.length)})`}
        desc={`${num(totalImg)} صورة · ${num(totalVid)} فيديو — يمكنك تعديل الشرح أو حذف أي وسائط.`}
      >
        <div className="space-y-3">
          {grouped.map(({ phase, items }) => (
            <div key={phase?.id || 'general'} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-2 mb-2">
                {phase ? (
                  <span className="text-[11px] font-extrabold text-sky-700 bg-sky-50 rounded-lg px-2 py-1">
                    {phase.label} · {phase.code}
                  </span>
                ) : (
                  <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 rounded-lg px-2 py-1 inline-flex items-center gap-1">
                    <Images size={11} /> مكتبة عامة
                  </span>
                )}
                <span className="text-[10px] font-bold text-slate-400">{num(items.length)} وسائط</span>
              </div>
              {items.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-slate-400">
                  لا توجد وسائط لهذه المرحلة بعد.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2">
                  {items.map((m) => (
                    <div key={m.id} className="rounded-xl bg-slate-50/70 p-2.5">
                      <div className="flex items-center gap-3">
                        {m.media_type === 'image' ? (
                          <SafeImage
                            src={m.url}
                            alt={m.caption}
                            wrapperClassName="w-14 h-11 rounded-lg shrink-0"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-14 h-11 rounded-lg bg-sky-100 shrink-0 flex items-center justify-center text-sky-700">
                            <Film size={16} />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-[12px] font-bold text-slate-900 truncate">
                            {m.caption ||
                              (m.media_type === 'image' ? 'صورة بدون شرح' : 'فيديو بدون شرح')}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {m.media_type === 'image' ? 'صورة' : 'فيديو'}
                            {m.credit ? ` · تصوير: ${m.credit}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => startEdit(m)}
                            className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-100"
                            aria-label="تعديل الشرح"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={() => remove(m)}
                            className="w-8 h-8 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100"
                            aria-label="حذف"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {editId === m.id && (
                        <div className="mt-2 flex gap-2">
                          <input
                            className="field py-1.5 text-[11px] bg-white"
                            value={editCap}
                            onChange={(e) => setEditCap(e.target.value)}
                            placeholder="شرح مختصر (اتركه فارغاً لإخفائه)"
                            autoFocus
                          />
                          <button
                            onClick={() => saveEdit(m)}
                            className="shrink-0 w-9 h-9 rounded-lg bg-emerald-500 text-white flex items-center justify-center hover:bg-emerald-600"
                            aria-label="حفظ الشرح"
                          >
                            <Check size={15} />
                          </button>
                          <button
                            onClick={() => setEditId(null)}
                            className="shrink-0 w-9 h-9 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center"
                            aria-label="إلغاء"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {media.length === 0 && (
          <div className="py-10 text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 text-sky-500 flex items-center justify-center">
              <ImagePlus size={20} />
            </div>
            <p className="text-[12px] text-slate-500 mt-2">لم تُرفع أي وسائط بعد.</p>
          </div>
        )}
      </AdminCard>
    </div>
  )
}
