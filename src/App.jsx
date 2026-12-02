import { useEffect, useRef, useState } from 'react'
import { HashRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom'
import {
  Home,
  Layers,
  Users,
  Newspaper,
  ShieldCheck,
  HandCoins,
  Images,
  Eye,
} from 'lucide-react'
import HomePage from './pages/Home'
import PhasesPage from './pages/Phases'
import DonorsPage from './pages/Donors'
import NewsPage from './pages/News'
import MediaPage from './pages/Media'
import AdminPage from './pages/Admin'
import DonateModal from './components/DonateModal'
import { projectSupabase } from './lib/project-data'

document.documentElement.dir = 'rtl'
document.documentElement.lang = 'ar'

const NAV = [
  { to: '/', label: 'الرئيسية', icon: Home, end: true },
  { to: '/phases', label: 'المراحل', icon: Layers },
  { to: '/donors', label: 'المتبرعون', icon: Users },
  { to: '/news', label: 'الأخبار', icon: Newspaper },
  { to: '/media', label: 'المكتبة', icon: Images },
  { to: '/admin', label: 'الإدارة', icon: ShieldCheck },
]

function ScrollReset({ scrollRef }) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [pathname, scrollRef])
  return null
}

function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <img
        src="/logo.png"
        alt=""
        className="w-10 h-10 rounded-2xl bg-white object-contain shadow-lg shadow-sky-200 shrink-0"
        width={40}
        height={40}
      />
      <div className="leading-tight">
        <div className="font-display font-extrabold text-[16px] text-slate-900 tracking-tight">
          سبيل الخير — كحلان
        </div>
        {!compact && (
          <div className="text-[10px] text-sky-600 font-bold tracking-wide">
            مبادرة رصف وتطوير الطرق
          </div>
        )}
      </div>
    </div>
  )
}

let totalVisitsRequest = null

function TotalVisits() {
  const [totalVisits, setTotalVisits] = useState(null)

  useEffect(() => {
    let active = true

    async function loadTotalVisits() {
      if (!projectSupabase) return null

      const sessionKey = 'sabil-alkhair:total-visits-recorded'
      let shouldIncrement = false
      try {
        shouldIncrement = sessionStorage.getItem(sessionKey) !== '1'
        if (shouldIncrement) sessionStorage.setItem(sessionKey, '1')
      } catch {
        return null
      }

      if (shouldIncrement) {
        try {
          const { data, error } = await projectSupabase.rpc('increment_total_visits')
          if (error) {
            try {
              sessionStorage.removeItem(sessionKey)
            } catch {}
            return null
          }

          const count = Number(data)
          return data !== null && data !== undefined && Number.isFinite(count) ? count : null
        } catch {
          try {
            sessionStorage.removeItem(sessionKey)
          } catch {}
          return null
        }
      }

      try {
        const { data, error } = await projectSupabase
          .from('site_counter')
          .select('total_visits')
          .eq('id', 1)
          .maybeSingle()
        if (error || !data) return null

        const count = Number(data.total_visits)
        return Number.isFinite(count) ? count : null
      } catch {
        return null
      }
    }

    if (!totalVisitsRequest) {
      totalVisitsRequest = loadTotalVisits()
    }

    totalVisitsRequest
      .then((count) => {
        if (active && count !== null) setTotalVisits(count)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  if (totalVisits === null) return null

  return (
    <footer className="max-w-[1400px] mx-auto w-full px-4 md:px-8 py-5">
      <div
        className="flex items-center justify-center gap-2 rounded-2xl border border-sky-100 bg-white/80 px-4 py-3 text-xs font-bold text-slate-500 shadow-sm"
        aria-live="polite"
      >
        <Eye size={16} className="text-sky-600" />
        <span>
          عدد الزيارات:{' '}
          <span className="tabular-nums text-sky-700">{totalVisits.toLocaleString('ar')}</span>
        </span>
      </div>
    </footer>
  )
}

function Shell() {
  const scrollRef = useRef(null)
  const [donateOpen, setDonateOpen] = useState(false)

  return (
    <div className="h-full flex bg-[#f6f9fc]">
      {/* الشريط الجانبي — لسطح المكتب */}
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col border-e border-slate-200 bg-white">
        <div className="px-5 py-6">
          <Brand />
        </div>
        <nav className="flex-1 px-3 space-y-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition-colors ${
                  isActive
                    ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4">
          <button onClick={() => setDonateOpen(true)} className="w-full btn-primary text-sm">
            <HandCoins size={18} />
            تبرع الآن
          </button>
          <p className="text-[10px] text-slate-400 text-center mt-3 leading-relaxed">
            كل مساهمة تُوثَّق في سجل المتبرعين
          </p>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="shrink-0 border-b border-slate-200 bg-white/90 backdrop-blur"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          <div className="w-full px-4 md:px-8 py-3 flex items-center justify-between gap-3 max-w-[1400px] mx-auto">
            <div className="md:hidden">
              <Brand compact />
            </div>
            <div className="hidden md:block">
              <h1 className="font-display text-sm font-bold text-slate-500">
                منصة سبيل الخير — متابعة التبرعات ومراحل الرصف
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                بيانات محدّثة لحظياً
              </div>
              <button
                onClick={() => setDonateOpen(true)}
                className="btn-primary text-[13px] px-4 py-2.5 md:hidden"
              >
                <HandCoins size={16} />
                تبرع
              </button>
            </div>
          </div>
        </header>

        <main ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto">
          <ScrollReset scrollRef={scrollRef} />
          <Routes>
            <Route path="/" element={<HomePage onDonate={() => setDonateOpen(true)} />} />
            <Route path="/phases" element={<PhasesPage onDonate={() => setDonateOpen(true)} />} />
            <Route path="/donors" element={<DonorsPage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/media" element={<MediaPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<HomePage onDonate={() => setDonateOpen(true)} />} />
          </Routes>
          <TotalVisits />
        </main>

        {/* شريط التنقل السفلي — للجوال */}
        <nav
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="flex items-stretch">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex-1 flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold transition-colors ${
                    isActive ? 'text-sky-600' : 'text-slate-400'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={19} strokeWidth={isActive ? 2.4 : 1.9} />
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>

      <DonateModal open={donateOpen} onClose={() => setDonateOpen(false)} />
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
