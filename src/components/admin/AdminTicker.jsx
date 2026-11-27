import { useState } from 'react'
import { Plus, Save, ArrowUp, ArrowDown, Radio } from 'lucide-react'
import { db } from '../../lib/db'
import { useLiveShared } from '../../lib/useLive'
import { AdminCard, Field, Notice, RowActions } from './ui'

const BADGES = { news: 'خبر', project: 'مشروع', alert: 'تنبيه' }
const EMPTY = { text: '', badge: 'news', active: true }

// إدارة قائمة الشريط الإخباري المتحرك (من 1 إلى 3 أخبار) دون تعديل الكود
export default function AdminTicker() {
  const { data } = useLiveShared('ticker', { order: 'sort_order' })
  const items = [...(data || [])].sort(
    (a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0),
  )
  const [form, setForm] = useState(EMPTY)
  const [editId, setEditId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const reset = () => {
    setForm(EMPTY)
    setEditId(null)
  }

  const startEdit = (t) => {
    setEditId(t.id)
    setForm({ text: t.text || '', badge: t.badge || 'news', active: t.active !== false })
    setMsg(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    const text = form.text.trim()
    if (!text) {
      setMsg({ kind: 'error', text: 'نص الخبر مطلوب.' })
      return
    }
    setBusy(true)
    try {
      if (editId) {
        await db.updateShared('ticker', editId, {
          text,
          badge: form.badge,
          active: form.active,
        })
        setMsg({ kind: 'ok', text: 'تم تحديث الخبر في الشريط.' })
      } else {
        const maxOrder = items.reduce(
          (m, t) => Math.max(m, Number(t.sort_order) || 0),
          -1,
        )
        await db.insertShared('ticker', {
          text,
          badge: form.badge,
          active: form.active,
          sort_order: maxOrder + 1,
        })
        setMsg({ kind: 'ok', text: 'تمت إضافة الخبر إلى الشريط المتحرك.' })
      }
      reset()
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحفظ.' })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (t) => {
    if (!window.confirm(`حذف «${t.text}» من الشريط؟`)) return
    try {
      await db.deleteShared('ticker', t.id)
      setMsg({ kind: 'ok', text: 'تم الحذف من الشريط.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحذف.' })
    }
  }

  const toggle = async (t) => {
    try {
      await db.updateShared('ticker', t.id, { active: t.active === false })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل التحديث.' })
    }
  }

  const move = async (t, dir) => {
    const idx = items.findIndex((x) => x.id === t.id)
    const j = idx + dir
    if (idx < 0 || j < 0 || j >= items.length) return
    const next = [...items]
    const [row] = next.splice(idx, 1)
    next.splice(j, 0, row)
    const ops = next
      .map((x, i) => ({ x, i }))
      .filter(({ x, i }) => Number(x.sort_order) !== i)
      .map(({ x, i }) => ({
        action: 'updateShared',
        collection: 'ticker',
        id: x.id,
        data: { sort_order: i },
      }))
    if (!ops.length) return
    try {
      await db.batch(ops)
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الترتيب.' })
    }
  }

  return (
    <div className="space-y-4">
      <AdminCard
        title={editId ? 'تعديل خبر في الشريط' : 'إضافة خبر إلى الشريط المتحرك'}
        desc="اكتب من 1 إلى 3 أخبار قصيرة تظهر متحركة أعلى الصفحة الرئيسية باستمرار. تظهر التغييرات فوراً على الموقع العام."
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
        <form onSubmit={submit} className="grid md:grid-cols-[2fr_1fr] gap-3">
          <Field label="نص الخبر" hint="اجعلها جملة واحدة قصيرة لسهولة القراءة في الشريط المتحرك.">
            <input
              className="field"
              value={form.text}
              onChange={(e) => set('text', e.target.value)}
              placeholder="مثال: تم رصف 3 كم من المرحلة الرابعة بحمد الله"
            />
          </Field>
          <Field label="الشارة">
            <select
              className="field"
              value={form.badge}
              onChange={(e) => set('badge', e.target.value)}
            >
              {Object.entries(BADGES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <label className="md:col-span-2 inline-flex items-center gap-2 text-[12px] font-bold text-slate-700">
            <input
              type="checkbox"
              checked={form.active !== false}
              onChange={(e) => set('active', e.target.checked)}
              className="w-4 h-4 accent-sky-600"
            />
            معروض في الشريط
          </label>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="btn-primary text-sm disabled:opacity-60"
            >
              {busy ? 'جارٍ الحفظ...' : editId ? <Save size={16} /> : <Plus size={16} />}
              {busy ? '' : editId ? 'حفظ التعديلات' : 'إضافة إلى الشريط'}
            </button>
          </div>
        </form>
      </AdminCard>

      <AdminCard
        title={`أخبار الشريط (${items.length})`}
        desc={
          items.length === 0
            ? 'القائمة فارغة حالياً — يعرض الشريط تلقائياً آخر الأخبار المنشورة في صفحة الأخبار.'
            : 'الترتيب من الأعلى إلى الأسفل هو ترتيب الظهور في الشريط.'
        }
      >
        <div className="space-y-2">
          {items.map((t, i) => (
            <div key={t.id} className="card-flat p-2.5 flex items-center gap-3 bg-white">
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                <Radio size={14} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-bold text-slate-900 truncate">{t.text}</div>
                <div className="text-[10px] text-slate-500">
                  {BADGES[t.badge] || 'خبر'} ·{' '}
                  {t.active === false ? (
                    <span className="text-amber-600 font-bold">مخفي</span>
                  ) : (
                    <span className="text-emerald-600 font-bold">معروض</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => move(t, -1)}
                  disabled={i === 0}
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30"
                  aria-label="لأعلى"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  onClick={() => move(t, 1)}
                  disabled={i === items.length - 1}
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30"
                  aria-label="لأسفل"
                >
                  <ArrowDown size={13} />
                </button>
              </div>
              <button
                onClick={() => toggle(t)}
                className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 shrink-0"
              >
                {t.active === false ? 'إظهار' : 'إخفاء'}
              </button>
              <RowActions onEdit={() => startEdit(t)} onDelete={() => remove(t)} />
            </div>
          ))}
          {items.length === 0 && (
            <p className="py-8 text-center text-[12px] text-slate-400">
              لا توجد أخبار مخصّصة للشريط بعد.
            </p>
          )}
        </div>
      </AdminCard>
    </div>
  )
}
