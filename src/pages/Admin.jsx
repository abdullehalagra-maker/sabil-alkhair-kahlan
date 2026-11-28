import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Lock,
  LogIn,
  HandCoins,
  Layers,
  Images,
  Newspaper,
  Wallet,
  Radio,
} from 'lucide-react'
import { projectSupabase } from '../lib/project-data'
import AdminDonations from '../components/admin/AdminDonations'
import AdminPhases from '../components/admin/AdminPhases'
import AdminMedia from '../components/admin/AdminMedia'
import AdminNews from '../components/admin/AdminNews'
import AdminTicker from '../components/admin/AdminTicker'
import AdminSettings from '../components/admin/AdminSettings'

const TABS = [
  { key: 'donations', label: 'التبرعات', icon: HandCoins },
  { key: 'phases', label: 'المراحل', icon: Layers },
  { key: 'media', label: 'الوسائط', icon: Images },
  { key: 'news', label: 'الأخبار', icon: Newspaper },
  { key: 'ticker', label: 'الشريط الإخباري', icon: Radio },
  { key: 'settings', label: 'التحويل', icon: Wallet },
]

function Gate({ signedIn, email, password, busy, error, onEmailChange, onPasswordChange, onSignIn }) {
  return (
    <div className="max-w-lg mx-auto w-full px-4 py-10 pb-28">
      <div className="card p-7 text-center rise">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center">
          <Lock size={26} />
        </div>
        <h1 className="font-display text-xl font-extrabold text-slate-900 mt-4">
          لوحة التحكم محمية
        </h1>
        <p className="text-[12px] text-slate-600 mt-2 leading-relaxed">
          {signedIn
            ? 'الحساب المسجّل حالياً لا يملك صلاحية إدارة هذه المنصة. سجّل الدخول بحساب المشرف المسؤول.'
            : 'سجّل الدخول بحساب المشرف لتسجيل التبرعات، وإدارة المراحل والوسائط والأخبار.'}
        </p>
        {error && <p role="alert" className="text-[12px] text-red-700 mt-3">{error}</p>}
        <form onSubmit={onSignIn} className="mt-5 space-y-3 text-right">
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            placeholder="البريد الإلكتروني"
            aria-label="البريد الإلكتروني"
            className="field"
          />
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
            placeholder="كلمة المرور"
            aria-label="كلمة المرور"
            className="field"
          />
          <button type="submit" disabled={busy || !projectSupabase} className="btn-primary w-full">
            <LogIn size={17} />
            {busy ? 'جارٍ تسجيل الدخول...' : signedIn ? 'تسجيل الدخول بحساب آخر' : 'تسجيل دخول المشرف'}
          </button>
        </form>
        <p className="text-[10px] text-slate-400 mt-4 leading-relaxed">
          يتطلب حساب Supabase Auth بصلاحية المشرف.
        </p>
      </div>
    </div>
  )
}

export default function AdminPage() {
  const [user, setUser] = useState(null)
  const [tab, setTab] = useState('donations')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!projectSupabase) return undefined
    projectSupabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message)
      setUser(data?.session?.user || null)
    })
    const { data } = projectSupabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })
    return () => {
      data.subscription.unsubscribe()
    }
  }, [])

  const isOwner = user?.app_metadata?.role === 'admin'

  const signIn = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data, error: signInError } = await projectSupabase.auth.signInWithPassword({ email, password })
      if (signInError) throw signInError
      if (data.user?.app_metadata?.role !== 'admin') {
        await projectSupabase.auth.signOut()
        throw new Error('هذا الحساب لا يملك صلاحية المشرف في Supabase.')
      }
      setPassword('')
    } catch (signInError) {
      setError(signInError?.message || 'تعذّر تسجيل الدخول.')
    } finally {
      setBusy(false)
    }
  }

  if (!isOwner) return (
    <Gate
      signedIn={!!user}
      email={email}
      password={password}
      busy={busy}
      error={!projectSupabase ? 'إعدادات Supabase غير موجودة.' : error}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onSignIn={signIn}
    />
  )

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 md:px-8 py-6 md:py-10 pb-28 md:pb-12">
      <header className="rise">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
          <ShieldCheck size={13} /> جلسة مشرف موثّقة
        </div>
        <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 mt-3">
          لوحة التحكم
        </h1>
        <p className="text-[12px] md:text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
          إدارة كاملة للتبرعات والمراحل والوسائط والأخبار وحسابات التحويل — تنعكس التغييرات فوراً على
          الموقع العام.
        </p>
        <button
          type="button"
          onClick={() => projectSupabase.auth.signOut()}
          className="mt-3 text-[12px] font-bold text-slate-600 hover:text-slate-900"
        >
          تسجيل الخروج
        </button>
      </header>

      <div className="sticky top-0 z-20 -mx-4 md:mx-0 px-4 md:px-0 py-3 mt-4 bg-[#f6f9fc]/95 backdrop-blur">
        <div className="flex gap-2 overflow-x-auto">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12px] font-bold transition-colors ${
                tab === key
                  ? 'bg-sky-500 text-white shadow-sm shadow-sky-200'
                  : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2">
        {tab === 'donations' && <AdminDonations />}
        {tab === 'phases' && <AdminPhases />}
        {tab === 'media' && <AdminMedia />}
        {tab === 'news' && <AdminNews />}
        {tab === 'ticker' && <AdminTicker />}
        {tab === 'settings' && <AdminSettings />}
      </div>
    </div>
  )
}
