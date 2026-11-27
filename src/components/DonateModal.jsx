import { useEffect, useRef, useState } from 'react'
import {
  X,
  Copy,
  Check,
  Landmark,
  Wallet,
  CreditCard,
  MessageCircle,
  Info,
  ShieldCheck,
  UserRound,
  HeartHandshake,
  Users,
  Paperclip,
  ArrowDown,
} from 'lucide-react'
import { useSettings } from '../hooks/useData'
import { CUR_NAME, identityPhrase, num } from '../format'
import { share } from '../lib/share'

const iconFor = (name = '') => {
  if (/جيب|كاش|محفظة|jawwal|jaib|cash|floos/i.test(name)) return Wallet
  if (/راجحي|أهلي|saudi|بنك/i.test(name)) return Landmark
  return CreditCard
}

const OPTIONS = [
  { key: 'name', title: 'الاسم الصريح', desc: 'يظهر اسمك كما تكتبه', icon: UserRound },
  { key: 'male', title: 'فاعل خير', desc: 'بدون ذكر الاسم', icon: HeartHandshake },
  { key: 'female', title: 'فاعلة خير', desc: 'بدون ذكر الاسم', icon: HeartHandshake },
  { key: 'via', title: 'عن طريق الأخ', desc: 'باسم من سلّم المبلغ', icon: Users },
]

// نص إشعار التحويل المرسل للجنة
const buildMessage = ({ amount, currency, accountName, phrase }) => {
  const value = amount ? num(amount) : '—'
  const curLabel = CUR_NAME[currency] || CUR_NAME.YER
  const bank = accountName || '—'
  return (
    `السلام عليكم، تم تحويل مبلغ ${value} ${curLabel} إلى حساب (${bank}) ` +
    `لصالح مبادرة سبيل الخير - كحلان، ومرفق لكم صورة إشعار التحويل للتأكيد والتسجيل. ` +
    `صيغة الاسم: ${phrase}`
  )
}

export default function DonateModal({ open, onClose }) {
  const settings = useSettings()
  const [copied, setCopied] = useState('')
  const [selected, setSelected] = useState(0)
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState('name')
  const [donorName, setDonorName] = useState('')
  const [viaName, setViaName] = useState('')
  const [error, setError] = useState('')
  const [copiedMsg, setCopiedMsg] = useState(false)
  const amountRef = useRef(null)
  const confirmRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setError('')
    setCopiedMsg(false)
  }, [open])

  if (!open) return null

  const accounts = settings.accounts
  const account = accounts[selected] || accounts[0] || null
  const currency = account?.currency === 'SAR' ? 'SAR' : 'YER'

  const copy = async (value, key) => {
    try {
      await navigator.clipboard.writeText(String(value).replace(/\s+/g, ''))
      setCopied(key)
      setTimeout(() => setCopied(''), 1800)
    } catch {
      /* ignore */
    }
  }

  const phrase = identityPhrase(mode, donorName, viaName)
  const message = buildMessage({
    amount,
    currency,
    accountName: account?.name,
    phrase,
  })

  const goToConfirm = () => {
    confirmRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => amountRef.current?.focus(), 320)
  }

  const confirm = async () => {
    setError('')
    if (!String(amount).trim()) {
      setError('اكتب المبلغ الذي حوّلته ليُدرج في نص الإشعار.')
      amountRef.current?.focus()
      return
    }
    if (mode === 'name' && !donorName.trim()) {
      setError('اكتب اسمك ليظهر في السجل، أو اختر «فاعل خير» / «فاعلة خير».')
      return
    }
    if (mode === 'via' && !viaName.trim()) {
      setError('اكتب اسم الأخ الذي سلّم المبلغ نيابةً عنك.')
      return
    }
    if (settings.whatsapp) {
      share.whatsapp(settings.whatsapp, message)
    } else {
      try {
        await navigator.clipboard.writeText(message)
        setCopiedMsg(true)
        setTimeout(() => setCopiedMsg(false), 2600)
      } catch {
        /* ignore */
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-sm flex items-end md:items-center justify-center"
      style={{ height: 'var(--visual-height, 100dvh)' }}
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-3xl overflow-y-auto shadow-2xl"
        style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-l from-sky-50 to-emerald-50 border-b border-slate-200">
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              طرق التبرع والتحويل
            </h3>
            <p className="text-[11px] text-slate-600 mt-0.5">
              حوّل المبلغ إلى أحد الحسابات ثم أرسل إشعار التحويل للجنة
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 shrink-0 rounded-full bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600"
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* ١ — الحسابات */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-extrabold text-sky-700">
              <span className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-[11px]">
                ١
              </span>
              اختر الحساب وحوّل المبلغ
            </div>

            {accounts.length === 0 && (
              <div className="text-center text-sm text-slate-400 py-6">
                لم تُضف بيانات الحسابات بعد. يمكن للمشرف إضافتها من لوحة التحكم.
              </div>
            )}

            {accounts.map((acc, i) => {
              const Icon = iconFor(acc.name)
              const key = `${i}`
              const on = account === acc
              return (
                <div
                  key={key}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(i)}
                  onKeyDown={(e) => e.key === 'Enter' && setSelected(i)}
                  className={`card-flat p-4 flex items-center gap-3 bg-white transition-colors cursor-pointer ${
                    on ? 'border-sky-400 ring-2 ring-sky-100' : 'hover:border-sky-300'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                      on ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-600'
                    }`}
                  >
                    <Icon size={22} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-[15px] text-slate-900">{acc.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold">
                        {CUR_NAME[acc.currency] || 'ريال يمني'}
                      </span>
                      {on && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 font-bold">
                          محدد
                        </span>
                      )}
                    </div>
                    <div
                      className="text-xl md:text-2xl font-extrabold tracking-[0.14em] text-slate-900 mt-1.5 tabular-nums"
                      dir="ltr"
                    >
                      {acc.number}
                    </div>
                    {acc.holder && (
                      <div className="text-[11px] text-slate-500 mt-1">{acc.holder}</div>
                    )}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      copy(acc.number, key)
                    }}
                    className="shrink-0 min-w-[74px] h-11 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-700 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors px-2.5"
                    aria-label="نسخ رقم الحساب"
                  >
                    {copied === key ? (
                      <>
                        <Check size={15} /> تم النسخ
                      </>
                    ) : (
                      <>
                        <Copy size={14} /> نسخ
                      </>
                    )}
                  </button>
                </div>
              )
            })}

            {accounts.length > 0 && (
              <button
                type="button"
                onClick={goToConfirm}
                className="w-full h-12 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 text-emerald-800 font-extrabold text-[12.5px] flex items-center justify-center gap-2 transition-colors"
              >
                <Paperclip size={16} />
                إرفاق إشعار التحويل وتأكيد عبر الواتساب
                <ArrowDown size={15} />
              </button>
            )}
          </section>

          {settings.notes && (
            <div className="flex items-start gap-2 rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-[12px] leading-relaxed text-amber-900">
              <Info size={15} className="mt-0.5 shrink-0" />
              <span>{settings.notes}</span>
            </div>
          )}

          {/* ٢ — المبلغ */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-extrabold text-sky-700">
              <span className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-[11px]">
                ٢
              </span>
              المبلغ الذي حوّلته
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={amountRef}
                className="field flex-1 text-lg font-extrabold tabular-nums"
                inputMode="numeric"
                dir="ltr"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value.replace(/[^\d.]/g, ''))
                  setError('')
                }}
                placeholder="0"
                aria-label="المبلغ المحوّل"
              />
              <span className="shrink-0 px-3 h-[46px] rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-extrabold text-[12px] flex items-center">
                {CUR_NAME[currency]}
              </span>
            </div>
            <p className="text-[10.5px] text-slate-500">
              العملة تتبع الحساب المحدد: {account?.name || '—'}
            </p>
          </section>

          {/* ٣ — صيغة الاسم */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-extrabold text-emerald-700">
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[11px]">
                ٣
              </span>
              صيغة ظهور اسمك في السجل الشفاف
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {OPTIONS.map((o) => {
                const Icon = o.icon
                const on = mode === o.key
                return (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => {
                      setMode(o.key)
                      setError('')
                    }}
                    className={`choice ${on ? 'choice-on' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          on ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Icon size={15} />
                      </span>
                      <span className="text-[13px] font-extrabold text-slate-900">{o.title}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1.5 leading-relaxed">{o.desc}</div>
                  </button>
                )
              })}
            </div>

            {mode === 'name' && (
              <div className="rise">
                <label className="label">اسم المتبرع</label>
                <input
                  className="field"
                  value={donorName}
                  onChange={(e) => {
                    setDonorName(e.target.value)
                    setError('')
                  }}
                  placeholder="اكتب الاسم الكامل"
                />
              </div>
            )}

            {mode === 'via' && (
              <div className="rise">
                <label className="label">اسم الأخ الذي سلّم المبلغ</label>
                <input
                  className="field"
                  value={viaName}
                  onChange={(e) => {
                    setViaName(e.target.value)
                    setError('')
                  }}
                  placeholder="مثال: محمد علي"
                />
                <p className="text-[11px] text-slate-500 mt-1.5">
                  سيظهر في السجل: «عن طريق الأخ {viaName.trim() || '…'}»
                </p>
              </div>
            )}

            <div className="rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-500">سيظهر في السجل بهذه الصيغة</span>
              <span className="text-[12px] font-extrabold text-emerald-700">{phrase}</span>
            </div>
          </section>

          {/* ٤ — التأكيد والإشعار */}
          <section ref={confirmRef} className="space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-extrabold text-amber-700">
              <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-[11px]">
                ٤
              </span>
              إرفاق الإشعار وتأكيد التحويل
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl bg-sky-50 border border-sky-200 p-3.5 text-[12px] leading-relaxed text-sky-900">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-sky-600" />
              <span>
                بعد تحويل المبلغ، يرجى الضغط أدناه لإرسال إشعار التحويل وتحديد صيغة اسم المتبرع
                (باسمك، فاعل خير، فاعلة خير، أو عن طريق الأخ / ...) لإدراجه في السجل.
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[10px] font-extrabold text-slate-500 mb-1.5">
                نص الإشعار الجاهز
              </div>
              <p className="text-[11.5px] leading-relaxed text-slate-700">{message}</p>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-[11px] font-bold text-red-700">
                {error}
              </div>
            )}

            <button type="button" onClick={confirm} className="btn-whatsapp w-full text-[14px]">
              <MessageCircle size={20} />
              {settings.whatsapp
                ? 'تأكيد التبرع وإرفاق الإشعار عبر الواتساب'
                : 'نسخ نص إشعار التحويل'}
            </button>

            <p className="text-[10.5px] text-slate-600 text-center leading-relaxed px-1">
              بعد تحويل المبلغ من تطبيقك المالي، اضغط على زر الواتساب لإرسال الإشعار يدوياً مع
              الرسالة التلقائية لتسجيل تبرعك بكل شفافية.
            </p>

            {!settings.whatsapp && (
              <p className="text-[10.5px] text-amber-700 text-center leading-relaxed px-1">
                لم يُضف رقم واتساب الإدارة المالية بعد — سيُنسخ نص الإشعار لإرساله للجنة.
              </p>
            )}

            {copiedMsg && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-[11px] font-bold text-emerald-700 text-center">
                تم نسخ نص الإشعار — أرفقه مع صورة التحويل وأرسله للجنة.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
