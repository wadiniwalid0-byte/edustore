/// <reference types="vite/client" />
import { createClient, FunctionsHttpError } from '@supabase/supabase-js'
import type { Category, Person, Resource } from './demo'

type MakeConfig = { projectId: string; publicAnonKey: string }
const linked = Object.values(import.meta.glob<MakeConfig>('../utils/supabase/info.tsx', { eager: true }))[0]
const envUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
const url = envUrl && envKey ? envUrl : linked && `https://${linked.projectId}.supabase.co`
const key = envUrl && envKey ? envKey : linked?.publicAnonKey
export const supabase = url && key ? createClient(url, key) : null
export type Profile = Omit<Person, 'password' | 'student_code'> & { student_code: string | null; role: 'admin' | 'student' }
export type DownloadLog = { id: string; user: string; doc: string | null; title: string; date: string }
type FavoriteRow = { document_id: string }
type DownloadRow = { id: string; user_id: string; document_id: string | null; document_title: string; downloaded_at: string }
const person = (row: Profile): Person => ({ ...row, student_code: row.student_code ?? '' })
const table = (name: string) => client().from(name)
const bucket = () => client().storage.from('documents')
const client = () => {
  if (!supabase) throw new Error('Supabase non configuré.')
  return supabase
}
export const errorText = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback
const verify = (error: { code?: string } | null, message: string) => {
  if (error) throw new Error(error.code === '23505' ? 'Cet élément existe déjà.' : message)
}

async function list<T>(name: string, options: { sort?: string; ascending?: boolean; filter?: [string, string] } = {}) {
  const rows: T[] = []
  const page = 400
  for (let from = 0; ; from += page) {
    let query = table(name).select('*')
    if (options.filter) query = query.eq(...options.filter)
    if (options.sort) query = query.order(options.sort, { ascending: options.ascending ?? false })
    const { data, error } = await query.order('id').range(from, from + page - 1).returns<T[]>()
    verify(error, 'Impossible de charger les données. Vérifiez la migration EduStore dans Supabase.')
    rows.push(...(data ?? []))
    if (!data || data.length < page) return rows
  }
}

export async function loadAccount(id: string) {
  const own = await table('profiles').select('*').eq('id', id).maybeSingle<Profile>()
  verify(own.error, 'Impossible de lire le profil. Vérifiez que la migration EduStore est appliquée.')
  if (!own.data?.is_active) throw new Error('Votre profil est absent ou suspendu. Contactez l’administration.')
  const profile = own.data
  const [docs, subjects, students, favorites, logs] = await Promise.all([
    list<Resource>('documents', { sort: 'created_at' }),
    list<Category>('categories', { sort: 'name', ascending: true }),
    profile.role === 'admin' ? list<Profile>('profiles', { sort: 'full_name', ascending: true, filter: ['role', 'student'] }) : Promise.resolve([profile]),
    list<FavoriteRow>('favorites', { filter: ['user_id', id] }),
    list<DownloadRow>('download_logs', { sort: 'downloaded_at', filter: ['user_id', id] }),
  ])
  return { profile, docs, subjects, students: students.map(person), favorites: favorites.map(item => item.document_id), logs: logs.map(row => ({ id: row.id, user: row.user_id, doc: row.document_id, title: row.document_title, date: row.downloaded_at })) }
}

export async function updateFavorite(userId: string, documentId: string, exists: boolean) {
  const { error } = exists
    ? await table('favorites').delete().eq('user_id', userId).eq('document_id', documentId)
    : await table('favorites').insert({ user_id: userId, document_id: documentId })
  verify(error?.code === '23505' ? null : error, 'Impossible de modifier les favoris.')
}

export async function changePassword(email: string, current: string, next: string) {
  if (!url || !key) throw new Error('Supabase non configuré.')
  const check = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const { data, error } = await check.auth.signInWithPassword({ email, password: current })
  if (error || !data.user) throw new Error('Mot de passe actuel incorrect ou vérification indisponible.')
  const verifiedId = data.user.id
  await check.auth.signOut({ scope: 'local' })
  const active = await client().auth.getUser()
  if (active.data.user?.id !== verifiedId) throw new Error('La session a changé. Reconnectez-vous.')
  const updated = await client().auth.updateUser({ password: next })
  if (updated.error) throw new Error('Le mot de passe n’a pas été modifié. Vérifiez les exigences de sécurité du projet.')
}

export async function privateFile(doc: Resource): Promise<Blob> {
  if (!doc.file_url) throw new Error('Aucun fichier associé à ce document.')
  const { data, error } = await bucket().download(doc.file_url)
  if (error || !data) throw new Error('Fichier indisponible ou accès refusé.')
  return data
}

export async function recordDownload(docId: string) {
  const { data, error } = await client().rpc('edustore_record_download', { p_document: docId }).single<{ log_id: string; total: number; downloaded_at: string }>()
  verify(error, 'Impossible d’enregistrer le téléchargement.')
  if (!data) throw new Error('Le téléchargement n’a pas été enregistré.')
  return data
}

const mime: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  zip: 'application/zip',
}
async function cleanupUpload(path?: string) {
  if (!path) return
  try {
    const { error } = await bucket().remove([path])
    if (error) console.warn('EduStore : un fichier non référencé doit être nettoyé dans Storage.')
  } catch { console.warn('EduStore : un fichier non référencé doit être nettoyé dans Storage.') }
}
export async function saveDocument(next: Resource, prev?: Resource) {
  let newPath: string | undefined
  if (next.file) {
    if (next.file.size > 25 * 1024 * 1024) throw new Error('La taille maximale est de 25 Mio.')
    const ext = next.file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!Object.hasOwn(mime, ext)) throw new Error('Format non pris en charge.')
    if (ext === 'pdf' && await next.file.slice(0, 5).text() !== '%PDF-') throw new Error('Le fichier n’est pas un PDF valide.')
    newPath = `${next.id}/${crypto.randomUUID()}.${ext}`
    const { error } = await bucket().upload(newPath, next.file, { contentType: mime[ext], upsert: false })
    if (error) throw new Error('Envoi du fichier impossible. Vérifiez les autorisations Storage.')
  }
  const { id, title, description, type, category_id, academic_year, file_size, visible } = next
  const values = { title, description, type, category_id, academic_year, file_size, visible, file_url: newPath ?? prev?.file_url, file_name: next.file?.name ?? prev?.file_name }
  const { data, error } = await (prev ? table('documents').update(values).eq('id', id) : table('documents').insert({ id, ...values })).select().single<Resource>()
  if (error || !data) {
    if (error && /^[0-9A-Z]{5}$/.test(error.code) && !error.code.startsWith('08')) await cleanupUpload(newPath)
    throw new Error('Le document n’a pas pu être enregistré. Actualisez la liste avant de réessayer.')
  }
  if (newPath) await cleanupUpload(prev?.file_url)
  return data
}
export async function setDocumentVisible(id: string, visible: boolean) {
  const { error } = await table('documents').update({ visible }).eq('id', id).select('id').single()
  verify(error, 'La visibilité n’a pas pu être modifiée.')
}
export async function deleteDocument(id: string) {
  const { data, error } = await table('documents').delete().eq('id', id).select('file_url').single()
  verify(error, 'Impossible de supprimer le document.')
  await cleanupUpload(data?.file_url)
}
export async function saveCategory(next: Category, exists: boolean) {
  const { id, ...values } = next
  const { error } = await (exists ? table('categories').update(values).eq('id', id) : table('categories').insert(next)).select('id').single()
  verify(error, 'Impossible d’enregistrer la matière.')
}
export async function deleteCategory(id: string) {
  const { error } = await table('categories').delete().eq('id', id).select('id').single()
  verify(error, 'Impossible de supprimer cette matière. Vérifiez qu’aucun document n’y est associé.')
}
export async function manageStudent(action: 'create' | 'update' | 'status' | 'reset' | 'delete', values: Partial<Person>) {
  const { data, error } = await client().functions.invoke<{ id?: string }>('create-student-user', { body: { action, ...values } })
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null)
    if (typeof body?.error === 'string') throw new Error(body.error)
  }
  if (error) throw new Error('Gestion des comptes indisponible. Vérifiez le déploiement de la fonction Supabase.')
  return data
}
