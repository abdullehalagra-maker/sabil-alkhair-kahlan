import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { projectData } from '../../lib/project-data'
import { useSettings } from '../../hooks/useData'
import { AdminCard, Field, Notice } from './ui'

export default function AdminSettings() {
  const settings = useSettings()
  const [rate, setRate] = useState('145')
  const [whatsapp, setWhatsapp] = useState('')
  const [notes, setNotes] = useState('')
  const [accounts, setAccounts] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    if (!settings.raw || !settings.raw.id) return
    setRate(String(settings.sar_rate ?? 145))
    setWhatsapp(settings.whatsapp || '')
    setNotes(settings.notes || '')
    setAccounts(settings.accounts || [])
  }, [settings.raw?.id, settings.raw?.updatedAt])

  const setAcc = (i, k, v) =>
    setAccounts((list) => list.map((a, idx) => (idx === i ? { ...a, [k]: v } : a)))

  const addAcc = () =>
    setAccounts((list) => [...list, { name: '', number: '', holder: '', currency: 'YER' }])

  const removeAcc = (i) => setAccounts((list) => list.filter((_, idx) => idx !== i))

  const save = async (e) => {
    e.preventDefault()
    setMsg(null)
    setBusy(true)
    try {
      await projectData.upsert(
        'settings',
        {
          sar_rate: Number(rate) || 145,
          whatsapp: whatsapp.replace(/\s+/g, ''),
          notes: notes.trim(),
          accounts: accounts
            .filter((a) => a.name.trim() || a.number.trim())
            .map((a) => ({
              name: a.name.trim(),
              number: a.number.trim(),
              holder: (a.holder || '').trim(),
              currency: a.currency || 'YER',
            })),
        },
        'transfer',
      )
      setMsg({ kind: 'ok', text: 'تم حفظ إعدادات التحويل.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحفظ.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <AdminCard title="حسابات التحويل" desc="تظهر هذه الحسابات في نافذة «تبرع الآن» للزوار.">
        <Notice kind={msg?.kind}>{msg?.text}</Notice>
        <div className="space-y-3">
          {accounts.map((a, i) => (
            <div
              key={i}
              className="card-flat p-3 grid md:grid-cols-[1.2fr_1.2fr_1fr_0.8fr_auto] gap-2 items-end bg-white"
            >
              <Field label="اسم البنك / المحفظة">
                <input
                  className="field"
                  value={a.name}
                  onChange={(e) => setAcc(i, 'name', e.target.value)}
                  placeholder="بنك التضامن"
                />
              </Field>
              <Field label="رقم الحساب">
                <input
                  className="field"
                  value={a.number}
                  onChange={(e) => setAcc(i, 'number', e.target.value)}
                  placeholder="1234 5678"
                  dir="ltr"
                />
              </Field>
              <Field label="اسم صاحب الحساب">
                <input
                  className="field"
                  value={a.holder || ''}
                  onChange={(e) => setAcc(i, 'holder', e.target.value)}
                  placeholder="لجنة المشروع"
                />
              </Field>
              <Field label="العملة">
                <select
                  className="field"
                  value={a.currency || 'YER'}
                  onChange={(e) => setAcc(i, 'currency', e.target.value)}
                >
                  <option value="YER">يمني</option>
                  <option value="SAR">سعودي</option>
                </select>
              </Field>
              <button
                type="button"
                onClick={() => removeAcc(i)}
                className="h-10 w-10 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center"
                aria-label="حذف الحساب"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {accounts.length === 0 && (
            <p className="text-[12px] text-slate-400 py-4 text-center">لا توجد حسابات مضافة.</p>
          )}
          <button type="button" onClick={addAcc} className="btn-outline text-[12px] px-3 py-2">
            <Plus size={15} /> إضافة حساب
          </button>
        </div>
      </AdminCard>

      <AdminCard
        title="إعدادات عامة"
        desc="سعر التحويل يُستخدم لحساب النسبة المئوية الموحّدة بين العملتين."
      >
        <div className="grid md:grid-cols-2 gap-3">
          <Field label="سعر صرف الريال السعودي مقابل اليمني" hint="مثال: 1 ر.س = 145 ر.ي">
            <input
              className="field"
              type="number"
              min="1"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </Field>
          <Field label="رقم واتساب اللجنة" hint="بصيغة دولية بدون + مثال: 967770000000">
            <input
              className="field"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              dir="ltr"
              placeholder="967770000000"
            />
          </Field>
          <Field label="ملاحظات تظهر للمتبرع" className="md:col-span-2">
            <textarea
              className="field min-h-[80px]"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="يرجى إرسال صورة الإشعار بعد التحويل..."
            />
          </Field>
        </div>
        <button type="submit" disabled={busy} className="btn-primary text-sm mt-4 disabled:opacity-60">
          {busy ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
        </button>
      </AdminCard>
    </form>
  )
}
