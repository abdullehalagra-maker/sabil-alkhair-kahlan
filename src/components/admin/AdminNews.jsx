import { useState } from 'react'
import { Upload, Loader2, Plus, X } from 'lucide-react'
import { getNewsImages, projectData } from '../../lib/project-data'
import { useLiveShared } from '../../lib/useLive'
import { fmtDate, todayISO } from '../../format'
import SafeImage from '../SafeImage'
import { AdminCard, Field, Notice, RowActions } from './ui'

const EMPTY = { title: '', content: '', category: 'news', images: [], date: todayISO() }

export default function AdminNews() {
  const { data } = useLiveShared('news', { order: '-date' })
  const items = data || []
  const [form, setForm] = useState(EMPTY)
  const [imageUrlDraft, setImageUrlDraft] = useState('')
  const [editId, setEditId] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const reset = () => {
    setForm(EMPTY)
    setImageUrlDraft('')
    setEditId(null)
  }

  const startEdit = (n) => {
    setEditId(n.id)
    setForm({
      title: n.title || '',
      content: n.content || '',
      category: n.category || 'news',
      images: getNewsImages(n),
      date: n.date || todayISO(),
    })
    setImageUrlDraft('')
    setMsg(null)
  }

  const onFiles = async (files) => {
    const selected = Array.from(files || [])
    if (!selected.length) return
    if (form.images.length + selected.length > 5) {
      setMsg({ kind: 'error', text: 'يمكن إضافة خمس صور كحد أقصى.' })
      return
    }
    setUploading(true)
    try {
      const uploaded = await Promise.all(selected.map((file) => projectData.upload(file, file.name)))
      set('images', [...form.images, ...uploaded.map(({ url }) => url)])
      setMsg(null)
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعذّر رفع الصورة.' })
    } finally {
      setUploading(false)
    }
  }

  const addImageUrl = () => {
    const url = imageUrlDraft.trim()
    if (!url) return
    if (form.images.length >= 5) {
      setMsg({ kind: 'error', text: 'يمكن إضافة خمس صور كحد أقصى.' })
      return
    }
    set('images', [...form.images, url])
    setImageUrlDraft('')
    setMsg(null)
  }

  const removeImage = (index) => {
    set('images', form.images.filter((_, imageIndex) => imageIndex !== index))
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    if (!form.title.trim()) {
      setMsg({ kind: 'error', text: 'العنوان مطلوب.' })
      return
    }
    if (form.images.length < 1 || form.images.length > 5) {
      setMsg({ kind: 'error', text: 'أضف صورة واحدة على الأقل، وبحد أقصى خمس صور.' })
      return
    }
    setBusy(true)
    const payload = {
      title: form.title.trim(),
      content: form.content.trim(),
      category: form.category,
      images: form.images,
      image_url: form.images[0],
      date: form.date || todayISO(),
    }
    try {
      if (editId) {
        await projectData.update('news', editId, { data: payload })
        setMsg({ kind: 'ok', text: 'تم تحديث الخبر.' })
      } else {
        await projectData.insert('news', { data: payload })
        setMsg({ kind: 'ok', text: 'تم نشر الخبر.' })
      }
      reset()
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحفظ.' })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (n) => {
    if (!window.confirm(`حذف «${n.title}»؟`)) return
    try {
      await projectData.delete('news', n.id)
      setMsg({ kind: 'ok', text: 'تم الحذف.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحذف.' })
    }
  }

  return (
    <div className="space-y-4">
      <AdminCard
        title={editId ? 'تعديل خبر' : 'إضافة خبر أو مشروع'}
        desc="انشر تحديثات العمل الميداني والتقارير المالية أو أعلن عن مشاريع قادمة."
        action={
          editId ? (
            <button
              onClick={reset}
              disabled={uploading}
              className="text-[11px] font-bold text-slate-500 hover:text-slate-900"
            >
              إلغاء التعديل
            </button>
          ) : null
        }
      >
        <Notice kind={msg?.kind}>{msg?.text}</Notice>
        <form onSubmit={submit} className="grid md:grid-cols-3 gap-3">
          <Field label="العنوان" className="md:col-span-2">
            <input
              className="field"
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="عنوان الخبر"
            />
          </Field>
          <Field label="التصنيف">
            <select
              className="field"
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
            >
              <option value="news">خبر</option>
              <option value="report">تقرير</option>
              <option value="project">مشروع قادم</option>
            </select>
          </Field>
          <Field label="النص" className="md:col-span-3">
            <textarea
              className="field min-h-[110px]"
              value={form.content}
              onChange={(e) => set('content', e.target.value)}
              placeholder="اكتب تفاصيل الخبر أو التقرير..."
            />
          </Field>
          <Field label="التاريخ">
            <input
              className="field"
              type="date"
              value={form.date}
              onChange={(e) => set('date', e.target.value)}
            />
          </Field>
          <div className="md:col-span-3">
            <span className="label">صور الخبر (من صورة إلى خمس صور)</span>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300 bg-sky-50 px-3 py-2.5 text-[12px] font-bold text-sky-700 cursor-pointer hover:bg-sky-100">
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {uploading ? 'جارٍ الرفع...' : 'رفع صور'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  disabled={uploading || form.images.length >= 5}
                  onChange={(e) => {
                    onFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
              <input
                className="field flex-1 min-w-[180px]"
                value={imageUrlDraft}
                onChange={(e) => setImageUrlDraft(e.target.value)}
                disabled={uploading}
                placeholder="أو الصق رابط صورة"
                dir="ltr"
              />
              <button
                type="button"
                onClick={addImageUrl}
                disabled={uploading || !imageUrlDraft.trim() || form.images.length >= 5}
                className="btn-outline text-xs disabled:opacity-50"
              >
                <Plus size={14} /> إضافة رابط
              </button>
            </div>
          </div>
          {form.images.length > 0 && (
            <div className="md:col-span-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {form.images.map((url, index) => (
                <div key={`${url}-${index}`} className="relative">
                  <SafeImage
                    src={url}
                    alt={`معاينة الصورة ${index + 1}`}
                    wrapperClassName="aspect-[4/3] rounded-xl border border-slate-200"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    disabled={uploading}
                    className="absolute top-1 left-1 w-7 h-7 rounded-full bg-white/90 text-rose-600 shadow flex items-center justify-center"
                    aria-label={`حذف الصورة ${index + 1}`}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={busy || uploading}
              className="btn-primary text-sm disabled:opacity-60"
            >
              {busy ? 'جارٍ الحفظ...' : editId ? 'حفظ التعديلات' : 'نشر'}
            </button>
          </div>
        </form>
      </AdminCard>

      <AdminCard title={`الأخبار المنشورة (${items.length})`}>
        <div className="space-y-2">
          {items.map((n) => (
            <div key={n.id} className="card-flat p-2.5 flex items-center gap-3 bg-white">
              {getNewsImages(n).length > 0 && (
                <SafeImage
                  src={getNewsImages(n)[0]}
                  alt={n.title}
                  wrapperClassName="w-14 h-11 rounded-lg shrink-0"
                  className="w-full h-full object-cover"
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-bold text-slate-900 truncate">{n.title}</div>
                <div className="text-[10px] text-slate-500">
                  {n.category === 'project' ? 'مشروع قادم' : n.category === 'report' ? 'تقرير' : 'خبر'} · {fmtDate(n.date)}
                </div>
              </div>
              <RowActions
                onEdit={() => !uploading && startEdit(n)}
                onDelete={() => !uploading && remove(n)}
              />
            </div>
          ))}
          {items.length === 0 && (
            <p className="py-8 text-center text-[12px] text-slate-400">لا توجد أخبار بعد.</p>
          )}
        </div>
      </AdminCard>
    </div>
  )
}
