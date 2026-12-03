import fs from 'node:fs'
import { createHash } from 'node:crypto'

fs.rmSync('dist', { recursive: true, force: true })
fs.mkdirSync('dist/data', { recursive: true })

const files = 'index.html app.js style.css logo.svg favicon.svg favicon.ico apple-touch-icon.png icon-192.png icon-512.png manifest.json'.split(' ')
for (const f of files) fs.copyFileSync('public/' + f, 'dist/' + f)

const rawQ = JSON.parse(fs.readFileSync('public/data/questions.json', 'utf8'))
const keyMap = { a: 0, b: 1, c: 2 }

const questions = rawQ.map((q, idx) => ({
  id: idx,
  code: q.id || `Q-${idx + 1}`,
  topic: Number(q.topic) || 1,
  text: q.question || q.text || '',
  options: Array.isArray(q.options) ? q.options.map(o => (typeof o === 'string' ? o : o.text)) : [],
  answer: typeof q.answer === 'number' ? q.answer : (keyMap[String(q.correct_key || '').toLowerCase()] ?? 0),
  explanation: q.explanation || ''
}))

const rawT = JSON.parse(fs.readFileSync('public/data/temario.json', 'utf8'))
const clean = s => String(s ?? '').replace(/\*\*/g, '')

function formatTables(val) {
  if (!val) return 'Sin tablas resumen en este tema.'
  if (typeof val === 'string') return clean(val)
  if (Array.isArray(val)) {
    if (!val.length) return 'Sin tablas resumen en este tema.'
    return val.map(item => {
      if (typeof item === 'string') return clean(item)
      if (item && typeof item === 'object') {
        const head = item.titulo || item.title || item.nombre || ''
        const rows = item.filas || item.rows || item.items || item.datos
        let out = head ? `=== ${clean(head)} ===\n` : ''
        if (Array.isArray(item.columnas)) out += item.columnas.map(clean).join(' | ') + '\n'
        if (Array.isArray(rows)) {
          out += rows.map(r => Array.isArray(r) ? r.map(clean).join(' | ') : typeof r === 'object' ? Object.values(r).map(clean).join(' | ') : clean(r)).join('\n')
        } else {
          out += Object.entries(item).filter(([k]) => !['titulo','title','nombre'].includes(k)).map(([k, v]) => `${clean(k)}: ${clean(v)}`).join('\n')
        }
        return out.trim()
      }
      return ''
    }).filter(Boolean).join('\n\n')
  }
  return clean(JSON.stringify(val, null, 2))
}

const temario = rawT.map((t, i) => {
  const puntos = Array.isArray(t.puntos_clave) ? t.puntos_clave.map(x => '• ' + clean(x)).join('\n\n') : clean(t.body || '')
  const trampas = Array.isArray(t.trampas_examen) && t.trampas_examen.length
    ? '\n\n--- TRAMPAS DE EXAMEN ---\n\n' + t.trampas_examen.map(x => '⚠ ' + clean(x)).join('\n\n')
    : ''
  return {
    title: t.topic_title || t.title || `Tema ${i + 1}`,
    body: (puntos + trampas).trim() || 'Sin contenido',
    table: formatTables(t.tablas_resumen || t.table)
  }
})

for (const [name, data] of Object.entries({ questions, temario })) {
  const f = 'data/' + name + '.json'
  files.push(f)
  fs.writeFileSync('dist/' + f, JSON.stringify(data))
}

const sw = fs.readFileSync('public/sw.js', 'utf8')
const hash = createHash('sha256').update(sw)
for (const f of files) hash.update(fs.readFileSync('dist/' + f))
fs.writeFileSync(
  'dist/sw.js',
  sw.replace('__VERSION__', hash.digest('hex')).replace('__FILES__', JSON.stringify(['./', ...files]))
)
console.log(`LISTO: ${questions.length} preguntas y ${temario.length} temas empaquetados.`)
