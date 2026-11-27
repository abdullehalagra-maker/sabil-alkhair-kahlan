import { useState, useEffect, useCallback } from 'react'
import { db } from '../lib/db'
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
      const [yer, sar, count, groups, countGroups] = await Promise.all([
        db.sumShared('donations', 'amount', { currency: 'YER' }),
        db.sumShared('donations', 'amount', { currency: 'SAR' }),
        db.countShared('donations'),
        db.groupByShared('donations', ['phase_id', 'currency'], {
          agg: 'sum',
          field: 'amount',
          limit: 500,
        }),
        db.groupByShared('donations', ['phase_id'], { agg: 'count', limit: 500 }),
      ])
      const byPhase = {}
      for (const g of groups || []) {
        const key = Array.isArray(g.key) ? g.key : [g.key, null]
        const pid = key[0]
        const cur = key[1]
        if (!pid) continue
        if (!byPhase[pid]) byPhase[pid] = { YER: 0, SAR: 0 }
        if (cur === 'SAR') byPhase[pid].SAR = g.value || 0
        else byPhase[pid].YER = g.value || 0
      }
      const countByPhase = {}
      for (const g of countGroups || []) {
        const pid = Array.isArray(g.key) ? g.key[0] : g.key
        if (!pid) continue
        countByPhase[pid] = g.value || 0
      }
      setTotals({
        yer: yer || 0,
        sar: sar || 0,
        count: count || 0,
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
    const un = db.subscribeShared('donations', () => load())
    return () => {
      try {
        un && un()
      } catch {
        /* ignore */
      }
    }
  }, [load])

  return totals
}
