export const STATUS = {
  planning: {
    label: 'قيد التخطيط',
    tone: 'text-slate-600',
    bg: 'bg-slate-100',
    ring: 'ring-slate-200',
  },
  active: {
    label: 'قيد التنفيذ / التبرع',
    tone: 'text-sky-700',
    bg: 'bg-sky-50',
    ring: 'ring-sky-200',
  },
  completed: {
    label: 'مكتملة',
    tone: 'text-emerald-700',
    bg: 'bg-emerald-50',
    ring: 'ring-emerald-200',
  },
}

export const statusOf = (s) => STATUS[s] || STATUS.planning

const nf = new Intl.NumberFormat('en-US')

export const num = (n) => nf.format(Math.round(Number(n) || 0))

export const CUR = { YER: 'ر.ي', SAR: 'ر.س' }
export const CUR_NAME = { YER: 'ريال يمني', SAR: 'ريال سعودي' }

export const money = (amount, currency = 'YER') => `${num(amount)} ${CUR[currency] || CUR.YER}`

export const normalizeDonorPhone = (phone) => {
  const digits = String(phone || '')
    .replace(/[٠-٩۰-۹]/g, (digit) => {
      const code = digit.charCodeAt(0)
      return String(code - (code >= 0x06f0 ? 0x06f0 : 0x0660))
    })
    .replace(/\D/g, '')
    .replace(/^00/, '')

  if (!digits) return ''
  if (digits.startsWith('967') || digits.startsWith('966')) return digits
  if (digits.startsWith('05')) return `966${digits.slice(1)}`
  if (digits.startsWith('07')) return `967${digits.slice(1)}`
  if (digits.startsWith('7')) return `967${digits}`
  return digits
}

export const shortMoney = (amount, currency = 'YER') => {
  const n = Number(amount) || 0
  const sign = CUR[currency] || CUR.YER
  if (n >= 1000000) return `${(n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1)} مليون ${sign}`
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)} ألف ${sign}`
  return `${num(n)} ${sign}`
}

const df = new Intl.DateTimeFormat('ar-u-nu-latn', { day: '2-digit', month: 'long', year: 'numeric' })
export const fmtDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return df.format(d)
}

export const todayISO = () => new Date().toISOString().slice(0, 10)

export const clampPct = (raised, target) => {
  if (!target || target <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((raised / target) * 100)))
}

export const phaseWorkProgress = (phase) => {
  const progress = Number(phase?.work_progress)
  return Number.isFinite(progress) ? Math.max(0, Math.min(100, progress)) : 0
}

// أحسب ما تم جمعه لكل مرحلة بالريال اليمني المعادل
export const phaseRaised = (byPhase, phaseId, rate) => {
  const p = byPhase[phaseId] || { YER: 0, SAR: 0 }
  return { yer: p.YER || 0, sar: p.SAR || 0, eq: (p.YER || 0) + (p.SAR || 0) * rate }
}

export const phaseTargetEq = (phase, rate) =>
  (Number(phase.target_yer) || 0) + (Number(phase.target_sar) || 0) * rate

export const PHASE_ORDER = { planning: 0, active: 1, completed: 2 }

// ── نظام تسمية وترتيب المراحل والمسارات ────────────────────────────────
// ترتيب المرحلة يُخزَّن في order كرقم عشري:
//   5.1 = المرحلة الخامسة - المسار الأول   ·   5.2 = المرحلة الخامسة - المسار الثاني
//   4    = المرحلة الرابعة (مرحلة بمسار واحد)
export const TRACK_NAMES = [
  'المسار الأول',
  'المسار الثاني',
  'المسار الثالث',
  'المسار الرابع',
  'المسار الخامس',
]

export const phaseOrderNum = (p) => {
  const raw = Number(p?.order ?? p?.sort_order)
  if (!Number.isFinite(raw) || raw <= 0) return 0
  return Math.round(raw * 10) / 10
}

export const phaseBaseNum = (p) => {
  const n = phaseOrderNum(p)
  return n ? Math.floor(n + 1e-9) : 0
}

// الجزء العشري (المسار): 5.1 ← 1
export const phaseTrackNum = (p) => {
  const n = phaseOrderNum(p)
  if (!n) return 0
  return Math.round((n - Math.floor(n + 1e-9)) * 10 + 1e-9)
}

const trackFromTitle = (p) => {
  const t = String(p?.title || '')
  if (/الثاني|الثانيه|٢/.test(t)) return 2
  if (/الاول|الأول|الاولى|الأولى|١/.test(t)) return 1
  return 0
}

// يُلحق بكل مرحلة: label (الاسم الموحد) و code (رقم الترتيب 6.1) و base و track
export function annotatePhases(list) {
  const src = Array.isArray(list) ? list : []
  const groups = new Map()
  for (const p of src) {
    const base = phaseBaseNum(p)
    if (!groups.has(base)) groups.set(base, [])
    groups.get(base).push(p)
  }

  const info = new Map()
  for (const [base, rows] of groups) {
    const multi = rows.length > 1
    // المسارات المُصرَّحة عبر رقم عشري (5.1 / 5.2) لها الأولوية دائماً
    const tracks = new Map()
    const used = new Set()
    for (const p of rows) {
      const f = phaseTrackNum(p)
      if (f > 0) {
        tracks.set(p.id, f)
        used.add(f)
      }
    }
    // بقية المراحل في المجموعة نفسها تُرقَّم مساراتها بالتسلسل (عنوان ثم تاريخ الإنشاء)
    if (multi) {
      const loose = rows
        .filter((p) => !tracks.has(p.id))
        .sort((a, b) => {
          const ta = trackFromTitle(a)
          const tb = trackFromTitle(b)
          if (ta !== tb) return ta - tb
          return String(a.created_at || '').localeCompare(String(b.created_at || ''))
        })
      let next = 1
      for (const p of loose) {
        while (used.has(next)) next++
        tracks.set(p.id, next)
        used.add(next)
        next++
      }
    }

    for (const p of rows) {
      const track = tracks.get(p.id) || 0
      const ordinalName = ordinal(Math.max(0, (base || 1) - 1))
      const label =
        track > 0 ? `${ordinalName} - ${TRACK_NAMES[track - 1] || `المسار ${num(track)}`}` : ordinalName
      const code = track > 0 ? `${base}.${track}` : String(base || '')
      info.set(p.id, { base, track, label, code })
    }
  }

  return src.map((p) => ({ ...p, ...(info.get(p.id) || {}) }))
}

const phaseSortValue = (p) => (Number(p?.base) || 0) * 100 + (Number(p?.track) || 0)

// تنازلياً: الأحدث والأعلى أولاً (6.2 · 6.1 · 5 · 4 ...)
export const sortPhasesDesc = (list) =>
  annotatePhases(list).sort((a, b) => phaseSortValue(b) - phaseSortValue(a))

// تصاعدياً: من الأقدم إلى الأحدث (1 · 2 · 3 ...)
export const sortPhasesAsc = (list) =>
  annotatePhases(list).sort((a, b) => phaseSortValue(a) - phaseSortValue(b))

// اسم موحّد لأي مرحلة حتى لو لم تكن مُعلَّمة مسبقاً
export const phaseLabel = (p) => p?.label || ordinal(Math.max(0, phaseBaseNum(p) - 1))
export const phaseCode = (p) => p?.code || String(phaseBaseNum(p) || '')

// ── صيغ ظهور اسم المتبرع في السجل الشفاف ──────────────────────────────
export const IDENTITY = {
  name: 'الاسم الصريح',
  male: 'فاعل خير',
  female: 'فاعلة خير',
  via: 'عن طريق الأخ',
}

// الصيغة المخزّنة في السجل (مع دعم السجلات القديمة التي تعتمد على is_anonymous)
export const identityMode = (d) => {
  const m = d?.display_mode
  if (m && IDENTITY[m]) return m
  return d?.is_anonymous ? 'male' : 'name'
}

export const displayName = (d) => {
  const mode = identityMode(d)
  if (mode === 'male') return 'فاعل خير'
  if (mode === 'female') return 'فاعلة خير'
  if (mode === 'via') return d?.via_name ? `عن طريق الأخ ${d.via_name}` : 'عن طريق الأخ'
  return d?.donor_name || 'غير محدد'
}

// ── التبرعات العينية (زفة نيس، كيس أسمنت، شاص حجار ...) ────────────────
// تُخزَّن كقائمة عناصر: [{ item, qty, unit }] مع دعم السجلات المسطّحة القديمة
export const inKindList = (d) => {
  const raw = d?.in_kind
  if (Array.isArray(raw)) {
    return raw
      .map((x) => ({
        item: String(x?.item ?? x?.name ?? '').trim(),
        qty: x?.qty === 0 || x?.qty ? String(x.qty).trim() : '',
        unit: String(x?.unit ?? '').trim(),
      }))
      .filter((x) => x.item || x.qty || x.unit)
  }
  if (typeof raw === 'string' && raw.trim()) return [{ item: raw.trim(), qty: '', unit: '' }]
  if (d?.in_kind_item || d?.in_kind_qty || d?.in_kind_unit) {
    return [
      {
        item: String(d.in_kind_item || '').trim(),
        qty: d.in_kind_qty ? String(d.in_kind_qty).trim() : '',
        unit: String(d.in_kind_unit || '').trim(),
      },
    ]
  }
  return []
}

export const inKindText = (d) =>
  inKindList(d)
    .map((x) => {
      const qty = x.qty ? `${x.qty}${x.unit ? ` ${x.unit}` : ''}` : ''
      if (x.item && qty) return `${x.item} (${qty})`
      return x.item || qty
    })
    .filter(Boolean)
    .join(' · ')

export const hasInKind = (d) => inKindList(d).length > 0

// عبارة مرنة تُدمج مع الاسم الصريح (مثال: «عن طريق الأخ محمد» أو «نيابةً عن والده»)
export const namePhrase = (d) => String(d?.phrase || '').trim()

export const displayNameFull = (d) => {
  const base = displayName(d)
  const p = namePhrase(d)
  return p ? `${base} — ${p}` : base
}

export const nameInitial = (d) => {
  const mode = identityMode(d)
  if (mode === 'male' || mode === 'female') return 'خ'
  const src = mode === 'via' ? d?.via_name : d?.donor_name
  return (String(src || 'م').trim() || 'م').slice(0, 1)
}

// الصيغة كما تُرسل في إشعار الواتساب
export const identityPhrase = (mode, name, viaName) => {
  if (mode === 'male') return 'فاعل خير'
  if (mode === 'female') return 'فاعلة خير'
  if (mode === 'via')
    return String(viaName || '').trim() ? `عن طريق الأخ ${String(viaName).trim()}` : 'عن طريق الأخ'
  return String(name || '').trim() ? `الاسم الصريح: ${String(name).trim()}` : 'الاسم الصريح'
}

// أسماء المراحل بالترتيب التصاعدي
export const ORDINALS = [
  'المرحلة الأولى',
  'المرحلة الثانية',
  'المرحلة الثالثة',
  'المرحلة الرابعة',
  'المرحلة الخامسة',
  'المرحلة السادسة',
  'المرحلة السابعة',
  'المرحلة الثامنة',
  'المرحلة التاسعة',
  'المرحلة العاشرة',
  'المرحلة الحادية عشرة',
  'المرحلة الثانية عشرة',
]
export const ordinal = (i) => ORDINALS[i] || `المرحلة ${num(i + 1)}`
