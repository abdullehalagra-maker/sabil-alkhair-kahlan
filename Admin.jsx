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
import { auth } from '../lib/auth'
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

function Gate({ signedIn, onSignIn }) {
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
        <button onClick={onSignIn} className="btn-primary w-full mt-5">
          <LogIn size={17} />
          {signedIn ? 'تبديل الحساب' : 'تسجيل دخول المشرف'}
        </button>
        <p className="text-[10px] text-slate-400 mt-4 leading-relaxed">
          لا تُخزَّن كلمات المرور داخل التطبيق — يجري التحقق منها عبر نظام الحسابات الآمن.
        </p>
      </div>
    </div>
  )
}

export default function AdminPage() {
  const [user, setUser] = useState(() => auth.getCurrentUser())
  const [tab, setTab] = useState('donations')

  useEffect(() => {
    const un = auth.onAuthChange((u) => setUser(u))
    return () => {
      try {
        un && un()
      } catch {
        /* ignore */
      }
    }
  }, [])

  const isOwner = !!user && auth.isAppOwner()

  const signIn = async () => {
    try {
      await auth.signIn()
      setUser(auth.getCurrentUser())
    } catch {
      /* ignore */
    }
  }

  if (!isOwner) return <Gate signedIn={!!user} onSignIn={signIn} />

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
