import { useState } from 'react'
import { Plus, Trash2, Package } from 'lucide-react'
import { projectData } from '../../lib/project-data'
import { useLiveShared } from '../../lib/useLive'
import { usePhases } from '../../hooks/useData'
import { useDonationContacts } from '../../hooks/useDonationContacts'
import { share } from '../../lib/share'
import DonationDeliveryToggle from '../DonationDeliveryToggle'
import {
  displayNameFull,
  fmtDate,
  hasInKind,
  IDENTITY,
  inKindList,
  money,
  normalizeDonorPhone,
  sortPhasesDesc,
  todayISO,
} from '../../format'
import { AdminCard, Field, Notice, RowActions } from './ui'
import AdminDonationImport from './AdminDonationImport'

const EMPTY = {
  display_mode: 'name',
  donor_name: '',
  via_name: '',
  phrase: '',
  amount: '',
  currency: 'YER',
  phase_id: '',
  date: todayISO(),
  in_kind: [],
  is_delivered: false,
  donor_phone: '',
  notify_whatsapp: false,
}

const MODES = ['name', 'male', 'female', 'via']

const EMPTY_ITEM = { item: '', qty: '', unit: '' }

export default function AdminDonations() {
  const { phases } = usePhases()
  const { data, error: donationsError } = useLiveShared('donations', { order: '-date' })
  const donations = data || []
  const { contacts, error: contactsError } = useDonationContacts(donations, true)
  const donationsWithContacts = donations.map((donation) => ({
    ...donation,
    donor_phone: contacts[donation.id] || donation.donor_phone || '',
  }))
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  // ── التبرعات العينية (زفة نيس، كيس أسمنت، شاص حجار ...) ───────────────
  const addItem = () => setForm((f) => ({ ...f, in_kind: [...f.in_kind, { ...EMPTY_ITEM }] }))
  const setItem = (i, k, v) =>
    setForm((f) => ({
      ...f,
      in_kind: f.in_kind.map((x, idx) => (idx === i ? { ...x, [k]: v } : x)),
    }))
  const removeItem = (i) =>
    setForm((f) => ({ ...f, in_kind: f.in_kind.filter((_, idx) => idx !== i) }))

  const cleanItems = () =>
    form.in_kind
      .map((x) => ({
        item: String(x.item || '').trim(),
        qty: x.qty === '' ? '' : Number(x.qty) || '',
        unit: String(x.unit || '').trim(),
      }))
      .filter((x) => x.item || x.qty || x.unit)

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    const items = cleanItems()
    const amount = Number(form.amount) || 0
    if (amount <= 0 && items.length === 0) {
      setMsg({
        kind: 'error',
        text: 'أدخل مبلغاً نقدياً أكبر من صفر، أو أضف تبرعاً عينياً واحداً على الأقل.',
      })
      return
    }
    if (form.display_mode === 'name' && !form.donor_name.trim()) {
      setMsg({ kind: 'error', text: 'اكتب اسم المتبرع، أو اختر صيغة «فاعل خير» / «فاعلة خير».' })
      return
    }
    if (form.display_mode === 'via' && !form.via_name.trim()) {
      setMsg({ kind: 'error', text: 'اكتب اسم الأخ الذي سلّم المبلغ.' })
      return
    }
    const donorPhone = normalizeDonorPhone(form.donor_phone)
    if (form.donor_phone.trim() && (donorPhone.length < 8 || donorPhone.length > 15)) {
      setMsg({ kind: 'error', text: 'تحقق من رقم الجوال؛ يجب أن يتكون من 8 إلى 15 رقماً.' })
      return
    }
    const shouldNotify = form.notify_whatsapp && Boolean(donorPhone)
    setBusy(true)
    try {
      const mode = form.display_mode
      const donorName =
        mode === 'name'
          ? form.donor_name.trim()
          : mode === 'male'
            ? 'فاعل خير'
            : mode === 'female'
              ? 'فاعلة خير'
              : `عن طريق الأخ ${form.via_name.trim()}`

      await projectData.insert('donations', {
        display_mode: mode,
        donor_name: donorName,
        via_name: mode === 'via' ? form.via_name.trim() : '',
        phrase: String(form.phrase || '').trim(),
        is_anonymous: mode === 'male' || mode === 'female',
        amount: amount > 0 ? amount : 0,
        currency: form.currency,
        phase_id: form.phase_id || phases[0]?.id || '',
        date: form.date || todayISO(),
        in_kind: items,
        is_delivered: form.is_delivered,
        delivered_at: form.is_delivered ? new Date().toISOString() : null,
        donor_phone: donorPhone,
      })
      setForm({ ...EMPTY, phase_id: form.phase_id })
      if (shouldNotify) {
        const donationForMessage = { ...form, donor_name: donorName }
        const amountLabel = amount > 0 ? money(amount, form.currency) : 'تبرع عيني'
        const message = `السلام عليكم أخي الكريم ${displayNameFull(donationForMessage)}، تم قيد تبرعك الكريم في مشروع سبيل الخير - كحلان بمبلغ ${amountLabel}، كتب الله أجرك وتقبل منك.`
        try {
          share.whatsapp(donorPhone, message)
          setMsg({ kind: 'ok', text: 'تم تسجيل التبرع وفتح واتساب لإرسال الإشعار.' })
        } catch (whatsappError) {
          setMsg({
            kind: 'error',
            text: `تم تسجيل التبرع، لكن تعذّر فتح واتساب: ${whatsappError?.message || 'خطأ غير معروف.'}`,
          })
        }
      } else {
        setMsg({ kind: 'ok', text: 'تم تسجيل التبرع بنجاح.' })
      }
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل تسجيل التبرع.' })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id) => {
    if (!window.confirm('سيتم حذف هذا التبرع نهائياً من السجل. متابعة؟')) return
    try {
      await projectData.delete('donations', id)
      setMsg({ kind: 'ok', text: 'تم حذف التبرع.' })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الحذف.' })
    }
  }

  const phaseTitle = (id) => {
    const p = phases.find((x) => x.id === id)
    return p ? `${p.label} (${p.code})` : '—'
  }

  return (
    <div className="space-y-4">
      <AdminDonationImport phases={phases} />

      <AdminCard
        title="تسجيل تبرع جديد"
        desc="اختر صيغة الاسم كما طلبها المتبرع، وأضف التبرعات العينية (مواد ووحدات) بجانب المبلغ النقدي إن وُجدت."
      >
        <Notice kind={msg?.kind || (donationsError || contactsError ? 'error' : 'ok')}>
          {msg?.text ||
            (donationsError?.message
              ? `تعذّر تحميل التبرعات: ${donationsError.message}`
              : contactsError
                ? `تعذّر تحميل أرقام المتبرعين: ${contactsError}`
                : '')}
        </Notice>
        <form onSubmit={submit} className="grid md:grid-cols-3 gap-3">
          <div className="md:col-span-3">
            <label className="label">صيغة ظهور الاسم في السجل</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set('display_mode', m)}
                  className={`choice px-3 py-2.5 text-[12px] font-extrabold ${
                    form.display_mode === m ? 'choice-on text-emerald-800' : 'text-slate-700'
                  }`}
                >
                  {IDENTITY[m]}
                </button>
              ))}
            </div>
          </div>

          {form.display_mode === 'name' && (
            <Field label="اسم المتبرع" className="md:col-span-1">
              <input
                className="field"
                value={form.donor_name}
                onChange={(e) => set('donor_name', e.target.value)}
                placeholder="الاسم الكامل"
              />
            </Field>
          )}

          {form.display_mode === 'via' && (
            <Field label="اسم الأخ الذي سلّم المبلغ" className="md:col-span-1">
              <input
                className="field"
                value={form.via_name}
                onChange={(e) => set('via_name', e.target.value)}
                placeholder="مثال: محمد علي"
              />
            </Field>
          )}

          <Field
            label="عبارة تُدمج مع الاسم (اختياري)"
            className="md:col-span-2"
            hint="تظهر بجانب الاسم في السجل — مثال: عن طريق الأخ محمد، نيابةً عن والده، فاعل خير"
          >
            <input
              className="field"
              value={form.phrase}
              onChange={(e) => set('phrase', e.target.value)}
              placeholder="مثال: عن طريق الأخ محمد"
            />
          </Field>

          <Field label="المبلغ النقدي (اتركه فارغاً إن كان عينياً فقط)">
            <input
              className="field"
              type="number"
              min="0"
              step="1"
              value={form.amount}
              onChange={(e) => set('amount', e.target.value)}
              placeholder="0"
            />
          </Field>
          <Field label="العملة">
            <select
              className="field"
              value={form.currency}
              onChange={(e) => set('currency', e.target.value)}
            >
              <option value="YER">ريال يمني (YER)</option>
              <option value="SAR">ريال سعودي (SAR)</option>
            </select>
          </Field>
          <Field label="المرحلة">
            <select
              className="field"
              value={form.phase_id}
              onChange={(e) => set('phase_id', e.target.value)}
            >
              <option value="">— اختر المرحلة —</option>
              {sortPhasesDesc(phases).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.code}) — {p.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="تاريخ التبرع">
            <input
              className="field"
              type="date"
              value={form.date}
              onChange={(e) => set('date', e.target.value)}
            />
          </Field>

          <Field
            label="رقم جوال المتبرع (اختياري)"
            className="md:col-span-2"
            hint="يُحوّل تلقائياً إلى صيغة دولية عند الحفظ (967 لليمني و966 للسعودي)."
          >
            <input
              className="field"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={form.donor_phone}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  donor_phone: e.target.value,
                  notify_whatsapp: e.target.value.trim() ? current.notify_whatsapp : false,
                }))
              }
              placeholder="مثال: 7xxxxxxxx أو 05xxxxxxxx"
            />
          </Field>

          <label
            className={`md:col-span-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-[12px] font-bold text-emerald-800 ${
              form.donor_phone.trim() ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
            }`}
          >
            <input
              type="checkbox"
              checked={form.notify_whatsapp}
              disabled={!form.donor_phone.trim()}
              onChange={(e) => set('notify_whatsapp', e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            إرسال إشعار واتساب بعد حفظ التبرع
          </label>

          <label className="md:col-span-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-[12px] font-bold text-emerald-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_delivered}
              onChange={(e) => set('is_delivered', e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            تم استلام المبلغ الآن
          </label>

          {/* التبرعات العينية */}
          <div className="md:col-span-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-800">
                <Package size={14} /> التبرعات العينية (مواد ووحدات)
              </div>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-300 text-amber-800 text-[11px] font-bold px-2.5 py-1.5 hover:bg-amber-100"
              >
                <Plus size={13} /> إضافة مادة
              </button>
            </div>

            {form.in_kind.length === 0 ? (
              <p className="text-[10px] text-amber-700/80 leading-relaxed">
                لا توجد مواد عينية في هذا التبرع. أمثلة: «زفة نيس» — 2 شاص، «كيس أسمنت» — 50 كيس،
                «شاص حجار» — 1 شاص.
              </p>
            ) : (
              <div className="space-y-2">
                {form.in_kind.map((it, i) => (
                  <div key={i} className="grid grid-cols-[1.6fr_0.7fr_0.9fr_auto] gap-2 items-center">
                    <input
                      className="field bg-white"
                      value={it.item}
                      onChange={(e) => setItem(i, 'item', e.target.value)}
                      placeholder="المادة (زفة نيس)"
                    />
                    <input
                      className="field bg-white"
                      type="number"
                      min="0"
                      value={it.qty}
                      onChange={(e) => setItem(i, 'qty', e.target.value)}
                      placeholder="الكمية"
                    />
                    <input
                      className="field bg-white"
                      value={it.unit}
                      onChange={(e) => setItem(i, 'unit', e.target.value)}
                      placeholder="الوحدة (شاص)"
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(i)}
                      className="w-9 h-9 rounded-lg bg-white border border-red-200 text-red-500 flex items-center justify-center hover:bg-red-50"
                      aria-label="حذف المادة"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-3 flex flex-wrap items-center gap-2">
            <button type="submit" disabled={busy} className="btn-primary text-sm disabled:opacity-60">
              {busy ? 'جارٍ الحفظ...' : 'حفظ التبرع'}
            </button>
          </div>
        </form>
      </AdminCard>

      <AdminCard
        title={`آخر التبرعات (${donations.length})`}
        desc="أحدث 50 تبرعاً — يمكنك حذف أي تبرع خاطئ."
      >
        <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
          {donationsWithContacts.slice(0, 50).map((d) => (
            <div key={d.id} className="py-3 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="text-[13px] font-bold text-slate-900 truncate">
                    {displayNameFull(d)}
                  </div>
                  <DonationDeliveryToggle
                    donation={d}
                    onError={(error) => setMsg({ kind: 'error', text: error?.message || 'تعذّر تحديث حالة التسليم.' })}
                  />
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {phaseTitle(d.phase_id)} · {fmtDate(d.date)}
                </div>
                {hasInKind(d) && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {inKindList(d).map((x, i) => (
                      <span
                        key={i}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200"
                      >
                        {x.item || 'تبرع عيني'}
                        {x.qty ? ` · ${x.qty}${x.unit ? ` ${x.unit}` : ''}` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-[13px] font-extrabold text-sky-700 tabular-nums shrink-0">
                {Number(d.amount) > 0 ? money(d.amount, d.currency) : '—'}
              </div>
              <RowActions onDelete={() => remove(d.id)} />
            </div>
          ))}
          {donations.length === 0 && (
            <p
              role={donationsError ? 'alert' : undefined}
              className={`py-8 text-center text-[12px] ${donationsError ? 'text-red-600' : 'text-slate-400'}`}
            >
              {donationsError?.message
                ? `تعذّر تحميل التبرعات: ${donationsError.message}`
                : 'لا توجد تبرعات مسجّلة بعد.'}
            </p>
          )}
        </div>
      </AdminCard>
    </div>
  )
}
