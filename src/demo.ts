export const kinds = ['Cours', 'Examen', 'Exercice'] as const
export type Kind = typeof kinds[number]
export type Category = { id: string; name: string; filiere: string; niveau: string }
export type Resource = { id: string; title: string; description: string; type: Kind; category_id: string; academic_year: string; file_size: number; downloads_count: number; created_at: string; visible: boolean; file?: File; file_url?: string; file_name?: string }
export type Person = { id: string; full_name: string; email: string; student_code: string; filiere: string; niveau: string; is_active: boolean; password?: string }
export const demoStudent = 'student-1'
const now = new Date()
const start = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1
export const academicYear = `${start}–${start + 1}`
const dateAt = (days: number) => new Date(now.getTime() - days * 86400000).toISOString()
export const categories: Category[] = [
  { id: 'alg', name: 'Algorithmique', filiere: 'Informatique', niveau: 'S3' },
  { id: 'ana', name: 'Analyse', filiere: 'Mathématiques', niveau: 'S3' },
  { id: 'sql', name: 'Bases de données', filiere: 'Informatique', niveau: 'S4' },
  { id: 'res', name: 'Réseaux', filiere: 'Informatique', niveau: 'S4' },
  { id: 'phy', name: 'Mécanique', filiere: 'Physique', niveau: 'S2' },
  { id: 'stat', name: 'Probabilités', filiere: 'Mathématiques', niveau: 'S4' },
]
const seeds: [string, Kind, string, number, number, number, string][] = [
  ['Structures de données & algorithmes', 'Cours', 'alg', 2.4, 128, 2, 'Listes, piles, files et arbres : les structures essentielles et leurs applications.'],
  ['Analyse II — Examen final corrigé', 'Examen', 'ana', 1.8, 96, 4, 'Un sujet corrigé pour réviser les séries numériques et les intégrales impropres.'],
  ['SQL — Requêtes et jointures', 'Exercice', 'sql', 1.2, 74, 5, 'Des exercices progressifs et corrigés pour pratiquer les requêtes SQL.'],
  ['Introduction aux réseaux', 'Cours', 'res', 3.1, 58, 14, 'Du modèle OSI à TCP/IP : les bases pour comprendre les échanges sur un réseau.'],
  ['Mécanique du point — Session 1', 'Examen', 'phy', 1.6, 42, 19, 'Sujet et correction détaillée sur la cinématique et la dynamique du point.'],
  ['Variables aléatoires — TD corrigé', 'Exercice', 'stat', 2.0, 64, 22, 'Applications corrigées des lois usuelles et du calcul d’espérance.'],
  ['Algorithmes de tri — TD corrigé', 'Exercice', 'alg', 1.1, 53, 33, 'Comparer des tris classiques et analyser leur complexité.'],
  ['Modélisation relationnelle', 'Cours', 'sql', 2.9, 82, 41, 'Construire un schéma relationnel et appliquer les formes normales.'],
  ['Probabilités — Examen de synthèse', 'Examen', 'stat', 1.5, 49, 48, 'Un sujet de révision sur les probabilités conditionnelles et les lois usuelles.'],
]
export const resources: Resource[] = seeds.map(([title, type, category_id, size, downloads_count, days, description], i) => ({
  id: `doc-${i}`, title, type, category_id, academic_year: i > 6 ? `${start - 1}–${start}` : academicYear, file_size: Math.round(size * 1e6), downloads_count, created_at: dateAt(days), description, visible: true,
}))
export const people: Person[] = [
  ['Amine Benali', 'amine@edustore.demo', 'INF24017', 'Informatique', 'S3'],
  ['Lina El Mansouri', 'lina@edustore.demo', 'MAT24026', 'Mathématiques', 'S3'],
  ['Yasmine Idrissi', 'yasmine@edustore.demo', 'PHY25012', 'Physique', 'S2'],
  ['Adam Amrani', 'adam@edustore.demo', 'INF24031', 'Informatique', 'S4'],
].map(([full_name, email, student_code, filiere, niveau], i) => ({ id: `student-${i + 1}`, full_name, email, student_code, filiere, niveau, is_active: i !== 3, password: 'edustore-demo' }))
export const dateLabel = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
export const sizeLabel = (size: number) => size >= 1e6 ? `${(size / 1e6).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(size / 1000))} Ko`
export const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function samplePdf(doc: Resource) {
  const text = (value: string) => normalize(value).replace(/[^\x20-\x7e]/g, ' ').replace(/[()\\]/g, '\\$&')
  const stream = `BT /F1 20 Tf 48 750 Td (EduStore / Document de demonstration) Tj /F1 13 Tf 0 -40 Td (${text(doc.title)}) Tj 0 -24 Td (${text(`${doc.type} - ${doc.academic_year}`)}) Tj 0 -40 Td (Exemple fictif : ce PDF ne contient pas un cours complet.) Tj ET`
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`]
  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => { const offset = pdf.length; pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; return offset })
  const xref = pdf.length
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Blob([pdf], { type: 'application/pdf' })
}
