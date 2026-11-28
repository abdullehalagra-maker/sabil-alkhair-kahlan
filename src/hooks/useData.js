import { useState, useEffect, useCallback } from 'react'
import { projectData } from '../lib/project-data'
import { useLiveShared } from '../lib/useLive'
import { sortPhasesAsc } from '../format'

// المراحل مرتّبة تصاعدياً بحسب رقم الترتيب (5.1 ثم 5.2 ثم 6 ...)
// وكل مرحلة تحمل معها: label (المرحلة الخامسة - المسار الأول) و code (5.1)
export function usePhases() {
  const { data, loading } = useLiveShared('phases')
  const phases = sortPhasesAsc(data || [])
  return { phases, loading }
}

export function useSettings() {
  const { data } = useLiveShared('settings')
  const row = (data || [])[0] || {}
  return {
    sar_rate: Number(row.sar_rate) || 145,
    accounts: Array.isArray(row.accounts) ? row.accounts : [],
    notes: row.notes || '',
    whatsapp: row.whatsapp || '',
    raw: row,
  }
}

// إجماليات محسوبة على الخادم (دقيقة مهما كبر عدد السجلات) وتُحدَّث لحظياً
export function useTotals() {
  const [totals, setTotals] = useState({
    yer: 0,
    sar: 0,
    count: 0,
    byPhase: {},
    countByPhase: {},
    ready: false,
  })

  const load = useCallback(async () => {
    try {
      const donations = await projectData.selectAll('donations')
      let yer = 0
      let sar = 0
      const byPhase = {}
      const countByPhase = {}
      for (const donation of donations) {
        const amount = Number(donation.amount) || 0
        const pid = donation.phase_id
        const cur = donation.currency
        if (cur === 'SAR') sar += amount
        else yer += amount
        if (!pid) continue
        if (!byPhase[pid]) byPhase[pid] = { YER: 0, SAR: 0 }
        if (cur === 'SAR') byPhase[pid].SAR += amount
        else byPhase[pid].YER += amount
        countByPhase[pid] = (countByPhase[pid] || 0) + 1
      }
      setTotals({
        yer,
        sar,
        count: donations.length,
        byPhase,
        countByPhase,
        ready: true,
      })
    } catch {
      /* نبقي آخر قيمة معروفة */
    }
  }, [])

  useEffect(() => {
    load()
    const sub = projectData.subscribe('donations', () => load())
    return () => {
      try {
        sub && sub.unsubscribe()
      } catch {
        /* ignore */
      }
    }
  }, [load])

  return totals
}
