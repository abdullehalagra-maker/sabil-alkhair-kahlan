import { useState } from 'react'
import { Upload, Loader2, Plus, X } from 'lucide-react'
import { normalizeNewsItem, projectData } from '../../lib/project-data'
import { useLiveShared } from '../../lib/useLive'
import { fmtDate, todayISO } from '../../format'
import SafeImage from '../SafeImage'
import { AdminCard, Field, Notice, RowActions } from './ui'

const EMPTY = { title: '', content: '', category: 'news', images: [], people_photos: [], date: todayISO() }
const IMAGE_COMPRESSION_THRESHOLD = 1.5 * 1024 * 1024
const MAX_IMAGE_DIMENSION = 2200

async function optimizeImage(file) {
  if (
    !file.type.startsWith('image/') ||
    ['image/gif', 'image/svg+xml'].includes(file.type) ||
    typeof createImageBitmap !== 'function'
  ) return file

  const bitmap = await createImageBitmap(file)
  try {
    if (
      file.size <= IMAGE_COMPRESSION_THRESHOLD &&
      Math.max(bitmap.width, bitmap.height) <= MAX_IMAGE_DIMENSION
    ) return file

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('تعذّر تجهيز الصورة للضغط.')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    let blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86))
    let type = 'image/webp'
    if (!blob) {
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
      type = 'image/jpeg'
    }
    if (!blob) throw new Error('تعذّر ضغط الصورة في هذا المتصفح.')
    if (blob.size >= file.size) return file

    const extension = type === 'image/webp' ? 'webp' : 'jpg'
    const name = `${file.name.replace(/\.[^.]+$/, '') || 'image'}.${extension}`
    return new File([blob], name, { type, lastModified: file.lastModified })
  } finally {
    bitmap.close()
  }
}

export default function AdminNews() {
  const { data } = useLiveShared('news', { order: '-date' })
  const items = (data || []).map(normalizeNewsItem)
  const [form, setForm] = useState(EMPTY)
  const [imageUrlDraft, setImageUrlDraft] = useState('')
  const [editId, setEditId] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const peopleMode = form.category === 'report' || form.people_photos.length > 10

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const reset = () => {
    setForm(EMPTY)
    setImageUrlDraft('')
    setEditId(null)
  }

  const startEdit = (n) => {
    const item = normalizeNewsItem(n)
    setEditId(n.id)
    setForm({
      title: item.title,
      content: item.content,
      category: item.category,
      images: item.images,
      people_photos: item.people_photos,
      date: item.date || todayISO(),
    })
    setImageUrlDraft('')
    setMsg(null)
  }

  const uploadFiles = async (selected) => {
    const uploaded = []
    for (const file of selected) {
      const optimized = await optimizeImage(file)
      uploaded.push(await projectData.upload(optimized, optimized.name || file.name))
    }
    return uploaded
  }

  const onPeopleFiles = async (files) => {
    const selected = Array.from(files || [])
    if (!selected.length) return
    setUploading(true)
    try {
      const uploaded = await uploadFiles(selected)
      set('people_photos', [
        ...form.people_photos,
        ...uploaded.map(({ url }) => ({ image: url, name: '' })),
      ])
      setMsg(null)
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعذّر رفع صور الأشخاص.' })
    } finally {
      setUploading(false)
    }
  }

  const onFiles = async (files) => {
    const selected = Array.from(files || [])
    if (!selected.length) return
    if (form.images.length + selected.length > 5) {
      if (peopleMode) {
        await onPeopleFiles(selected)
        return
      }
      setMsg({ kind: 'error', text: 'يمكن إضافة خمس صور عادية كحد أقصى.' })
      return
    }
    setUploading(true)
    try {
      const uploaded = await uploadFiles(selected)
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

  const updatePeoplePhoto = (index, patch) => {
    set(
      'people_photos',
      form.people_photos.map((photo, photoIndex) =>
        photoIndex === index ? { ...photo, ...patch } : photo,
      ),
    )
  }

  const removePeoplePhoto = (index) => {
    set('people_photos', form.people_photos.filter((_, photoIndex) => photoIndex !== index))
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    if (!form.title.trim()) {
      setMsg({ kind: 'error', text: 'العنوان مطلوب.' })
      return
    }
    if (form.images.length > 5 || (!form.images.length && !form.people_photos.some((photo) => photo.image))) {
      setMsg({ kind: 'error', text: 'أضف صورة واحدة على الأقل، وبحد أقصى خمس صور عادية.' })
      return
    }
    setBusy(true)
    const payload = {
      title: form.title.trim(),
      content: form.content.trim(),
      category: form.category,
      images: form.images,
      image_url: form.images[0] || form.people_photos.find((photo) => photo.image)?.image || '',
      people_photos: form.people_photos
        .filter((photo) => photo.image)
        .map((photo) => ({ image: photo.image, name: photo.name.trim() })),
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
                  disabled={uploading || (form.images.length >= 5 && !peopleMode)}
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
          {(peopleMode || form.people_photos.length > 0) && (
            <div className="md:col-span-3 space-y-3">
              <div>
                <span className="label">صور الأشخاص وأسماؤهم</span>
                <p className="text-[11px] text-slate-500">
                  أضف صورة لكل شخص واكتب اسمه مباشرة أسفلها. يمكن إضافة أكثر من عشر صور للتقارير.
                </p>
              </div>
              <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-300 bg-emerald-50 px-3 py-2.5 text-[12px] font-bold text-emerald-700 cursor-pointer hover:bg-emerald-100">
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {uploading ? 'جارٍ الرفع...' : 'رفع صور أشخاص'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    onPeopleFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
              {form.people_photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                  {form.people_photos.map((photo, index) => (
                    <div key={`${photo.image || 'person'}-${index}`} className="min-w-0">
                      {photo.image && (
                        <div className="relative">
                          <SafeImage
                            src={photo.image}
                            alt={photo.name || `صورة الشخص ${index + 1}`}
                            wrapperClassName="aspect-square rounded-xl border border-slate-200"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removePeoplePhoto(index)}
                            disabled={uploading}
                            className="absolute top-1 left-1 w-7 h-7 rounded-full bg-white/90 text-rose-600 shadow flex items-center justify-center"
                            aria-label={`حذف صورة الشخص ${index + 1}`}
                          >
                            <X size={15} />
                          </button>
                        </div>
                      )}
                      <input
                        className="field mt-1.5 w-full"
                        value={photo.name}
                        onChange={(e) => updatePeoplePhoto(index, { name: e.target.value })}
                        placeholder="اسم الشخص"
                        aria-label={`اسم الشخص بالصورة ${index + 1}`}
                      />
                    </div>
                  ))}
                </div>
              )}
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
              {n.cover_image && (
                <SafeImage
                  src={n.cover_image}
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
