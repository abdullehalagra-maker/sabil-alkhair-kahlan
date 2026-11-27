import { useState } from 'react'
import { Upload, Loader2 } from 'lucide-react'
import { db } from '../../lib/db'
import { storage } from '../../lib/storage'
import { useLiveShared } from '../../lib/useLive'
import { fmtDate, todayISO } from '../../format'
import SafeImage from '../SafeImage'
import { AdminCard, Field, Notice, RowActions } from './ui'

const EMPTY = { title: '', content: '', category: 'news', image_url: '', date: todayISO() }

export default function AdminNews() {
  const { data } = useLiveShared('news', { order: '-date' })
  const items = data || []
  const [form, setForm] = useState(EMPTY)
  const [editId, setEditId] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const reset = () => {
    setForm(EMPTY)
    setEditId(null)
  }

  const startEdit = (n) => {
    setEditId(n.id)
    setForm({
      title: n.title || '',
      content: n.content || '',
      category: n.category || 'news',
      image_url: n.image_url || '',
      date: n.date || todayISO(),
    })
    setMsg(null)
  }

  const onFile = async (file) => {
    if (!file) return
    setUploading(true)
    try {
      const { url } = await storage.upload(file, file.name)
      set('image_url', url)
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل رفع الصورة.' })
    } finally {
      setUploading(false)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    if (!form.title.trim()) {
      setMsg({ kind: 'error', text: 'العنوان مطلوب.' })
      return
    }
    setBusy(true)
    const payload = {
      title: form.title.trim(),
      content: form.content.trim(),
      category: form.category,
      image_url: form.image_url.trim(),
      date: form.date || todayISO(),
    }
    try {
      if (editId) {
        await db.updateShared('news', editId, payload)
        setMsg({ kind: 'ok', text: 'تم تحديث الخبر.' })
      } else {
        await db.insertShared('news', payload)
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
      await db.deleteShared('news', n.id)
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
              <option value="news">خبر / تقرير</option>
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
          <div className="md:col-span-2">
            <span className="label">صورة الخبر</span>
            <div className="flex items-center gap-2">
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300 bg-sky-50 px-3 py-2.5 text-[12px] font-bold text-sky-700 cursor-pointer hover:bg-sky-100">
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {uploading ? 'جارٍ الرفع...' : 'رفع صورة'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
              </label>
              <input
                className="field flex-1"
                value={form.image_url}
                onChange={(e) => set('image_url', e.target.value)}
                placeholder="أو الصق رابط صورة"
                dir="ltr"
              />
            </div>
          </div>
          {form.image_url && (
            <div className="md:col-span-3">
              <SafeImage
                src={form.image_url}
                alt="معاينة"
                wrapperClassName="w-48 aspect-[16/9] rounded-xl border border-slate-200"
                className="w-full h-full object-cover"
              />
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
              <SafeImage
                src={n.image_url}
                alt={n.title}
                wrapperClassName="w-14 h-11 rounded-lg shrink-0"
                className="w-full h-full object-cover"
              />
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-bold text-slate-900 truncate">{n.title}</div>
                <div className="text-[10px] text-slate-500">
                  {n.category === 'project' ? 'مشروع' : 'خبر'} · {fmtDate(n.date)}
                </div>
              </div>
              <RowActions onEdit={() => startEdit(n)} onDelete={() => remove(n)} />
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
