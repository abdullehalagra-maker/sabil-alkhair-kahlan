import { useEffect, useState } from 'react'
import { projectSupabase } from '../lib/project-data'

export function useDonationContacts(donations, enabled) {
  const [contacts, setContacts] = useState({})
  const [error, setError] = useState('')
  const idsKey = JSON.stringify(
    donations
      .map((donation) => donation.id)
      .filter(Boolean)
      .sort(),
  )

  useEffect(() => {
    let active = true
    if (!enabled) {
      setContacts({})
      setError('')
      return () => {
        active = false
      }
    }

    const ids = JSON.parse(idsKey)
    if (!ids.length) {
      setContacts({})
      setError('')
      return () => {
        active = false
      }
    }
    if (!projectSupabase) {
      setError('إعدادات Supabase غير موجودة.')
      return () => {
        active = false
      }
    }

    setContacts({})
    setError('')
    projectSupabase
      .rpc('project_donation_contacts', { p_donation_ids: ids })
      .then(({ data, error: requestError }) => {
        if (requestError) throw requestError
        if (!active) return
        setContacts(
          Object.fromEntries((data || []).map((row) => [row.donation_id, row.donor_phone || ''])),
        )
      })
      .catch((requestError) => {
        if (active) setError(requestError?.message || 'تعذّر تحميل أرقام المتبرعين.')
      })

    return () => {
      active = false
    }
  }, [enabled, idsKey])

  return { contacts, error }
}
