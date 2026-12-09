import { createClient } from '@supabase/supabase-js'
import { randomUuid } from './_uuid.js'

const TABLES = new Set(['donations', 'media', 'news', 'phases', 'settings', 'stages', 'ticker'])
const PAGE_SIZE = 1000
const DONATION_SAFE_COLUMNS = [
  'id',
  'data',
  'display_mode',
  'donor_name',
  'via_name',
  'phrase',
  'is_anonymous',
  'amount',
  'currency',
  'phase_id',
  'date',
  'in_kind',
  'is_delivered',
  'delivered_at',
  'created_at',
  'updated_at',
].join(',')
const DONATION_MIRROR_FALLBACK_CODES = new Set([
  '42P01',
  '42501',
  '42703',
  'PGRST200',
  'PGRST204',
  'PGRST205',
])
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const projectSupabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

let subscriptionId = 0
let warnedDonationMirrorFallback = false
const localListeners = new Map()

export const isProjectTable = (table) => TABLES.has(table)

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

export function normalizeNewsCategory(value) {
  const category = String(value || '').trim().toLowerCase()
  if (category === 'project' || category === 'مشروع قادم') return 'project'
  if (category === 'report' || category === 'تقرير') return 'report'
  return 'news'
}

function normalizeNewsImageUrl(url) {
  return typeof url === 'string' && url.startsWith('https://api.whacka.app/storage/v1/object/public/')
    ? `${supabaseUrl}${url.slice('https://api.whacka.app'.length)}`
    : url
}

export function normalizeNewsItem(item = {}) {
  const merged = mergeProjectRow(item)
  const read = (key) => isNonEmpty(merged.data?.[key]) ? merged.data[key] : merged[key]
  const category = normalizeNewsCategory(read('category'))
  const peopleSource = read('people_photos')
  let peoplePhotos = Array.isArray(peopleSource)
    ? peopleSource.map((photo) => {
        const person = typeof photo === 'string' ? { image: photo } : photo || {}
        return {
          ...person,
          image: normalizeNewsImageUrl(person.image || person.url || person.image_url || ''),
          name: String(person.name || person.person_name || ''),
        }
      })
    : []
  let images = Array.isArray(read('images'))
    ? read('images').filter((url) => typeof url === 'string' && url.trim())
    : []
  images = images.map(normalizeNewsImageUrl)
  const legacyImage = [read('image_url'), read('image')]
    .find((url) => typeof url === 'string' && url.trim())
  const normalizedLegacyImage = normalizeNewsImageUrl(legacyImage)
  if (!images.length && normalizedLegacyImage && !peoplePhotos.some((photo) => photo.image === normalizedLegacyImage)) {
    images = [normalizedLegacyImage]
  }
  if (images.length > 5 && (category === 'report' || images.length > 10)) {
    peoplePhotos = [...peoplePhotos, ...images.map((image) => ({ image, name: '' }))]
    images = []
  }
  const imageUrl = images[0] || normalizedLegacyImage || peoplePhotos[0]?.image || ''
  const metadata = { ...merged }
  delete metadata.data
  return {
    ...metadata,
    id: metadata.id,
    title: read('title') || '',
    content: read('content') || '',
    date: read('date') || '',
    category,
    images,
    image_url: imageUrl,
    cover_image: images[0] || peoplePhotos.find((photo) => photo.image)?.image || '',
    people_photos: peoplePhotos,
  }
}

function isNonEmpty(value) {
  if (value === undefined || value === null) return false
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.keys(value).length > 0
  return true
}

function mergeProjectRow(row = {}) {
  const data = row.data && typeof row.data === 'object' && !Array.isArray(row.data)
    ? row.data
    : {}
  const columns = { ...row }
  delete columns.data
  const merged = { ...data }
  for (const [key, value] of Object.entries(columns)) {
    if (isNonEmpty(value) || !Object.prototype.hasOwnProperty.call(data, key)) {
      merged[key] = value
    }
  }
  return { ...merged, data }
}

export function normalizeProjectRow(row = {}) {
  const normalized = mergeProjectRow(row)
  if (normalized.created_at && !normalized.createdAt) normalized.createdAt = normalized.created_at
  if (normalized.updated_at && !normalized.updatedAt) normalized.updatedAt = normalized.updated_at
  for (const key of ['url', 'image_url']) {
    if (typeof normalized[key] === 'string' && normalized[key].startsWith('https://api.whacka.app/storage/v1/object/public/')) {
      normalized[key] = `${supabaseUrl}${normalized[key].slice('https://api.whacka.app'.length)}`
    }
  }
  return normalized
}

function normalizeRows(rows, table) {
  return (rows || []).map((row) => {
    const normalized = normalizeProjectRow(row)
    if (table === 'news') {
      return normalizeNewsItem(normalized)
    }
    return normalized
  })
}

function valueFor(row, key) {
  if (Object.prototype.hasOwnProperty.call(row, key)) return row[key]
  const snake = String(key).replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  if (Object.prototype.hasOwnProperty.call(row, snake)) return row[snake]
  const camel = String(key).replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
  return row[camel]
}

function matchesFilters(row, filters) {
  return Object.entries(filters || {}).every(([key, condition]) => {
    const value = valueFor(row, key)
    if (!condition || typeof condition !== 'object' || Array.isArray(condition)) return value === condition
    if ('eq' in condition && value !== condition.eq) return false
    if ('ne' in condition && value === condition.ne) return false
    if ('in' in condition && !condition.in.includes(value)) return false
    if ('gt' in condition && !(value > condition.gt)) return false
    if ('gte' in condition && !(value >= condition.gte)) return false
    if ('lt' in condition && !(value < condition.lt)) return false
    if ('lte' in condition && !(value <= condition.lte)) return false
    if ('between' in condition && !(value >= condition.between[0] && value <= condition.between[1])) return false
    if ('is' in condition && value !== condition.is) return false
    return true
  })
}

function sortRows(rows, order) {
  const ordering = orderParts(order)
  if (!ordering) return rows
  return rows.sort((left, right) => {
    const a = valueFor(left, ordering.column)
    const b = valueFor(right, ordering.column)
    if (a === b) return 0
    if (a == null) return 1
    if (b == null) return -1
    const comparison = a < b ? -1 : 1
    return ordering.ascending ? comparison : -comparison
  })
}

export async function selectProjectTable(table, filters = {}, options = {}) {
  const rows = await selectAllProjectRows(table)
  const matching = sortRows(rows.filter((row) => matchesFilters(row, filters)), options.order)
  return Number.isFinite(options.limit) ? matching.slice(0, options.limit) : matching
}

async function selectDonationFallbackPage(client, offset, mirrorError) {
  if (!warnedDonationMirrorFallback) {
    console.warn(
      '[project-data] donations_public is unavailable; reading safe columns from donations.',
      mirrorError?.message || '',
    )
    warnedDonationMirrorFallback = true
  }

  const fallback = await client
    .from('donations')
    .select(DONATION_SAFE_COLUMNS)
    .order('id', { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1)
  if (fallback.error) {
    const mirrorMessage = mirrorError?.message || 'donations_public returned no rows'
    throw new Error(
      `تعذّر جلب التبرعات من donations_public (${mirrorMessage}) أو من أعمدة donations الآمنة (${fallback.error.message}).`,
    )
  }

  return {
    data: (fallback.data || []).map((row) => {
      const data =
        row.data && typeof row.data === 'object' && !Array.isArray(row.data) ? { ...row.data } : {}
      delete data.donor_phone
      return { ...row, data }
    }),
    usedFallback: true,
  }
}

async function selectDonationPage(client, offset, useFallback) {
  if (useFallback) return selectDonationFallbackPage(client, offset, null)

  const mirrored = await client
    .from('donations_public')
    .select('*')
    .order('id', { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1)

  if (!mirrored.error && mirrored.data?.length) {
    return { data: mirrored.data, usedFallback: false }
  }
  const canFallback =
    mirrored.error &&
    (DONATION_MIRROR_FALLBACK_CODES.has(mirrored.error.code) ||
      /donations_public|donor_phone|permission denied|schema cache/i.test(mirrored.error.message || ''))
  const mirrorWasEmpty = !mirrored.error && offset === 0 && !mirrored.data?.length
  if (!canFallback && !mirrorWasEmpty) {
    if (mirrored.error) throw mirrored.error
    return { data: mirrored.data || [], usedFallback: false }
  }

  return selectDonationFallbackPage(client, offset, mirrored.error)
}

export async function selectAllProjectRows(table) {
  const client = requireClient(table)
  const sourceTable = table === 'donations' ? 'donations_public' : table
  const rows = []
  let useDonationFallback = false
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let data
    if (table === 'donations') {
      const result = await selectDonationPage(client, offset, useDonationFallback)
      data = result.data
      useDonationFallback = result.usedFallback
    } else {
      const result = await client
        .from(sourceTable)
        .select('*')
        .order('id', { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1)
      if (result.error) throw result.error
      data = result.data
    }
    rows.push(...normalizeRows(data, table))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}

function notifyLocal(table, payload = {}) {
  for (const listener of localListeners.get(table) || []) {
    try { listener(payload) } catch (error) { console.error('[project-data] listener failed:', error) }
  }
}

function hasId(value) {
  return value !== undefined && value !== null && !(typeof value === 'string' && !value.trim())
}

function ensureProjectRowId(row) {
  const record = { ...row }
  if (!hasId(record.id)) record.id = randomUuid()
  return record
}

export async function insertProjectRows(table, rows) {
  const client = requireClient(table)
  const list = (Array.isArray(rows) ? rows : [rows]).map(ensureProjectRowId)
  for (let offset = 0; offset < list.length; offset += 500) {
    const { error } = await client.rpc('project_save', {
      p_table: table,
      p_records: list.slice(offset, offset + 500),
      p_mode: 'insert',
    })
    if (error) throw error
  }
  notifyLocal(table, { eventType: 'INSERT' })
}

export async function updateProjectRow(table, id, patch) {
  const client = requireClient(table)
  const { data, error } = await client.rpc('project_save', {
    p_table: table,
    p_records: [{ ...patch, id }],
    p_mode: 'update',
  })
  if (error) throw error
  if (!Array.isArray(data) || !data.length || !data[0]) {
    throw new Error('لم يتم تعديل السجل. تحقق من الصلاحية ومعرّف السجل.')
  }
  notifyLocal(table, { eventType: 'UPDATE', id })
}

export async function deleteProjectRow(table, id) {
  const client = requireClient(table)
  const { data, error } = await client.from(table).delete().eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('لم يتم حذف السجل. تحقق من الصلاحية ومعرّف السجل.')
  notifyLocal(table, { eventType: 'DELETE', id })
}

export async function upsertProjectRow(table, row, id) {
  const client = requireClient(table)
  const record = ensureProjectRowId({ ...row, ...(hasId(id) ? { id } : {}) })
  const { error } = await client.rpc('project_save', {
    p_table: table,
    p_records: [record],
    p_mode: 'upsert',
  })
  if (error) throw error
  notifyLocal(table, { eventType: 'UPSERT', id })
}

export async function updateProjectRows(table, updates) {
  await Promise.all(updates.map(({ id, data }) => updateProjectRow(table, id, data)))
}

export async function uploadProjectFile(file, filename = file?.name || 'file.bin') {
  if (!projectSupabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  }
  const bucket = import.meta.env.VITE_SUPABASE_STORAGE_BUCKET || 'app-images'
  const prefix = import.meta.env.VITE_SUPABASE_STORAGE_PREFIX || 'sabil-al-khair'
  const englishDigits = String(filename)
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) >= 0x06f0 ? digit.charCodeAt(0) - 0x06f0 : digit.charCodeAt(0) - 0x0660))
  const safeName = englishDigits.split(/[\\/]/).pop().replace(/[^A-Za-z0-9._-]/g, '_') || 'file.bin'
  const path = `${prefix}/${Date.now()}-${crypto.randomUUID()}-${safeName}`
  const { data, error } = await projectSupabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  })
  if (error) throw error
  const { data: publicData } = projectSupabase.storage.from(bucket).getPublicUrl(data.path)
  return { url: publicData.publicUrl }
}

export function subscribeProjectTable(table, callback) {
  const client = requireClient(table)
  const sourceTable = table === 'donations' ? 'donations_public' : table
  const listeners = localListeners.get(table) || new Set()
  listeners.add(callback)
  localListeners.set(table, listeners)
  const channel = client
    .channel(`project-${table}-${++subscriptionId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: sourceTable }, callback)
    .subscribe()

  return {
    unsubscribe: () => {
      listeners.delete(callback)
      if (!listeners.size) localListeners.delete(table)
      return client.removeChannel(channel)
    },
  }
}

export const projectData = {
  select: selectProjectTable,
  selectAll: selectAllProjectRows,
  insert: (table, row) => insertProjectRows(table, row),
  insertMany: (table, rows) => insertProjectRows(table, rows),
  update: updateProjectRow,
  delete: deleteProjectRow,
  upsert: upsertProjectRow,
  updateMany: updateProjectRows,
  subscribe: subscribeProjectTable,
  upload: uploadProjectFile,
}