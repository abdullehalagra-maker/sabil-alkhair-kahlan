import { useState } from 'react'
import { projectData } from '../../lib/project-data'
import { usePhases } from '../../hooks/useData'
import { num, ordinal, sortPhasesDesc, TRACK_NAMES } from '../../format'
import StatusBadge from '../StatusBadge'
import { AdminCard, Field, Notice, RowActions } from './ui'

const EMPTY = {
  title: '',
  description: '',
  location: '',
  target_yer: '',
  target_sar: '',
  work_progress: '0',
  status: 'planning',
  start_date: '',
  end_date: '',
  order: '',
}

export default function AdminPhases() {
  const { phases } = usePhases()
  const [form, setForm] = useState(EMPTY)
  const [editId, setEditId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  // المراحل والمسارات مرتبة تنازلياً (الأحدث أولاً) في القائمة
  const phasesDesc = sortPhasesDesc(phases)

  // معاينة الاسم الموحد الناتج عن رقم الترتيب المُدخل: 5.1 ← المرحلة الخامسة - المسار الأول
  const previewOrder = (() => {
    const n = Number(form.order)
    if (!Number.isFinite(n) || n <= 0) return null
    const base = Math.floor(n + 1e-9)
    const track = Math.round((n - base) * 10 + 1e-9)
    const name = ordinal(Math.max(0, base - 1))
    const label =
      track > 0 ? `${name} - ${TRACK_NAMES[track - 1] || `المسار ${num(track)}`}` : name
    return { label, code: track > 0 ? `${base}.${track}` : String(base) }
  })()

  // الرقم المقترح للمرحلة الجديدة = أعلى رقم ترتيب موجود + 1
  const suggestedOrder = (() => {
    if (!phases.length) return 1
    const top = Math.max(...phases.map((p) => Number(p.base) || Number(p.order) || 0))
    return Math.round((top + 1) * 10) / 10
  })()

  const reset = () => {
    setForm(EMPTY)
    setEditId(null)
  }

  const startEdit = (p) => {
    setEditId(p.id)
    setForm({
      title: p.title || '',
      description: p.description || '',
      location: p.location || '',
      target_yer: String(p.target_yer ?? ''),
      target_sar: String(p.target_sar ?? ''),
      work_progress: String(p.work_progress ?? 0),
      status: p.status || 'planning',
      start_date: p.start_date || '',
      end_date: p.end_date || '',
      order: String(p.code || p.order || p.sort_order || ''),
    })
    setMsg(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    if (!form.title.trim()) {
      setMsg({ kind: 'error', text: 'عنوان المرحلة مطلوب.' })
      return
    }
    const workProgress = Number(form.work_progress)
    if (
      !form.work_progress.trim() ||
      !Number.isFinite(workProgress) ||
      workProgress < 0 ||
      workProgress > 100
    ) {
      setMsg({ kind: 'error', text: 'نسبة إنجاز العمل يجب أن تكون رقماً بين 0 و100.' })
      return
    }
    setBusy(true)
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      target_yer: Number(form.target_yer) || 0,
      target_sar: Number(form.target_sar) || 0,
      work_progress: workProgress,
      status: form.status,
      start_date: form.start_date || '',
      end_date: form.end_date || '',
      order: Number(form.order) || suggestedOrder,
      sort_order: Number(form.order) || suggestedOrder,
    }
    try {
      if (editId) {
        await projectData.update('phases', editId, payload)
        setMsg({ kind: 'ok', text: 'تم تحديث المرحلة.' })
      } else {
        await projectData.insert('phases', payload)
        setMsg({ kind: 'ok', text: 'تمت إضافة المرحلة.' })
      }
      reset()
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل حفظ المرحلة.' })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (p) => {
    if (!window.confirm(`حذف «${p.title}»؟ ستبقى تبرعاتها في السجل بدون مرحلة.`)) return
    try {
      await projectData.delete('phases', p.id)
      setMsg({ kind: 'ok', text: 'تم حذف المرحلة.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحذف.' })
    }
  }

  return (
    <div className="space-y-4">
      <AdminCard
        title={editId ? 'تعديل مرحلة' : 'إضافة مرحلة جديدة'}
        desc="رقم الترتيب يحدد اسم المرحلة وترتيب ظهورها: 5.1 = المرحلة الخامسة - المسار الأول، و5.2 = المسار الثاني، و4 = المرحلة الرابعة (مسار واحد). العرض في التطبيق من الأحدث إلى الأقدم."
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
          <Field label="عنوان المرحلة" className="md:col-span-2">
            <input
              className="field"
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="المرحلة الثالثة: رصف الأحياء الفرعية"
            />
          </Field>
          <Field label="الحالة">
            <select
              className="field"
              value={form.status}
              onChange={(e) => set('status', e.target.value)}
            >
              <option value="planning">قيد التخطيط</option>
              <option value="active">قيد التنفيذ / التبرع</option>
              <option value="completed">مكتملة</option>
            </select>
          </Field>
          <Field label="الوصف" className="md:col-span-3">
            <textarea
              className="field min-h-[80px]"
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="تفاصيل أعمال المرحلة..."
            />
          </Field>
          <Field label="الموقع">
            <input
              className="field"
              value={form.location}
              onChange={(e) => set('location', e.target.value)}
              placeholder="الحي / الشارع"
            />
          </Field>
          <Field label="المبلغ المستهدف (ريال يمني)">
            <input
              className="field"
              type="number"
              min="0"
              value={form.target_yer}
              onChange={(e) => set('target_yer', e.target.value)}
              placeholder="18000000"
            />
          </Field>
          <Field label="المبلغ المستهدف (ريال سعودي)">
            <input
              className="field"
              type="number"
              min="0"
              value={form.target_sar}
              onChange={(e) => set('target_sar', e.target.value)}
              placeholder="250000"
            />
          </Field>
          <Field label="نسبة إنجاز العمل (%)">
            <input
              className="field"
              type="number"
              min="0"
              max="100"
              step="any"
              value={form.work_progress}
              onChange={(e) => set('work_progress', e.target.value)}
              placeholder="0 - 100"
            />
          </Field>
          <Field label="تاريخ البدء">
            <input
              className="field"
              type="date"
              value={form.start_date}
              onChange={(e) => set('start_date', e.target.value)}
            />
          </Field>
          <Field label="تاريخ الانتهاء المتوقع">
            <input
              className="field"
              type="date"
              value={form.end_date}
              onChange={(e) => set('end_date', e.target.value)}
            />
          </Field>
          <Field label="رقم الترتيب (يدعم المسارات: 5.1 / 5.2)">
            <input
              className="field"
              type="number"
              min="1"
              step="0.1"
              value={form.order}
              onChange={(e) => set('order', e.target.value)}
              placeholder={String(suggestedOrder)}
            />
            <div className="text-[10px] font-bold text-slate-400 mt-1 leading-relaxed">
              {previewOrder
                ? `سيظهر باسم: ${previewOrder.label} · الترتيب ${previewOrder.code}`
                : 'اتركه فارغاً ليأخذ الرقم المقترح تلقائياً.'}
            </div>
          </Field>
          <div className="md:col-span-3">
            <button type="submit" disabled={busy} className="btn-primary text-sm disabled:opacity-60">
              {busy ? 'جارٍ الحفظ...' : editId ? 'حفظ التعديلات' : 'إضافة المرحلة'}
            </button>
          </div>
        </form>
      </AdminCard>

      <AdminCard title={`المراحل والمسارات (${phases.length})`}>
        <div className="space-y-2">
          {phasesDesc.map((p) => (
            <div key={p.id} className="card-flat p-3.5 flex items-center gap-3 bg-white">
              <div className="w-12 h-8 rounded-lg bg-sky-50 text-sky-600 text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                {p.code}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[12px] font-extrabold text-sky-700 bg-sky-50 rounded-md px-2 py-0.5">
                    {p.label}
                  </span>
                  <StatusBadge status={p.status} />
                </div>
                <div className="text-[12px] font-bold text-slate-900 mt-1 truncate">{p.title}</div>
                <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  الهدف: {num(p.target_yer)} ر.ي · {num(p.target_sar)} ر.س
                </div>
              </div>
              <RowActions onEdit={() => startEdit(p)} onDelete={() => remove(p)} />
            </div>
          ))}
          {phases.length === 0 && (
            <p className="py-8 text-center text-[12px] text-slate-400">لا توجد مراحل بعد.</p>
          )}
        </div>
      </AdminCard>
    </div>
  )
}
