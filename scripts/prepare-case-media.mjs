import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

import { dentistryCase } from '../src/data/dentistryCase.js'

// The Alex call recording is private client media: it stays out of Git (*.mp3 is ignored).
// It reaches the build only from a local, verified file — never from a previous deployment,
// so a release can never depend on what an earlier release happened to serve.
//   1. public/assets/cases/alex-voice-operator.mp3, copied into dist by Vite, or
//   2. CASE_MEDIA_SOURCE=<absolute path to the verified MP3> for clean checkouts.
// Without either the build fails, unless CASE_MEDIA_OPTIONAL=1 (CI / test builds only).
const root = resolve(import.meta.dirname, '..')
const asset = resolve(root, 'dist', dentistryCase.audio.slice(1))
const expectedBytes = 3997100
const expectedSha256 = '60b3ad69cd319e751b57d23dfa5922ecf7587ff63dbb99058121a8ef531eb32d'

function verify(content, origin) {
  const hash = createHash('sha256').update(content).digest('hex')
  if (content.length !== expectedBytes || hash !== expectedSha256) {
    throw new Error(`Alex audio integrity check failed for ${origin}.`)
  }
}

const readOptional = path => readFile(path).catch(error => {
  if (error.code === 'ENOENT') return null
  throw error
})

let content = await readOptional(asset)
let origin = 'local public/ build input'
if (!content && process.env.CASE_MEDIA_SOURCE) {
  origin = 'CASE_MEDIA_SOURCE'
  content = await readOptional(resolve(process.env.CASE_MEDIA_SOURCE))
  if (!content) throw new Error('CASE_MEDIA_SOURCE does not point to an existing file.')
  verify(content, origin)
  await mkdir(dirname(asset), { recursive: true })
  await copyFile(resolve(process.env.CASE_MEDIA_SOURCE), asset)
}
if (!content) {
  if (process.env.CASE_MEDIA_OPTIONAL === '1') {
    console.warn('WARNING: Alex audio is missing; CASE_MEDIA_OPTIONAL=1, the build must not be deployed.')
    process.exit(0)
  }
  throw new Error(`Alex audio is missing: put the verified file at public${dentistryCase.audio} or set CASE_MEDIA_SOURCE.`)
}
verify(content, origin)
console.log(`Verified Alex audio from ${origin} (${content.length} bytes, SHA-256 ${expectedSha256})`)
