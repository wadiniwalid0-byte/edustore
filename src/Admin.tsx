import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { ArrowDownToLine, BookOpen, ChartNoAxesColumnIncreasing, ClipboardCheck, Eye, FolderTree, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import { Modal } from './App'
import { academicYear, kinds, normalize, sizeLabel, type Category, type Person, type Resource } from './demo'
import { supabase, deleteCategory, deleteDocument, errorText, manageStudent, saveCategory, saveDocument, setDocumentVisible } from './supabase'

type Set<T> = Dispatch<SetStateAction<T>>
type Entity = 'doc' | 'student' | 'subject'
export type Editor = { type: Entity | 'reset'; id?: string } | { type: 'delete'; id: string; entity: Entity }
type Props = { docs: Resource[]; setDocs: Set<Resource[]>; students: Person[]; setStudents: Set<Person[]>; subjects: Category[]; setSubjects: Set<Category[]>; editor: Editor | null; setEditor: Set<Editor | null>; setNotice: Set<string>; onPreview: (doc: Resource) => void }
const panel = 'rounded-2xl border border-line bg-white dark:border-slate-700 dark:bg-slate-900'
const field = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900'
const button = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-indigo-50 dark:border-slate-700 dark:hover:bg-slate-800'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-indigo-700'
const tabs = [['overview', 'Vue d’ensemble', ChartNoAxesColumnIncreasing], ['documents', 'Documents', BookOpen], ['students', 'Étudiants', Users], ['subjects', 'Matières & filières', FolderTree]] as const

export function Admin({ docs, setDocs, students, setStudents, subjects, setSubjects, editor, setEditor, setNotice, onPreview }: Props) {
  const [tab, setTab] = useState<typeof tabs[number][0]>('overview')
  const [search, setSearch] = useState('')
  const [track, setTrack] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const edit = (value: Editor | null) => { setEditor(value); setError('') }
  const done = (message: string) => { edit(null); setNotice(message) }
  const doc = editor?.type === 'doc' ? docs.find(item => item.id === editor.id) : undefined
  const student = editor?.type === 'student' ? students.find(item => item.id === editor.id) : undefined
  const subject = editor?.type === 'subject' ? subjects.find(item => item.id === editor.id) : undefined
  const counts = kinds.map(kind => docs.filter(item => item.type === kind).length)
  const match = (...values: string[]) => normalize(values.join(' ')).includes(normalize(search.trim()))
  const tracks = [...new Set([...subjects.map(item => item.filiere), ...students.map(item => item.filiere)])]
  const input = (label: string, name: string, value = '', type = 'text', optional = false) => <label className="grid min-w-0 gap-1.5 text-sm font-semibold">{label}<input className={field} name={name} defaultValue={value} type={type} minLength={type === 'password' ? 8 : undefined} required={!optional}/></label>
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor || busy) return
    const data = new FormData(event.currentTarget)
    const value = (key: string) => String(data.get(key) ?? '').trim()
    const id = editor.id ?? crypto.randomUUID()
    setBusy(true); setError('')
    try {
    if (editor.type === 'doc') {
      const upload = data.get('file')
      const file = upload instanceof File && upload.size ? upload : doc?.file
      if ((!doc && !file) || (file && !/\.(pdf|docx|zip)$/i.test(file.name))) return setError('Choisissez un fichier PDF, DOCX ou ZIP.')
      if (!value('title') || !value('academic_year')) return setError('Le titre et l’année universitaire sont requis.')
      const next: Resource = { id, title: value('title'), description: value('description'), type: value('type') as Resource['type'], category_id: value('category_id'), academic_year: value('academic_year'), file, file_size: file?.size ?? doc?.file_size ?? 0, downloads_count: doc?.downloads_count ?? 0, visible: doc?.visible ?? true, created_at: doc?.created_at ?? new Date().toISOString() }
      const saved = supabase ? await saveDocument(next, doc) : next
      setDocs(items => doc ? items.map(item => item.id === id ? saved : item) : [saved, ...items])
    } else if (editor.type === 'student') {
      const email = value('email').toLowerCase()
      if ((!supabase && email === 'admin@edustore.demo') || students.some(item => item.id !== id && (item.email.toLowerCase() === email || item.student_code.toLowerCase() === value('student_code').toLowerCase()))) return setError('Cette adresse ou ce code étudiant est déjà utilisé.')
      if (!value('full_name') || !value('student_code') || !value('filiere') || !value('niveau')) return setError('Renseignez tous les champs du profil.')
      const next = { id, full_name: value('full_name'), email, student_code: value('student_code'), filiere: value('filiere'), niveau: value('niveau'), is_active: student?.is_active ?? true }
      const password = student ? student.password : String(data.get('password') ?? '')
      const result = supabase ? await manageStudent(student ? 'update' : 'create', { ...next, password }) : null
      if (supabase && !result?.id) throw new Error('Impossible de confirmer l’enregistrement du compte.')
      const saved = { ...next, id: result?.id ?? id, password: supabase ? undefined : password }
      setStudents(items => student ? items.map(item => item.id === id ? saved : item) : [saved, ...items])
    } else if (editor.type === 'subject') {
      if (!value('name') || !value('filiere') || !value('niveau')) return setError('Renseignez la matière, la filière et le semestre.')
      const next = { id, name: value('name'), filiere: value('filiere'), niveau: value('niveau') }
      if (supabase) await saveCategory(next, Boolean(subject))
      setSubjects(items => subject ? items.map(item => item.id === id ? next : item) : [...items, next])
    } else if (editor.type === 'reset') {
      if (supabase) await manageStudent('reset', { id, password: String(data.get('password')) })
      else setStudents(items => items.map(item => item.id === id ? { ...item, password: String(data.get('password')) } : item))
    } else if (editor.type === 'delete') {
      if (editor.entity === 'doc') {
        if (supabase) await deleteDocument(id)
        setDocs(items => items.filter(item => item.id !== id))
      }
      if (editor.entity === 'student') {
        if (supabase) await manageStudent('delete', { id })
        setStudents(items => items.filter(item => item.id !== id))
      }
      if (editor.entity === 'subject') {
        if (docs.some(item => item.category_id === id)) return setError('Réaffectez ou supprimez les documents de cette matière avant de la supprimer.')
        if (supabase) await deleteCategory(id)
        setSubjects(items => items.filter(item => item.id !== id))
      }
    }
    done(editor.type === 'delete' ? 'Élément supprimé.' : supabase ? 'Modifications enregistrées.' : 'Modifications enregistrées pour cette session.')
    } catch (err) { setError(errorText(err, 'L’opération a échoué. Réessayez.')) }
    finally { setBusy(false) }
  }
  async function toggleDocument(item: Resource) {
    if (busy) return
    setBusy(true)
    try {
      if (supabase) await setDocumentVisible(item.id, !item.visible)
      setDocs(items => items.map(entry => entry.id === item.id ? { ...entry, visible: !item.visible } : entry))
      setNotice(item.visible ? 'Document masqué.' : 'Document publié.')
    } catch (err) { setNotice(errorText(err, 'Impossible de modifier le document.')) }
    finally { setBusy(false) }
  }
  async function toggleStudent(item: Person) {
    if (busy) return
    setBusy(true)
    try {
      if (supabase) await manageStudent('status', { id: item.id, is_active: !item.is_active })
      setStudents(items => items.map(entry => entry.id === item.id ? { ...entry, is_active: !item.is_active } : entry))
      setNotice(item.is_active ? 'Compte suspendu.' : 'Compte activé.')
    } catch (err) { setNotice(errorText(err, 'Impossible de modifier le compte.')) }
    finally { setBusy(false) }
  }
  const labels = { doc: 'un document', student: 'un étudiant', subject: 'une matière' }
  const entity = tab === 'documents' ? 'doc' : tab === 'students' ? 'student' : 'subject'
  const matches = tab === 'documents' ? docs.filter(item => match(item.title, item.type, subjects.find(cat => cat.id === item.category_id)?.name ?? '')) : tab === 'students' ? students.filter(item => match(item.full_name, item.email, item.student_code) && (!track || item.filiere === track)) : subjects.filter(item => match(item.name, item.filiere, item.niveau))
  const actions = (type: Entity, id: string) => <><button className={button} aria-label="Modifier" onClick={() => edit({ type, id })}><Pencil size={16}/></button><button className={`${button} text-red-700 dark:text-red-300`} aria-label="Supprimer" onClick={() => edit({ type: 'delete', id, entity: type })}><Trash2 size={16}/></button></>
  return <>
    <h1 className="font-display text-3xl font-extrabold tracking-tight">Administration</h1><p className="mt-1 text-sm text-muted dark:text-slate-300">{supabase ? 'Gérez le catalogue, les étudiants et la structure académique.' : 'Gérez le catalogue, les étudiants et la structure académique de la démo.'}</p>
    <nav aria-label="Sections d’administration" className="my-5 flex flex-wrap gap-2">{tabs.map(([id, label, Icon]) => <button key={id} aria-current={id === tab ? 'page' : undefined} className={id === tab ? primary : button} onClick={() => { setTab(id); setSearch(''); setTrack('') }}><Icon size={17}/>{label}</button>)}</nav>
    {tab === 'overview' ? <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
        ['Étudiants actifs', students.filter(item => item.is_active).length, Users],
        ['Documents', docs.length, BookOpen],
        ['Téléchargements totaux', docs.reduce((sum, item) => sum + item.downloads_count, 0), ArrowDownToLine],
        ['Matières', subjects.length, FolderTree],
      ].map(([label, value, Icon]) => {
        const Glyph = Icon as typeof Users
        return <div key={String(label)} className={`${panel} grid gap-2 p-5`}><Glyph size={21} className="text-accent dark:text-indigo-300"/><span className="font-display text-2xl font-extrabold">{Number(value).toLocaleString('fr-FR')}</span><span className="text-sm text-muted dark:text-slate-300">{String(label)}</span></div>
      })}</div>
      <div className={`${panel} mt-4 p-5`}><div className="mb-4 flex items-center gap-2"><ClipboardCheck size={20}/><h2 className="font-display text-lg font-extrabold">Documents par type</h2></div><div className="grid gap-4">{kinds.map((kind, index) => <div key={kind}><div className="mb-1.5 flex justify-between text-sm font-semibold"><span>{kind}</span><span>{counts[index]}</span></div><div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-3 rounded-full ${['bg-indigo-500', 'bg-orange-500', 'bg-emerald-500'][index]}`} style={{ width: `${100 * counts[index] / Math.max(1, ...counts)}%` }}/></div></div>)}</div></div>
    </> : <section className={`${panel} p-4 sm:p-5`}>
      <div className="mb-4 flex flex-wrap items-center gap-2"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line px-3 dark:border-slate-700"><Search size={17}/><input aria-label="Rechercher dans la gestion" placeholder="Rechercher…" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm" value={search} onChange={e => setSearch(e.target.value)}/></label>{tab === 'students' && <select className={`${field} w-auto max-w-full`} aria-label="Filtrer par filière" value={track} onChange={e => setTrack(e.target.value)}><option value="">Toutes les filières</option>{tracks.map(item => <option key={item}>{item}</option>)}</select>}<button className={primary} onClick={() => edit({ type: entity })}><Plus size={17}/> Ajouter {labels[entity]}</button></div>
      <div className="divide-y divide-line dark:divide-slate-700">
        {!matches.length && <p className="py-5 text-sm text-muted dark:text-slate-300">Aucun résultat.</p>}
        {matches.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          {'title' in item ? <><div className="min-w-0"><h3 className="break-words font-bold">{item.title}</h3><p className="mt-1 text-sm text-muted dark:text-slate-300">{item.type} · {subjects.find(cat => cat.id === item.category_id)?.name ?? 'Sans matière'} · {sizeLabel(item.file_size)} · {item.visible ? 'Publié' : 'Masqué'}</p></div><div className="flex flex-wrap gap-1.5"><button className={button} aria-label="Aperçu" onClick={() => onPreview(item)}><Eye size={17}/></button><button className={button} disabled={busy} aria-pressed={item.visible} onClick={() => toggleDocument(item)}>{item.visible ? 'Masquer' : 'Publier'}</button>{actions('doc', item.id)}</div></> :
          'email' in item ? <><div className="min-w-0"><h3 className="break-words font-bold">{item.full_name}</h3><p className="mt-1 break-words text-sm text-muted dark:text-slate-300">{item.email} · {item.student_code} · {item.filiere} / {item.niveau} · {item.is_active ? 'Actif' : 'Suspendu'}</p></div><div className="flex flex-wrap gap-1.5"><button className={button} disabled={busy} onClick={() => toggleStudent(item)}>{item.is_active ? 'Suspendre' : 'Activer'}</button><button className={button} onClick={() => edit({ type: 'reset', id: item.id })}>Réinitialiser l’accès</button>{actions('student', item.id)}</div></> :
          <><div className="min-w-0"><h3 className="break-words font-bold">{item.name}</h3><p className="mt-1 text-sm text-muted dark:text-slate-300">{item.filiere} · {item.niveau} · {docs.filter(entry => entry.category_id === item.id).length} document(s)</p></div><div className="flex flex-wrap gap-1.5">{actions('subject', item.id)}</div></>}
        </div>)}
      </div>
    </section>}
    {editor && <Modal title={editor.type === 'delete' ? 'Confirmer la suppression' : editor.type === 'reset' ? 'Réinitialiser l’accès' : `${editor.id ? 'Modifier' : 'Ajouter'} ${labels[editor.type]}`} close={() => { if (!busy) edit(null) }}>
      <form onSubmit={save} className="grid gap-3">
        {editor.type === 'doc' && <>
          {input('Titre', 'title', doc?.title)}
          <label className="grid gap-1.5 text-sm font-semibold">Description<textarea className={field} name="description" rows={3} defaultValue={doc?.description}/></label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-semibold">Type<select className={field} name="type" defaultValue={doc?.type}>{kinds.map(kind => <option key={kind}>{kind}</option>)}</select></label><label className="grid gap-1.5 text-sm font-semibold">Matière / Filière / Niveau<select required name="category_id" className={field} defaultValue={doc?.category_id ?? ''}><option value="">Choisir une matière</option>{subjects.map(item => <option key={item.id} value={item.id}>{item.name} — {item.filiere} / {item.niveau}</option>)}</select></label></div>
          {input('Année universitaire', 'academic_year', doc?.academic_year ?? academicYear)}
          <label className="grid min-w-0 gap-1.5 text-sm font-semibold">{doc ? 'Remplacer le fichier (facultatif)' : 'Fichier (PDF, DOCX ou ZIP)'}<input className={field} type="file" name="file" accept=".pdf,.docx,.zip" required={!doc}/></label>
        </>}
        {editor.type === 'student' && <>{input('Nom complet', 'full_name', student?.full_name)}{input('Adresse e-mail', 'email', student?.email, 'email')}{input('Code étudiant / CNE', 'student_code', student?.student_code)}<div className="grid gap-3 sm:grid-cols-2">{input('Filière', 'filiere', student?.filiere)}{input('Niveau', 'niveau', student?.niveau)}</div>{!student && input('Mot de passe temporaire (8 caractères minimum)', 'password', '', 'password')}</>}
        {editor.type === 'subject' && <>{input('Matière / module', 'name', subject?.name)}{input('Filière', 'filiere', subject?.filiere)}{input('Semestre / niveau', 'niveau', subject?.niveau)}</>}
        {editor.type === 'reset' && input('Nouveau mot de passe temporaire (8 caractères minimum)', 'password', '', 'password')}
        {editor.type === 'delete' && <p className="text-sm">{supabase ? 'Cet élément sera supprimé définitivement.' : 'Cet élément sera supprimé de la démonstration pour la session en cours.'}</p>}
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        <div className="mt-2 flex justify-end gap-2"><button type="button" className={button} disabled={busy} onClick={() => edit(null)}>Annuler</button><button className={primary} disabled={busy}>{busy ? 'En cours…' : editor.type === 'delete' ? 'Supprimer' : 'Enregistrer'}</button></div>
      </form>
    </Modal>}
  </>
}
