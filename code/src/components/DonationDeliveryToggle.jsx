import { useEffect, useRef, useState } from 'react'
import { projectData } from '../lib/project-data'

export default function DonationDeliveryToggle({ donation, onError }) {
  const sourceDelivered = Boolean(donation.is_delivered)
  const [delivered, setDelivered] = useState(sourceDelivered)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const sourceDeliveredRef = useRef(sourceDelivered)

  useEffect(() => {
    if (sourceDeliveredRef.current !== sourceDelivered) {
      sourceDeliveredRef.current = sourceDelivered
      if (!savingRef.current) setDelivered(sourceDelivered)
    }
  }, [sourceDelivered])

  const toggle = async () => {
    if (savingRef.current) return
    savingRef.current = true
    const nextDelivered = !delivered
    setDelivered(nextDelivered)
    setSaving(true)
    try {
      await projectData.update('donations', donation.id, {
        is_delivered: nextDelivered,
        delivered_at: nextDelivered ? new Date().toISOString() : null,
      })
    } catch (error) {
      setDelivered(!nextDelivered)
      onError(error)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={saving}
      aria-label={delivered ? 'إلغاء تأكيد استلام التبرع' : 'تأكيد استلام التبرع'}
      aria-pressed={delivered}
      title={delivered ? 'تم استلام التبرع' : 'لم يتم استلام التبرع'}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-60 ${
        delivered
          ? 'border-emerald-600 bg-emerald-600 text-white'
          : 'border-slate-400 bg-white text-transparent hover:border-emerald-600'
      }`}
    >
      <span className="text-[12px] font-extrabold leading-none">✓</span>
    </button>
  )
}
