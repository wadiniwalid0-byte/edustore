import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowDownToLine, ArrowDownWideNarrow, ArrowRight, BookOpen, Bookmark, CalendarDays, ChevronDown,
  ChevronRight, ClipboardCheck, Clock3, Code2, Eye, FileText, GraduationCap, History, LayoutGrid,
  LibraryBig, LogOut, Menu, Moon, Plus, Search, Settings2, ShieldCheck, SlidersHorizontal, Sparkles,
  Sun, Users, X,
} from 'lucide-react'
import { Admin, type Editor } from './Admin'
import { academicYear, categories, people, resources, dateLabel, demoStudent, kinds, normalize, samplePdf, sizeLabel, type Category, type Kind, type Person, type Resource } from './demo'
import { supabase, changePassword, errorText, loadAccount, privateFile, recordDownload, updateFavorite, type DownloadLog } from './supabase'
import { useIdleLogout } from './hooks/useIdleLogout';

const panel = 'rounded-2xl border border-line bg-white dark:border-slate-700 dark:bg-slate-900'
const control = 'min-h-11 rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60'
const secondary = `${control} inline-flex items-center justify-center gap-2 transition hover:border-indigo-400`
const tones = {
  Cours: { icon: BookOpen, css: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' },
  Examen: { icon: ClipboardCheck, css: 'bg-orange-50 text-orange-900 dark:bg-orange-950 dark:text-orange-200' },
  Exercice: { icon: Code2, css: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' },
}
const navigation = [
  ['catalog', 'Catalogue', LayoutGrid], ['favorites', 'Mes favoris', Bookmark], ['history', 'Historique', History], ['profile', 'Mon profil', Settings2],
] as const
type View = typeof navigation[number][0] | 'admin'
const emptyFilters = { filiere: '', niveau: '', category: '', year: '' }
const num = (n: number) => new Intl.NumberFormat('fr-FR').format(n)

function Illustration() {
  return <svg viewBox="0 0 470 248" className="h-full w-full" fill="none" aria-hidden="true">
    <defs>
      <pattern id="dots" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#b9c6ff" opacity=".29"/></pattern>
      <linearGradient id="halo" x1="90" x2="450" y1="20" y2="240" gradientUnits="userSpaceOnUse"><stop stopColor="#746af0"/><stop offset="1" stopColor="#413db0" stopOpacity="0"/></linearGradient>
      <linearGradient id="paper" x1="110" x2="379" y1="76" y2="195" gradientUnits="userSpaceOnUse"><stop stopColor="#fcfaff"/><stop offset="1" stopColor="#c9c7ff"/></linearGradient>
      <filter id="bookShadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#16135d" floodOpacity=".42"/></filter>
    </defs>
    <path fill="url(#dots)" d="M0 0h470v248H0z"/>
    <circle cx="265" cy="131" r="102" fill="url(#halo)" opacity=".65"/>
    <circle cx="265" cy="131" r="118" stroke="#aba9ff" strokeOpacity=".35"/>
    <ellipse cx="267" cy="136" rx="174" ry="61" transform="rotate(-13 267 136)" stroke="#b3b2ff" strokeOpacity=".38" strokeDasharray="4 6"/>
    <g filter="url(#bookShadow)" transform="rotate(-9 260 153)">
      <path d="M123 100c49-14 97-7 134 20 40-28 85-31 135-14l-3 89c-48-11-87-4-133 17-44-24-91-29-137-16z" fill="#171b64" stroke="#918bfd" strokeWidth="3"/>
      <path d="M128 92c49-14 93-5 130 24 42-27 81-32 128-19l-1 88c-49-12-87-3-129 19-42-24-84-29-130-17z" fill="#a49aff"/>
      <path d="M133 84c47-17 89-7 125 21 41-29 81-35 122-22v93c-44-13-84-4-123 22-41-27-82-32-126-23z" fill="url(#paper)"/>
      <path d="M258 105l-1 93c40-26 79-35 123-22V83c-41-13-81-7-122 22Z" fill="#edebff"/>
      <path d="M258 105l-1 93M149 114c29-8 56-3 85 12m-85 4c31-7 54-2 85 12m-84 4c26-6 51-2 77 10m54-25c26-14 53-20 80-15m-80 31c28-14 54-19 80-14m-79 30c23-12 47-18 68-16" stroke="#817acb" strokeOpacity=".58" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M337 80c7-1 14-1 21 0v46l-10-8-11 5z" fill="#fbae87"/>
    </g>
    <g transform="rotate(12 321 62)" filter="url(#bookShadow)"><path d="M291 58v17c15 13 33 14 50 3V60" fill="#9991ff"/><path d="m271 52 49-19 49 19-49 20z" fill="#e2ddff"/><path d="M357 57v24" stroke="#ffba97" strokeWidth="3" strokeLinecap="round"/><circle cx="357" cy="83" r="4" fill="#ffba97"/></g>
    <path d="M113 59v22m-11-11h22m282 60v18m-9-9h18m-231 71v14m-7-7h14" stroke="#eae8ff" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="194" cy="53" r="4" fill="#ffb38a"/><circle cx="400" cy="67" r="4" fill="#bcb7ff"/><circle cx="98" cy="164" r="3" fill="#bcb7ff"/>
  </svg>
}

export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return <dialog ref={ref} aria-label={title} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }} className="m-auto max-h-[90dvh] w-[min(92vw,690px)] rounded-2xl bg-transparent p-0 text-ink backdrop:bg-slate-950/55 dark:text-white">
    <div className={`${panel} animate-enter p-5 sm:p-6`}>
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-xl font-extrabold">{title}</h2><button className={secondary} aria-label="Fermer" onClick={close}><X size={18}/></button></div>
      {children}
    </div>
  </dialog>
}

function Preview({ doc, download, close, downloading }: { doc: Resource; download: () => void; close: () => void; downloading: boolean }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const filename = doc.file_name ?? doc.file?.name
  const isPdf = !filename || /\.pdf$/i.test(filename)
  useEffect(() => {
    if (!isPdf) return
    let alive = true
    let link = ''
    const file = supabase ? privateFile(doc) : Promise.resolve(doc.file ?? samplePdf(doc))
    void file.then(async blob => {
      if (await blob.slice(0, 5).text() !== '%PDF-') throw new Error('Le fichier PDF n’est pas valide.')
      if (!alive) return
      link = URL.createObjectURL(blob.slice(0, blob.size, 'application/pdf'))
      setUrl(link)
    }).catch(err => { if (alive) setError(errorText(err, 'Aperçu indisponible.')) })
    return () => { alive = false; if (link) URL.revokeObjectURL(link) }
  }, [doc, isPdf])
  return <Modal title="Aperçu du document" close={close}>
    <div className="mb-4 space-y-2"><KindBadge kind={doc.type}/><h3 className="text-lg font-bold">{doc.title}</h3><p className="text-sm text-muted dark:text-slate-300">{doc.description || 'Aucune description.'}</p><p className="text-sm text-muted dark:text-slate-300">{doc.academic_year} · {dateLabel(doc.created_at)} · {sizeLabel(doc.file_size)}</p></div>
    {url ? <iframe title={`PDF : ${doc.title}`} src={url} className="h-[42vh] w-full rounded-xl border border-line bg-canvas dark:border-slate-700"/> : <p role="status" className="rounded-xl bg-canvas p-5 text-sm dark:bg-slate-800">{error || (isPdf ? 'Chargement de l’aperçu…' : 'Aperçu PDF indisponible pour ce format. Vous pouvez télécharger le fichier.')}</p>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="break-all text-sm text-muted dark:text-slate-300">{filename ?? (supabase ? 'Fichier privé' : 'PDF fictif de démonstration')}</p><button className={primary} disabled={downloading} onClick={download}><ArrowDownToLine size={17}/> {downloading ? 'Téléchargement…' : 'Télécharger'}</button></div>
  </Modal>
}

function KindBadge({ kind }: { kind: Kind }) {
  return <span className={`rounded-md px-2.5 py-1 text-xs font-semibold ${tones[kind].css}`}>{kind}</span>
}

export default function App() {
  const [docs, setDocs] = useState<Resource[]>(supabase ? [] : resources)
  const [subjects, setSubjects] = useState<Category[]>(supabase ? [] : categories)
  const [students, setStudents] = useState<Person[]>(supabase ? [] : people)
  const [who, setWho] = useState<string | null>(supabase ? null : demoStudent)
  const [sessionUser, setSessionUser] = useState<string | null | undefined>(supabase ? undefined : null)
  const [adminId, setAdminId] = useState<string | null>(null)
  useIdleLogout(Boolean(supabase && (sessionUser || who)));
  const [setupError, setSetupError] = useState('')
  const [retry, setRetry] = useState(0)
  const [authBusy, setAuthBusy] = useState(false)
  const [downloadId, setDownloadId] = useState<string | null>(null)
  const downloadLock = useRef(false)
  const favoriteLock = useRef(new Set<string>())
  const [view, setView] = useState<View>('catalog')
  const [dark, setDark] = useState(false)
  const [menu, setMenu] = useState(false)
  const [account, setAccount] = useState(false)
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<Kind | ''>('')
  const [sort, setSort] = useState('recent')
  const [filters, setFilters] = useState(emptyFilters)
  const [draft, setDraft] = useState(emptyFilters)
  const [filterOpen, setFilterOpen] = useState(false)
  const [favorites, setFavorites] = useState<Record<string, string[]>>(supabase ? {} : { [demoStudent]: ['doc-1', 'doc-6'] })
  const [logs, setLogs] = useState<DownloadLog[]>([])
  const [preview, setPreview] = useState<Resource | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const catalogueRef = useRef<HTMLElement>(null)
  const student = students.find(item => item.id === who && item.is_active)
  const admin = supabase ? who !== null && who === adminId : who === 'admin'
  const name = admin ? 'Administration' : student?.full_name ?? ''
  const saved = favorites[who ?? ''] ?? []
  const available = docs.filter(doc => doc.visible)
  const activeFavorites = available.filter(doc => saved.includes(doc.id))
  const recent = available.filter(doc => Date.now() - Date.parse(doc.created_at) < 7 * 86400000)
  const subjectOf = (doc: Resource) => subjects.find(item => item.id === doc.category_id)
  const filterCount = Object.values(filters).filter(Boolean).length
  const results = (view === 'favorites' ? activeFavorites : available).filter(doc => {
    const subject = subjectOf(doc)
    return (!kind || doc.type === kind) && (!filters.filiere || subject?.filiere === filters.filiere) && (!filters.niveau || subject?.niveau === filters.niveau) && (!filters.category || doc.category_id === filters.category) && (!filters.year || doc.academic_year === filters.year) && normalize([doc.title, doc.description, doc.type, subject?.name, subject?.filiere, subject?.niveau].filter(Boolean).join(' ')).includes(normalize(search.trim()))
  }).sort((a, b) => sort === 'popular' ? b.downloads_count - a.downloads_count : b.created_at.localeCompare(a.created_at))
  useEffect(() => { if (!notice) return; const id = setTimeout(() => setNotice(''), 2800); return () => clearTimeout(id) }, [notice])
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSessionUser(session?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!supabase || sessionUser === undefined) return
    setSetupError(''); setWho(null); setAdminId(null); setDocs([]); setStudents([]); setSubjects([])
    setFavorites({}); setLogs([]); setPreview(null); setEditor(null); setFilterOpen(false)
    navigate('catalog')
    if (!sessionUser) return
    let alive = true
    void loadAccount(sessionUser).then(data => {
      if (!alive) return
      setDocs(data.docs); setSubjects(data.subjects); setStudents(data.students)
      setFavorites({ [sessionUser]: data.favorites }); setLogs(data.logs)
      setAdminId(data.profile.role === 'admin' ? sessionUser : null)
      setView(data.profile.role === 'admin' ? 'admin' : 'catalog')
      setWho(sessionUser)
    }).catch(err => { if (alive) setSetupError(errorText(err, 'Impossible de charger votre espace.')) })
    return () => { alive = false }
  }, [sessionUser, retry])
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && searchRef.current) { event.preventDefault(); searchRef.current.focus() } }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  function navigate(next: View) {
    setView(next); setMenu(false); setAccount(false); setError(''); setNotice(''); setSearch(''); setKind(''); setSort('recent'); setFilters(emptyFilters)
  }
  function switchUser(id: string | null) { setWho(id); navigate(id === 'admin' ? 'admin' : 'catalog') }
  function switchDemoRole() {
    switchUser(admin ? students.find(item => item.id === demoStudent && item.is_active)?.id ?? null : 'admin')
  }
  async function logout() {
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) { setNotice('La déconnexion a échoué. Réessayez.'); return }
    } else switchUser(null)
  }
  async function toggleFavorite(doc: Resource) {
    if (!who || favoriteLock.current.has(doc.id)) return
    const exists = saved.includes(doc.id)
    favoriteLock.current.add(doc.id)
    try {
      if (supabase) await updateFavorite(who, doc.id, exists)
      setFavorites(items => ({ ...items, [who]: exists ? (items[who] ?? []).filter(id => id !== doc.id) : [...(items[who] ?? []), doc.id] }))
      setNotice(exists ? 'Document retiré des favoris.' : 'Document ajouté aux favoris.')
    } catch (err) { setNotice(errorText(err, 'Impossible de modifier les favoris.')) }
    finally { favoriteLock.current.delete(doc.id) }
  }
  async function download(doc: Resource) {
    if (!who || (!admin && !doc.visible) || downloadLock.current) return
    downloadLock.current = true
    setDownloadId(doc.id)
    try {
      const blob = supabase ? await privateFile(doc) : (doc.file ?? samplePdf(doc))
      const logged = supabase ? await recordDownload(doc.id) : null
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url; anchor.download = doc.file_name ?? doc.file?.name ?? `${normalize(doc.title).replace(/[^a-z0-9]+/g, '-')}.pdf`
      document.body.append(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
      setDocs(items => items.map(item => item.id === doc.id ? { ...item, downloads_count: logged?.total ?? item.downloads_count + 1 } : item))
      setLogs(items => [{ id: logged?.log_id ?? crypto.randomUUID(), user: who, doc: doc.id, title: doc.title, date: logged?.downloaded_at ?? new Date().toISOString() }, ...items])
      setNotice('Téléchargement lancé.')
    } catch (err) { setNotice(errorText(err, 'Téléchargement impossible.')) }
    finally { downloadLock.current = false; setDownloadId(null) }
  }
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email')).trim().toLowerCase()
    if (supabase) {
      setAuthBusy(true); setError('')
      try {
        const { error } = await supabase.auth.signInWithPassword({ email, password: String(data.get('password')) })
        if (error) setError('Connexion impossible. Vérifiez vos identifiants et l’état de votre compte.')
      } catch { setError('Connexion à Supabase indisponible. Réessayez.') }
      finally { setAuthBusy(false) }
      return
    }
    if (email === 'admin@edustore.demo' && data.get('password') === 'edustore-demo') return switchUser('admin')
    const match = students.find(item => item.email.toLowerCase() === email && item.password === data.get('password') && item.is_active)
    if (match) switchUser(match.id)
    else setError('Identifiants incorrects ou compte suspendu.')
  }
  const searchBox = <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-line bg-white px-3 text-muted focus-within:border-accent dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
    <Search size={18} className="shrink-0"/><input ref={searchRef} aria-label="Rechercher un document" placeholder="Rechercher un document…" value={search} onChange={e => setSearch(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none! dark:text-white"/>{search ? <button aria-label="Effacer la recherche" className="grid min-h-11 w-11 place-items-center" onClick={() => { setSearch(''); searchRef.current?.focus() }}><X size={16}/></button> : <kbd className="hidden rounded border border-line px-1.5 py-0.5 font-sans text-xs sm:block dark:border-slate-700">⌘ K</kbd>}
  </div>
  const theme = <button className="grid size-11 shrink-0 place-items-center rounded-lg border border-line text-muted transition hover:bg-indigo-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" onClick={() => setDark(!dark)} aria-label={dark ? 'Activer le thème clair' : 'Activer le thème sombre'}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>
  const logo = <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-accent text-white shadow-sm"><GraduationCap size={24}/></span><div><div className="font-display text-[21px] leading-6 font-extrabold tracking-[-.06em]">Edu<span className="text-accent dark:text-indigo-300">Store</span></div><div className="text-sm text-muted dark:text-slate-300">Bibliothèque numérique</div></div></div>
  return <div className={dark ? 'dark scheme-dark' : 'scheme-light'}>
    <div className="min-h-dvh bg-canvas text-ink dark:bg-slate-950 dark:text-slate-100">
      {supabase && (sessionUser === undefined || (sessionUser && who !== sessionUser)) ? <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-4 p-5">
        <div className="flex items-center justify-between">{logo}{theme}</div>
        <section className={`${panel} grid gap-3 p-6`}>
          <h1 className="font-display text-2xl font-extrabold">{setupError ? 'Espace indisponible' : 'Chargement de votre espace'}</h1>
          <p role={setupError ? 'alert' : 'status'} className="text-sm text-muted dark:text-slate-300">{setupError || 'Vérification de la session et de vos droits d’accès…'}</p>
          {setupError && <div className="flex flex-wrap gap-2"><button className={primary} onClick={() => { setSetupError(''); setRetry(n => n + 1) }}>Réessayer</button><button className={secondary} onClick={logout}>Se déconnecter</button></div>}
        </section>
      </main> : ((!student && !admin) || (supabase && !sessionUser)) ? <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-4 p-5">
        <div className="flex items-center justify-between">{logo}{theme}</div>
        <form onSubmit={login} className={`${panel} grid gap-4 p-6`}>
          <h1 className="font-display text-3xl font-extrabold">Connexion</h1><p className="text-sm text-muted dark:text-slate-300">{supabase ? 'Connectez-vous avec le compte fourni par votre administration. L’inscription libre n’est pas disponible.' : 'Accédez à votre espace avec un compte de démonstration. L’inscription libre est désactivée.'}</p>
          <label className="grid gap-1.5 text-sm font-semibold">Adresse e-mail<input className={control} type="email" name="email" required autoComplete="username"/></label>
          <label className="grid gap-1.5 text-sm font-semibold">Mot de passe<input className={control} type="password" name="password" required autoComplete="current-password"/></label>
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}<button className={primary} disabled={authBusy}>{authBusy ? 'Connexion…' : 'Se connecter'} <ArrowRight size={17}/></button>
          {!supabase && <div className="flex flex-wrap gap-2"><button type="button" className={secondary} disabled={!students.some(item => item.id === demoStudent && item.is_active)} onClick={() => switchUser(demoStudent)}>Démo étudiant</button><button type="button" className={secondary} onClick={() => switchUser('admin')}>Démo admin</button></div>}
        </form>
      </main> : <>
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-2 border-b border-line bg-white/95 px-4 backdrop-blur md:ml-[240px] md:px-8 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-2 text-sm"><button className={`${secondary} md:hidden`} aria-label="Navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu size={19}/></button><span className="hidden text-muted sm:inline dark:text-slate-300">{admin ? 'Espace admin' : 'Espace étudiant'}</span><ChevronRight size={14} className="hidden text-muted sm:block"/><span className="truncate font-semibold">{admin ? 'Administration' : navigation.find(item => item[0] === view)?.[1]}</span></div>
          <div className="relative flex shrink-0 items-center gap-2 sm:gap-3"><span className="hidden items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 lg:flex dark:bg-indigo-950 dark:text-indigo-200"><span className="size-1.5 rounded-full bg-indigo-500"/> {supabase ? 'Connecté à Supabase' : 'Mode démo'}</span>{theme}<button className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-semibold sm:px-2" aria-label="Menu du compte" aria-expanded={account} onClick={() => setAccount(!account)}><span className="grid size-9 place-items-center rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{name.split(' ').map(word => word[0]).slice(0, 2).join('')}</span><span className="hidden md:inline">{name}</span><ChevronDown size={15}/></button>
            {account && <div className={`${panel} absolute top-13 right-0 grid w-56 gap-1 p-2 shadow-lg`}>{!admin && <button className={secondary} onClick={() => navigate('profile')}>Mon profil</button>}{!supabase && <button className={secondary} onClick={switchDemoRole}>{admin ? 'Quitter l’administration' : 'Ouvrir la démo admin'}</button>}<button className={secondary} onClick={logout}><LogOut size={16}/> Déconnexion</button></div>}
          </div>
        </header>
        <aside className={`${menu ? 'flex' : 'hidden'} fixed inset-y-0 left-0 z-30 w-[240px] flex-col overflow-y-auto border-r border-line bg-white px-4 py-5 shadow-xl md:flex md:shadow-none dark:border-slate-800 dark:bg-slate-900`}>
          <div className="mb-10 flex items-center justify-between px-1">{logo}{menu && <button className="absolute top-[72px] right-2 grid size-11 place-items-center rounded-lg md:hidden" aria-label="Fermer la navigation" onClick={() => setMenu(false)}><X size={19}/></button>}</div>
          <p className="mb-3 px-3 text-xs font-bold tracking-[.15em] text-muted uppercase dark:text-slate-300">{admin ? 'Gestion' : 'Espace étudiant'}</p>
          <nav aria-label="Navigation principale" className="grid gap-1">{(admin ? [['admin', 'Administration', ShieldCheck] as const] : navigation).map(([id, label, Icon]) => <button key={id} aria-current={view === id ? 'page' : undefined} onClick={() => navigate(id)} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold transition ${view === id ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' : 'text-muted hover:bg-canvas dark:text-slate-300 dark:hover:bg-slate-800'}`}><Icon size={18}/>{label}{view === id && <span className="ml-auto size-1.5 rounded-full bg-indigo-500"/>}</button>)}</nav>
          {!supabase && <div className="mt-auto pt-8"><div className="rounded-xl border border-indigo-100 bg-[#f4f3ff] p-3.5 dark:border-indigo-900 dark:bg-indigo-950"><div className="mb-2 flex items-center gap-2 text-sm font-bold text-indigo-900 dark:text-indigo-200"><Sparkles size={16}/> Mode démonstration</div><p className="text-sm leading-relaxed text-muted dark:text-slate-300">Données fictives, modifications limitées à cette session.</p></div><button className="mt-3 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-muted hover:bg-canvas dark:text-slate-300 dark:hover:bg-slate-800" onClick={switchDemoRole}><ShieldCheck size={18}/>{admin ? 'Espace étudiant' : 'Démo administration'}<ChevronRight size={15} className="ml-auto"/></button></div>}
        </aside>
        {menu && <button className="fixed inset-0 z-20 bg-slate-900/40 md:hidden" aria-label="Fermer la navigation" onClick={() => setMenu(false)}/>}
        <main className="md:ml-[240px]"><div key={view} className="mx-auto max-w-[1450px] animate-enter px-4 py-6 sm:px-7 md:px-8">
          {admin ? <Admin {...{docs, setDocs, students, setStudents, subjects, setSubjects, editor, setEditor, setNotice}} onPreview={setPreview}/> : <>
          {view === 'catalog' && <>
            <section className="relative isolate overflow-hidden rounded-2xl bg-[#32318a] px-6 py-7 text-white shadow-sm sm:px-8 lg:min-h-[242px] lg:px-9 lg:py-8">
              <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#29275e] via-[#36338b] to-[#4d45b1]"/><div className="absolute inset-y-0 right-0 -z-10 hidden w-[48%] sm:block"><Illustration/></div>
              <div className="max-w-[55ch] sm:max-w-[52%]"><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-200/40 bg-indigo-200/15 px-3 py-1.5 text-xs font-semibold text-white"><Sparkles size={13}/> VOTRE ESPACE DE RÉVISION</div>
                <h1 className="font-display text-3xl leading-tight font-extrabold tracking-[-.04em] lg:text-[42px]">Bonjour, {name.split(' ')[0]} !</h1>
                <p className="mt-2 mb-5 text-sm leading-relaxed text-indigo-100 lg:text-base">Retrouvez vos cours, examens et exercices corrigés au même endroit pour préparer votre réussite.</p>
                <button className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-indigo-900 transition hover:bg-indigo-100" onClick={() => { catalogueRef.current?.scrollIntoView({ block: 'start' }); searchRef.current?.focus({ preventScroll: true }) }}>Explorer le catalogue <ArrowRight size={16}/></button>
              </div>
            </section>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">{[
              { label: 'Documents disponibles', n: available.length, icon: LibraryBig, tone: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' },
              { label: 'Ajouts cette semaine', n: recent.length, icon: Clock3, tone: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200' },
              { label: 'Documents favoris', n: activeFavorites.length, icon: Bookmark, tone: 'bg-orange-50 text-orange-900 dark:bg-orange-950 dark:text-orange-200' },
            ].map(({ label, n, icon: Icon, tone }) => <div key={label} className={`${panel} flex items-center gap-3.5 p-3.5 sm:p-4`}><span className={`grid size-11 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={20}/></span><div><div className="font-display text-[23px] leading-tight font-extrabold">{num(n)}</div><div className="text-sm font-medium text-muted dark:text-slate-300">{label}</div></div></div>)}</div>
          </>}
          {(view === 'catalog' || view === 'favorites') && <section ref={catalogueRef} className={`${view === 'catalog' ? 'mt-7' : ''} scroll-mt-24`}>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><h2 className="font-display text-[26px] font-extrabold tracking-[-.04em]">{view === 'catalog' ? 'Catalogue de ressources' : 'Mes favoris'}</h2><p className="mt-1 text-sm text-muted dark:text-slate-300">{view === 'catalog' ? 'Trouvez les bons documents pour avancer dans vos études.' : 'Retrouvez les ressources que vous avez sauvegardées.'}</p></div><span className="text-sm font-medium text-muted dark:text-slate-300">{results.length} document{results.length !== 1 ? 's' : ''}</span></div>
            <div className="flex flex-wrap gap-2.5">{searchBox}<button className={secondary} onClick={() => { setDraft(filters); setFilterOpen(true) }}><SlidersHorizontal size={17}/> Filtres{filterCount ? ` (${filterCount})` : ''}</button><label className={`${secondary} relative pl-3 pr-2`}><ArrowDownWideNarrow size={17}/><select aria-label="Trier les documents" value={sort} onChange={e => setSort(e.target.value)} className="min-h-11 bg-transparent pr-2"><option value="recent">Plus récents</option><option value="popular">Plus téléchargés</option></select></label></div>
            <div className="mt-3 mb-4 flex flex-wrap gap-1.5" aria-label="Types de documents">{(['', ...kinds] as const).map(item => <button aria-pressed={kind === item} key={item} onClick={() => setKind(item)} className={`min-h-11 rounded-lg px-3.5 text-sm font-semibold ${kind === item ? 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200' : 'text-muted hover:bg-indigo-50 dark:text-slate-300 dark:hover:bg-slate-800'}`}>{item ? `${item}${item === 'Cours' ? '' : 's'}` : 'Tous les documents'}</button>)}</div>
            {results.length ? <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">{results.map(doc => {
              const subject = subjectOf(doc), Icon = tones[doc.type].icon
              return <article key={doc.id} className={`${panel} flex min-w-0 flex-col p-4 transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md`}>
                <div className="mb-3 flex items-center justify-between gap-2"><div className="flex items-center gap-2.5"><span className={`grid size-10 place-items-center rounded-lg ${tones[doc.type].css}`}><Icon size={19}/></span><KindBadge kind={doc.type}/></div><button aria-label={saved.includes(doc.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={saved.includes(doc.id)} onClick={() => toggleFavorite(doc)} className="grid size-11 place-items-center rounded-lg text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950"><Bookmark size={18} fill={saved.includes(doc.id) ? 'currentColor' : 'none'}/></button></div>
                <h3 className="font-display leading-snug font-extrabold">{doc.title}</h3><p className="mt-1 text-sm text-muted dark:text-slate-300">{subject?.name ?? 'Sans matière'}{subject ? ` · ${subject.niveau}` : ''}</p>
                <div className="mt-3 mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted dark:text-slate-300"><span className="inline-flex items-center gap-1.5"><CalendarDays size={14}/>{dateLabel(doc.created_at)}</span><span className="inline-flex items-center gap-1.5"><FileText size={14}/>{sizeLabel(doc.file_size)}</span><span aria-label={`${doc.downloads_count} téléchargements`} className="inline-flex items-center gap-1.5"><ArrowDownToLine size={14}/>{num(doc.downloads_count)}</span></div>
                <div className="mt-auto grid grid-cols-[1fr_auto] gap-2 border-t border-line pt-3 dark:border-slate-700"><button className={secondary} onClick={() => setPreview(doc)}><Eye size={16}/> Aperçu</button><button className={primary} disabled={downloadId !== null} aria-label={downloadId === doc.id ? 'Téléchargement en cours' : `Télécharger : ${doc.title}`} title="Télécharger" onClick={() => download(doc)}><ArrowDownToLine size={17}/></button></div>
              </article>
            })}</div> : <div className={`${panel} grid justify-items-center gap-3 p-8 text-center`}><Search size={25}/><h3 className="font-bold">Aucun document trouvé</h3><p className="text-sm text-muted dark:text-slate-300">Modifiez votre recherche ou revenez au catalogue.</p><button className={secondary} onClick={() => navigate(view === 'favorites' ? 'catalog' : view)}>{view === 'favorites' ? 'Voir le catalogue' : 'Réinitialiser les filtres'}</button></div>}
          </section>}
          {view === 'history' && <section><h1 className="mb-4 font-display text-3xl font-extrabold">Historique des téléchargements</h1><div className={`${panel} divide-y divide-line p-4 dark:divide-slate-700`}>{logs.filter(log => log.user === who).length ? logs.filter(log => log.user === who).map(log => <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-semibold">{log.title}</p><p className="text-sm text-muted dark:text-slate-300">{dateLabel(log.date)}</p></div>{available.some(doc => doc.id === log.doc) && <button className={secondary} disabled={downloadId !== null} onClick={() => download(available.find(doc => doc.id === log.doc)!)}><ArrowDownToLine size={16}/> Télécharger</button>}</div>) : <p className="p-4 text-sm">{supabase ? 'Vos téléchargements apparaîtront ici.' : 'Vos téléchargements de cette session apparaîtront ici.'}</p>}</div></section>}
          {view === 'profile' && student && <section className="max-w-xl"><h1 className="mb-4 font-display text-3xl font-extrabold">Mon profil</h1><div className={`${panel} mb-4 p-5`}><p className="font-bold">{student.full_name}</p><p className="mt-1 text-sm text-muted dark:text-slate-300">{student.email} · {student.student_code} · {student.filiere} / {student.niveau}</p></div>
            <form className={`${panel} grid gap-3 p-5`} onSubmit={async event => {
              event.preventDefault(); const form = event.currentTarget, data = new FormData(form)
              if (supabase) {
                if (data.get('next') !== data.get('confirm')) { setError('Les deux nouveaux mots de passe doivent être identiques.'); return }
                setAuthBusy(true); setError('')
                try { await changePassword(student.email, String(data.get('old')), String(data.get('next'))); setNotice('Mot de passe modifié.'); form.reset() }
                catch (err) { setError(errorText(err, 'Impossible de modifier le mot de passe.')) }
                finally { setAuthBusy(false) }
                return
              }
              if (data.get('old') !== student.password || data.get('next') !== data.get('confirm')) { setError('Vérifiez le mot de passe actuel et la confirmation.'); return }
              setStudents(items => items.map(item => item.id === student.id ? { ...item, password: String(data.get('next')) } : item)); setError(''); setNotice('Mot de passe de démo modifié.'); form.reset()
            }}><h2 className="font-bold">Modifier mon mot de passe</h2>{[['old', 'Mot de passe actuel'], ['next', 'Nouveau mot de passe'], ['confirm', 'Confirmer le nouveau mot de passe']].map(([id, label]) => <label key={id} className="grid gap-1.5 text-sm font-semibold">{label}<input className={control} type="password" name={id} autoComplete={id === 'old' ? 'current-password' : 'new-password'} minLength={id === 'old' ? undefined : 8} required/></label>)}{error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}<button className={primary} disabled={authBusy}>{authBusy ? 'Enregistrement…' : 'Enregistrer'}</button></form>
          </section>}
          </>}
        </div></main>
      </>}
      {notice && <div role="status" className="fixed right-4 bottom-4 z-40 max-w-[calc(100%-2rem)] rounded-xl bg-slate-950 px-4 py-3 text-sm font-medium text-white shadow-lg dark:bg-indigo-200 dark:text-indigo-950">{notice}</div>}
      {preview && (!supabase || (sessionUser && sessionUser === who)) && <Preview doc={preview} close={() => setPreview(null)} downloading={downloadId !== null} download={() => download(preview)}/>}
      {filterOpen && <Modal title="Filtres du catalogue" close={() => setFilterOpen(false)}>
        <div className="grid gap-3 sm:grid-cols-2">{([
          ['filiere', 'Filière', [...new Set(subjects.map(subject => subject.filiere))].map(value => [value, value])],
          ['niveau', 'Semestre / niveau', [...new Set(subjects.map(subject => subject.niveau))].map(value => [value, value])],
          ['category', 'Matière', subjects.map(subject => [subject.id, `${subject.name} (${subject.niveau})`])],
          ['year', 'Année universitaire', [...new Set([academicYear, ...available.map(doc => doc.academic_year)])].map(value => [value, value])],
        ] as const).map(([field, label, options]) => <label key={field} className="grid min-w-0 gap-1.5 text-sm font-semibold">{label}<select className={control} value={draft[field]} onChange={event => setDraft({ ...draft, [field]: event.target.value })}><option value="">Tous</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>)}</div>
        <div className="mt-5 flex flex-wrap justify-end gap-2"><button className={secondary} onClick={() => setDraft(emptyFilters)}>Réinitialiser</button><button className={primary} onClick={() => { setFilters(draft); setFilterOpen(false) }}>Appliquer</button></div>
      </Modal>}
    </div>
  </div>
}
