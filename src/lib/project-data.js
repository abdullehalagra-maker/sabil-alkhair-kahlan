import { createClient } from '@supabase/supabase-js'

const TABLES = new Set(['donations', 'phases', 'news', 'media', 'settings', 'ticker'])
const PAGE_SIZE = 1000
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const projectSupabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

let subscriptionId = 0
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
  const data = item.data && typeof item.data === 'object' && !Array.isArray(item.data)
    ? item.data
    : {}
  const read = (key) => data[key] !== undefined && data[key] !== null && data[key] !== ''
    ? data[key]
    : item[key]
  const category = normalizeNewsCategory(read('category'))
  const peopleSource = data.people_photos !== undefined ? data.people_photos : item.people_photos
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
  const imageArrays = [data.images, item.images]
  let images = imageArrays.find((value) =>
    Array.isArray(value) && value.some((url) => typeof url === 'string' && url.trim()),
  )?.filter((url) => typeof url === 'string' && url.trim()) || []
  images = images.map(normalizeNewsImageUrl)
  const legacyImage = [data.image_url, data.image, item.image_url, item.image]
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
  const metadata = { ...item }
  delete metadata.data
  return {
    ...metadata,
    ...data,
    id: metadata.id ?? data.id,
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

function normalizeRows(rows, table) {
  return (rows || []).map((row) => {
    const hasData = row.data && typeof row.data === 'object' && !Array.isArray(row.data)
    const { data, ...metadata } = row
    const normalized = hasData
      ? table === 'news'
        ? { ...metadata, data, id: metadata.id ?? data.id }
        : { ...data, ...metadata }
      : { ...row }
    if (normalized.created_at && !normalized.createdAt) normalized.createdAt = normalized.created_at
    if (normalized.updated_at && !normalized.updatedAt) normalized.updatedAt = normalized.updated_at
    if (table === 'news') {
      return normalizeNewsItem(normalized)
    }
    for (const key of ['url', 'image_url']) {
      if (typeof normalized[key] === 'string' && normalized[key].startsWith('https://api.whacka.app/storage/v1/object/public/')) {
        normalized[key] = `${supabaseUrl}${normalized[key].slice('https://api.whacka.app'.length)}`
      }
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
    rows.push(...normalizeRows(data, table))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}

function notifyLocal(table, payload = {}) {
  for (const listener of localListeners.get(table) || []) {
    try { listener(payload) } catch (error) { console.error('[project-data] listener failed:', error) }
  }
}

export async function insertProjectRows(table, rows) {
  const client = requireClient(table)
  const list = Array.isArray(rows) ? rows : [rows]
  for (let offset = 0; offset < list.length; offset += 500) {
    const { error } = await client.from(table).insert(list.slice(offset, offset + 500))
    if (error) throw error
  }
  notifyLocal(table, { eventType: 'INSERT' })
}

export async function updateProjectRow(table, id, patch) {
  const client = requireClient(table)
  const { data, error } = await client.from(table).update(patch).eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('لم يتم تعديل السجل. تحقق من الصلاحية ومعرّف السجل.')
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
  const { error } = await client.from(table).upsert({ ...row, id }, { onConflict: 'id' })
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
  const listeners = localListeners.get(table) || new Set()
  listeners.add(callback)
  localListeners.set(table, listeners)
  const channel = client
    .channel(`project-${table}-${++subscriptionId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, callback)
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