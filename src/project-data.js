import { createClient } from '@supabase/supabase-js'

const TABLES = new Set(['donations', 'phases', 'news', 'media', 'settings', 'ticker'])
const PAGE_SIZE = 1000
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const projectSupabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

let subscriptionId = 0

function requireClient(table) {
  if (!TABLES.has(table)) throw new Error(`Unsupported project table: ${table}`)
  if (!projectSupabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  }
  return projectSupabase
}

function orderParts(order) {
  if (!order) return null
  const descending = String(order).startsWith('-')
  const column = descending ? String(order).slice(1) : String(order)
  return column ? { column, ascending: !descending } : null
}

function normalizeRows(rows) {
  return (rows || []).map((row) => {
    if (!row.data || typeof row.data !== 'object' || Array.isArray(row.data)) return row
    const { data, ...metadata } = row
    return { ...data, ...metadata }
  })
}

export async function selectProjectTable(table, _filters = {}, options = {}) {
  const client = requireClient(table)
  const ordering = orderParts(options.order)
  const limit = Number.isFinite(options.limit) ? options.limit : 100
  let query = client.from(table).select('*')
  if (ordering) query = query.order(ordering.column, { ascending: ordering.ascending })
  let result = await query.limit(limit)

  if (result.error && ordering) {
    result = await client.from(table).select('*').limit(limit)
  }
  if (result.error) throw result.error
  const rows = normalizeRows(result.data)
  if (ordering) {
    rows.sort((left, right) => {
      const a = left[ordering.column]
      const b = right[ordering.column]
      if (a === b) return 0
      if (a == null) return 1
      if (b == null) return -1
      const comparison = a < b ? -1 : 1
      return ordering.ascending ? comparison : -comparison
    })
  }
  return rows
}

export async function selectAllProjectRows(table) {
  const client = requireClient(table)
  const rows = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await client
      .from(table)
      .select('*')
      .order('id', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1)
    if (error) throw error
    rows.push(...normalizeRows(data))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}

export function subscribeProjectTable(table, callback) {
  const client = requireClient(table)
  const channel = client
    .channel(`project-${table}-${++subscriptionId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, callback)
    .subscribe()

  return { unsubscribe: () => client.removeChannel(channel) }
}