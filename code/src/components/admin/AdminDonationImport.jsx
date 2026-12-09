import { useState } from 'react'
import { Upload, FileSpreadsheet, CheckCircle2, X, AlertTriangle, Layers } from 'lucide-react'
import { readSpreadsheet } from '../../lib/spreadsheet'
import { projectData } from '../../lib/project-data'
import { displayNameFull, inKindText, money, num, ordinal, sortPhasesDesc, todayISO } from '../../format'
import { AdminCard, Field, Notice } from './ui'

// ── تطبيع أسماء الأعمدة لقراءة ملفات بأي صيغة (عربية أو إنجليزية) ───────
const normalize = (s) =>
  String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[_\-/\\]+/g, ' ')
    .replace(/\s+/g, ' ')

const ALIASES = {
  name: ['الاسم', 'اسم المتبرع', 'المتبرع', 'اسم', 'name', 'donor', 'donor name'],
  amount: ['المبلغ', 'مبلغ', 'المبلغ المالي', 'amount', 'value', 'total'],
  currency: ['العملة', 'عمله', 'currency', 'cur'],
  phase: ['المرحلة', 'مرحله', 'اسم المرحلة', 'phase', 'phase name', 'stage'],
  date: ['التاريخ', 'تاريخ', 'تاريخ التبرع', 'date', 'day'],
  mode: ['صيغة الاسم', 'صيغة الظهور', 'الصيغة', 'display mode', 'mode', 'identity'],
  via: ['عن طريق', 'اسم الاخ', 'اسم الاخ الذي سلم المبلغ', 'via', 'via name', 'through'],
  phrase: ['عبارة', 'العبارة', 'ملاحظة', 'ملاحظات', 'phrase', 'note', 'notes'],
  item: [
    'التبرع العيني',
    'تبرع عيني',
    'العيني',
    'عيني',
    'عينية',
    'عينيه',
    'عينى',
    'المواد العينية',
    'المادة العينية',
    'المادة',
    'الصنف',
    'البيان العيني',
    'البيان',
    'بيان',
    'الوصف',
    'تفاصيل',
    'in kind',
    'inkind',
    'in-kind',
    'kind',
    'item',
  ],
  qty: ['الكمية', 'العدد', 'عدد', 'qty', 'quantity', 'count'],
  unit: ['الوحدة', 'وحده', 'unit', 'measure'],
}

const findKey = (row, names) => {
  const wanted = names.map(normalize)
  for (const k of Object.keys(row)) {
    if (wanted.includes(normalize(k))) return k
  }
  return null
}

const parseNumber = (v) => {
  if (v === null || v === undefined) return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  let s = String(v).trim()
  if (!s) return null
  s = s
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\d.-]/g, '')
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const parseDate = (v) => {
  if (v === null || v === undefined || String(v).trim() === '') return todayISO()
  const raw = String(v).trim().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  // تاريخ إكسل الرقمي (رقم متسلسل)
  if (/^\d{5}(\.\d+)?$/.test(raw)) {
    const n = Number(raw)
    if (n > 20000 && n < 60000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000)
      if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10)
    }
  }
  const d = new Date(raw.replace(/\//g, '-'))
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10)
  return todayISO()
}

// نص التبرع العيني يُنسخ كما هو تماماً (مع توحيد المسافات وفواصل الأسطر فقط)
const asText = (v) =>
  String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200e\u200f]/g, '')
    .split('\n')
    .map((s) => s.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter(Boolean)
    .join(' · ')

const hasLetters = (s) => /[A-Za-z\u0600-\u06FF]/.test(String(s || ''))

const parseCurrency = (v) => {
  const s = normalize(v)
  if (s.includes('سعود') || s.includes('sar') || s.includes('ر س') || s === 'رس') return 'SAR'
  return 'YER'
}

const parseMode = (v) => {
  const s = normalize(v)
  if (!s) return 'name'
  if (s.includes('فاعل خير') || s.includes('فاعل')) return 'male'
  if (s.includes('فاعله') || s.includes('فاعلة')) return 'female'
  if (s.includes('عن طريق') || s.includes('via') || s.includes('اخ')) return 'via'
  return 'name'
}

const matchPhase = (phases, v) => {
  const s = normalize(v)
  if (!s) return ''
  const digitsOnly = s.match(/^(\d+(?:\.\d+)?)$/)

  // 1) الرقم الموحد للمرحلة أو المسار (5.1 / 5.2 / 4)
  if (digitsOnly) {
    const code = digitsOnly[1].replace(/\.0+$/, '')
    const byCode = phases.find((p) => String(p.code || '') === code)
    if (byCode) return byCode.id

    const base = Number(code)
    const same = phases.filter((p) => Number(p.base) === base)
    if (same.length) return same[same.length - 1].id
    if (phases[base - 1]) return phases[base - 1].id
  }

  // 2) الاسم الموحد: «المرحلة الخامسة - المسار الأول» أو «المرحلة الرابعة»
  for (const p of phases) {
    const lab = normalize(p.label || '')
    if (lab && (lab === s || s.includes(lab) || lab.includes(s))) return p.id
  }

  // 3) العنوان التفصيلي للمرحلة
  for (const p of phases) {
    const t = normalize(p.title)
    if (t && (t === s || t.includes(s) || s.includes(t))) return p.id
  }

  // 4) اسم المرحلة الأساسي فقط («المرحلة السادسة») ← أحدث مسار فيها
  for (const p of phases) {
    const baseName = normalize(ordinal(Math.max(0, (Number(p.base) || 1) - 1)))
    if (baseName && baseName === s) {
      const same = phases.filter((x) => Number(x.base) === Number(p.base))
      return same[same.length - 1].id
    }
  }

  return ''
}

function mapRows(rawRows, phases, thirdKey) {
  const mapped = []
  let skipped = 0
  let usedThird = 0

  for (const row of rawRows) {
    const kName = findKey(row, ALIASES.name)
    const kAmount = findKey(row, ALIASES.amount)
    const kCurrency = findKey(row, ALIASES.currency)
    const kPhase = findKey(row, ALIASES.phase)
    const kDate = findKey(row, ALIASES.date)
    const kMode = findKey(row, ALIASES.mode)
    const kVia = findKey(row, ALIASES.via)
    const kPhrase = findKey(row, ALIASES.phrase)
    const kItem = findKey(row, ALIASES.item)
    const kQty = findKey(row, ALIASES.qty)
    const kUnit = findKey(row, ALIASES.unit)

    const rawName = kName ? String(row[kName] ?? '').trim() : ''
    const rawVia = kVia ? String(row[kVia] ?? '').trim() : ''
    let amount = kAmount ? parseNumber(row[kAmount]) : null
    let item = kItem ? asText(row[kItem]) : ''
    const itemQty = kQty ? parseNumber(row[kQty]) : null
    const unit = kUnit ? asText(row[kUnit]) : ''

    // ── العمود الثالث (C) كحقل «عيني» ───────────────────────────────────
    // إن لم يوجد رأس عمود معروف للتبرع العيني، تُقرأ نصوص العمود C كما هي
    // (بشرط ألا يكون العمود C هو نفسه عمود الاسم/المبلغ/التاريخ/المرحلة).
    if (!item && thirdKey) {
      const isKnownOther =
        thirdKey === kName || thirdKey === kAmount || thirdKey === kDate || thirdKey === kPhase
      const cTxt = asText(row[thirdKey])
      if (!isKnownOther && cTxt && hasLetters(cTxt) && !/^\d{4}-\d{2}-\d{2}$/.test(cTxt)) {
        item = cTxt
        usedThird += 1
      }
    }

    // إذا كان عمود «عيني» غير موجود وكُتب نص عيني داخل عمود المبلغ نفسه
    // (مثل «حملة شاص نيس» أو «7 أكياس سمنت») يُنقل النص إلى العينيات كما هو
    if (!item && kAmount) {
      const txt = asText(row[kAmount])
      if (txt && !/^-?[\d.,\s]+$/.test(txt)) item = txt
    }

    if (!rawName && !rawVia && !amount && !item) {
      skipped += 1
      continue
    }

    // التبرع العيني وحده لا مبلغ مالي له
    if (item && !(amount > 0)) amount = 0

    let mode = parseMode(kMode ? row[kMode] : '')
    if (!(kMode ? row[kMode] : '') && rawVia && !rawName) mode = 'via'
    if (mode === 'name' && !rawName && rawVia) mode = 'via'

    const donorName =
      mode === 'male'
        ? 'فاعل خير'
        : mode === 'female'
          ? 'فاعلة خير'
          : mode === 'via'
            ? rawVia
              ? `عن طريق الأخ ${rawVia}`
              : 'عن طريق الأخ'
            : rawName || 'غير محدد'

    const phrase = kPhrase ? String(row[kPhrase] ?? '').trim() : ''

    mapped.push({
      display_mode: mode,
      donor_name: donorName,
      via_name: mode === 'via' ? rawVia : '',
      is_anonymous: mode === 'male' || mode === 'female',
      phrase,
      amount: amount && amount > 0 ? amount : 0,
      currency: kCurrency ? parseCurrency(row[kCurrency]) : 'YER',
      phase_id: matchPhase(phases, kPhase ? row[kPhase] : '') || phases[0]?.id || '',
      date: parseDate(kDate ? row[kDate] : ''),
      in_kind:
        item || itemQty || unit
          ? [{ item: item || 'تبرع عيني', qty: itemQty ?? '', unit }]
          : [],
    })
  }
  return { mapped, skipped, usedThird }
}

export default function AdminDonationImport({ phases = [], onImported }) {
  const [parsed, setParsed] = useState(null)
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  // المرحلة المختارة يدوياً — تُطبَّق على كل الصفوف المستوردة
  const [phaseOverride, setPhaseOverride] = useState('')

  const reset = () => {
    setParsed(null)
    setFileName('')
    setMsg(null)
    setPhaseOverride('')
  }

  const onPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setMsg(null)
    setBusy(true)
    try {
      const res = await readSpreadsheet(file)
      const rows = Array.isArray(res.rows) ? res.rows : []
      if (!rows.length) {
        setMsg({ kind: 'error', text: 'الملف فارغ أو لا يحتوي على صفوف بيانات.' })
        setParsed(null)
        return
      }
      // العمود الثالث (C) — يُقرأ كحقل عيني إن لم يوجد رأس عمود معروف
      const cols = Array.isArray(res.columns) ? res.columns : Object.keys(rows[0] || {})
      const thirdKey = cols[2] || ''
      const { mapped, skipped, usedThird } = mapRows(rows, phases, thirdKey)
      if (!mapped.length) {
        setMsg({
          kind: 'error',
          text: 'لم أتمكن من قراءة أي صف. تأكد من وجود عمود للاسم أو المبلغ على الأقل.',
        })
        setParsed(null)
        return
      }
      setFileName(file.name)
      setParsed({ mapped, skipped, columns: cols, thirdKey, usedThird })
      setMsg({
        kind: 'ok',
        text: `تمت قراءة ${num(mapped.length)} صفاً من الملف — راجع المعاينة ثم اضغط استيراد.`,
      })
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّلت قراءة الملف.' })
      setParsed(null)
    } finally {
      setBusy(false)
    }
  }

  const runImport = async () => {
    if (!parsed?.mapped?.length) return
    setBusy(true)
    setMsg(null)
    try {
      const rows = parsed.mapped.map((r) =>
        phaseOverride ? { ...r, phase_id: phaseOverride } : r,
      )
      for (let i = 0; i < rows.length; i += 500) {
        await projectData.insertMany('donations', rows.slice(i, i + 500))
      }
      const phaseRow = phases.find((p) => p.id === phaseOverride)
      setMsg({
        kind: 'ok',
        text: `تم استيراد ${num(rows.length)} تبرعاً${
          phaseRow ? ` إلى ${phaseRow.label} (${phaseRow.code})` : ''
        } وتحديث السجل دفعة واحدة.`,
      })
      setParsed(null)
      setFileName('')
      onImported?.()
    } catch (err) {
      setMsg({ kind: 'error', text: err?.message || 'تعفّل الاستيراد.' })
    } finally {
      setBusy(false)
    }
  }

  const overridePhase = phases.find((p) => p.id === phaseOverride) || null

  return (
    <AdminCard
      title="استيراد التبرعات من ملف إكسل (CSV / XLSX)"
      desc="ارفع ملف الإكسل مباشرة ليُقرأ الاسم والمبلغ والعملة والمرحلة والتاريخ والتبرع العيني وتُضاف كل الصفوف دفعة واحدة بدل الإدخال اليدوي."
    >
      <Notice kind={msg?.kind}>{msg?.text}</Notice>

      <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-5 text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-white border border-slate-200 text-emerald-600 flex items-center justify-center">
          <FileSpreadsheet size={22} />
        </div>
        <p className="text-[12px] font-bold text-slate-700 mt-3">
          اختر ملف CSV أو Excel (.xlsx) — بحد أقصى 10 ميجابايت
        </p>
        <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
          الأعمدة المفهومة: الاسم، المبلغ، العملة، المرحلة، التاريخ، صيغة الاسم، عن طريق، عبارة،
          عيني، الكمية، الوحدة. نصوص التبرع العيني — سواء من عمود «عيني» أو من العمود الثالث (C) —
          تُنسخ كما هي تمامًا داخل حقل العينيات.
        </p>
        <label className="btn-primary inline-flex items-center gap-2 mt-4 cursor-pointer text-sm">
          <Upload size={16} />
          {busy && !parsed ? 'جارٍ القراءة...' : 'اختيار ملف الإكسل'}
          <input
            type="file"
            accept=".csv,.xlsx,.xls,text/csv"
            className="hidden"
            onChange={onPick}
            disabled={busy}
          />
        </label>
        {fileName && (
          <div className="mt-3 inline-flex items-center gap-2 text-[11px] font-bold text-slate-500">
            <FileSpreadsheet size={13} /> {fileName}
            <button onClick={reset} className="text-slate-400 hover:text-red-500">
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      {parsed && (
        <div className="mt-4">
          {/* اختيار المرحلة يدوياً قبل الاستيراد */}
          <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3 mb-3">
            <Field
              label="المرحلة والمسار — تُطبَّق على جميع الصفوف المستوردة"
              hint="اختر المرحلة يدوياً لتُوحَّد على كل الصفوف بدل التخمين التلقائي من الملف."
            >
              <select
                className="field bg-white"
                value={phaseOverride}
                onChange={(e) => setPhaseOverride(e.target.value)}
              >
                <option value="">— بدون توحيد (استخدم مرحلة كل صف من الملف) —</option>
                {sortPhasesDesc(phases).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.code}) — {p.title}
                  </option>
                ))}
              </select>
            </Field>
            {overridePhase && (
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-sky-700 mt-1">
                <Layers size={12} /> سيتم توحيد {num(parsed.mapped.length)} صفاً على{' '}
                {overridePhase.label} ({overridePhase.code})
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="text-[11px] font-bold text-slate-600">
              معاينة أول {num(Math.min(6, parsed.mapped.length))} من {num(parsed.mapped.length)} صفاً
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {parsed.usedThird > 0 && (
                <div className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                  <CheckCircle2 size={12} /> قُرئ العمود الثالث (C) كتبرع عيني في{' '}
                  {num(parsed.usedThird)} صفاً
                </div>
              )}
              {parsed.skipped > 0 && (
                <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600">
                  <AlertTriangle size={12} /> تم تجاهل {num(parsed.skipped)} صفاً فارغاً
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-right text-[11px]">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-bold">المتبرع</th>
                  <th className="px-3 py-2 font-bold">المبلغ</th>
                  <th className="px-3 py-2 font-bold">عيني</th>
                  <th className="px-3 py-2 font-bold">المرحلة</th>
                  <th className="px-3 py-2 font-bold">التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {parsed.mapped.slice(0, 6).map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-bold text-slate-800 max-w-[160px] truncate">
                      {displayNameFull(r)}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-sky-700 font-bold">
                      {r.amount > 0 ? money(r.amount, r.currency) : '—'}
                    </td>
                    <td className="px-3 py-2 text-amber-700 max-w-[130px] truncate">
                      {inKindText(r) || '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-500 max-w-[140px] truncate">
                      {(() => {
                        if (overridePhase)
                          return `${overridePhase.label} (${overridePhase.code})`
                        const p = phases.find((x) => x.id === r.phase_id)
                        return p ? `${p.label} (${p.code})` : '—'
                      })()}
                    </td>
                    <td className="px-3 py-2 text-slate-500 tabular-nums">{r.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-2 mt-3">
            <button
              onClick={runImport}
              disabled={busy}
              className="btn-primary text-sm inline-flex items-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 size={16} />
              {busy ? 'جارٍ الاستيراد...' : `استيراد ${num(parsed.mapped.length)} تبرعاً`}
            </button>
            <button
              onClick={reset}
              className="rounded-xl px-4 py-2.5 text-[12px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
    </AdminCard>
  )
}
