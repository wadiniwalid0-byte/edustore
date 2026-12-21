import { createClient } from 'npm:@supabase/supabase-js@2'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const json = (status: number, payload: Record<string, unknown>) => Response.json(payload, { status, headers })
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return json(405, { error: 'Méthode non autorisée.' })
  const token = request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!token) return json(401, { error: 'Connexion requise.' })
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json(503, { error: 'Configuration serveur indisponible.' })
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const { data: { user }, error: authError } = await client.auth.getUser(token)
    if (authError || !user) return json(401, { error: 'Session expirée.' })
    const actor = await client.from('profiles').select('role,is_active').eq('id', user.id).maybeSingle()
    if (actor.error) return json(503, { error: 'Profils indisponibles.' })
    if (actor.data?.role !== 'admin' || !actor.data.is_active) return json(403, { error: 'Accès administrateur requis.' })

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || !['create', 'update', 'reset', 'status', 'delete'].includes(body.action)) {
      return json(400, { error: 'Action invalide.' })
    }
    const id = typeof body.id === 'string' ? body.id : ''
    const password = typeof body.password === 'string' ? body.password : ''
    if (['create', 'reset'].includes(body.action) && (password.length < 8 || new TextEncoder().encode(password).length > 72)) {
      return json(400, { error: 'Choisissez un mot de passe de 8 caractères minimum et 72 octets maximum.' })
    }
    let target = null
    if (body.action !== 'create') {
      if (!uuid.test(id)) return json(400, { error: 'Identifiant invalide.' })
      const result = await client.from('profiles').select('email').eq('id', id).eq('role', 'student').maybeSingle()
      if (result.error) return json(503, { error: 'Profils indisponibles.' })
      if (!result.data) return json(404, { error: 'Compte étudiant introuvable.' })
      target = result.data
    }
    if (body.action === 'delete') {
      const result = await client.auth.admin.deleteUser(id)
      return result.error ? json(409, { error: 'Impossible de supprimer le compte.' }) : json(200, { ok: true })
    }
    if (body.action === 'reset') {
      const result = await client.auth.admin.updateUserById(id, { password })
      return result.error ? json(409, { error: 'Impossible de réinitialiser le mot de passe.' }) : json(200, { ok: true })
    }
    if (body.action === 'status') {
      if (typeof body.is_active !== 'boolean') return json(400, { error: 'Statut invalide.' })
      const result = await client.from('profiles').update({ is_active: body.is_active }).eq('id', id).eq('role', 'student').select('id').maybeSingle()
      return result.error || !result.data ? json(409, { error: 'Impossible de modifier le statut.' }) : json(200, { ok: true })
    }
    const field = (name: string) => typeof body[name] === 'string' ? body[name].trim() : ''
    const email = field('email').toLowerCase()
    const profile = { full_name: field('full_name'), student_code: field('student_code'), filiere: field('filiere'), niveau: field('niveau') }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || Object.values(profile).some(value => !value || value.length > 150)) {
      return json(400, { error: 'Vérifiez l’adresse e-mail et les informations du profil.' })
    }
    if (body.action === 'create') {
      const created = await client.auth.admin.createUser({ email, password, email_confirm: true })
      if (created.error || !created.data.user) return json(409, { error: 'Impossible de créer le compte. Vérifiez que l’adresse n’est pas déjà utilisée.' })
      const newId = created.data.user.id
      const inserted = await client.from('profiles').insert({ id: newId, email, role: 'student', ...profile })
      if (inserted.error) {
        const rollback = await client.auth.admin.deleteUser(newId)
        if (rollback.error) console.error('EduStore: cleanup of unprovisioned Auth account failed', newId)
        return json(409, { error: 'Profil non créé. Vérifiez que le code étudiant est unique.' })
      }
      return json(201, { id: newId })
    }

    if (target && target.email !== email) {
      const updated = await client.auth.admin.updateUserById(id, { email, email_confirm: true })
      if (updated.error) return json(409, { error: 'L’adresse e-mail n’a pas pu être modifiée.' })
    }
    const saved = await client.from('profiles').update(profile).eq('id', id).eq('role', 'student').select('id').maybeSingle()
    if (saved.error || !saved.data) {
      return json(409, { error: 'Les informations du profil n’ont pas été enregistrées. Vérifiez le code étudiant et actualisez la liste.' })
    }
    return json(200, { id })
  } catch {
    return json(500, { error: 'Une erreur est survenue côté serveur.' })
  }
})
