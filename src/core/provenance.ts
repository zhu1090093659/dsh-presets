/** Unreadable or malformed provenance is treated as missing, never trusted. */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { PROVENANCE_FILENAME } from './paths.ts'

export const MARKET_ORIGIN = 'https://dsh-market.com'

export interface PresetProvenance {
  version: number
  source: string
  id: string
  installedAt: string
  assetVersion?: string
  files: Record<string, string>
}

export type ProvenanceState = 'valid' | 'modified' | 'missing'

export interface ProvenanceReport {
  state: ProvenanceState
  provenance: PresetProvenance | null
  mismatches: string[]
  missing: string[]
  extra: string[]
}

function sha256Hex(abs: string): string | null {
  try {
    return createHash('sha256').update(readFileSync(abs)).digest('hex')
  } catch {
    return null
  }
}

export function listFiles(dir: string, base = ''): string[] {
  const out: string[] = []
  let entries
  try {
    entries = readdirSync(join(dir, base), { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (entry.name.startsWith('.')) continue
    const rel = base === '' ? entry.name : base + '/' + entry.name
    if (entry.isDirectory()) out.push(...listFiles(dir, rel))
    else out.push(rel)
  }
  return out
}

export function readProvenance(dir: string, id: string): PresetProvenance | null {
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(join(dir, PROVENANCE_FILENAME), 'utf8'))
  } catch {
    return null
  }
  if (typeof raw !== 'object' || raw === null) return null
  const record = raw as Record<string, unknown>
  if (record.version !== 1) return null
  if (record.source !== MARKET_ORIGIN) return null
  if (record.id !== id) return null
  const files = record.files
  if (typeof files !== 'object' || files === null) return null
  const hashes: Record<string, string> = {}
  for (const [rel, hash] of Object.entries(files as Record<string, unknown>)) {
    if (
      rel === ''
      || rel.startsWith('/')
      || rel.includes('\\')
      || rel.split('/').some((seg) => seg === '' || seg === '.' || seg === '..')
    ) return null
    if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) return null
    hashes[rel] = hash
  }
  const installedAt = typeof record.installedAt === 'string' ? record.installedAt : ''
  const assetVersion = typeof record.assetVersion === 'string' ? record.assetVersion : undefined
  return { version: 1, source: MARKET_ORIGIN, id, installedAt, ...(assetVersion === undefined ? {} : { assetVersion }), files: hashes }
}

export function verifyProvenance(dir: string, id: string): ProvenanceReport {
  const provenance = readProvenance(dir, id)
  if (provenance === null) return { state: 'missing', provenance: null, mismatches: [], missing: [], extra: [] }
  const mismatches: string[] = []
  const missing: string[] = []
  for (const [rel, expected] of Object.entries(provenance.files)) {
    const actual = sha256Hex(join(dir, ...rel.split('/')))
    if (actual === null) missing.push(rel)
    else if (actual !== expected) mismatches.push(rel)
  }
  const extra = listFiles(dir).filter((rel) => rel !== PROVENANCE_FILENAME && provenance.files[rel] === undefined)
  const state: ProvenanceState = mismatches.length === 0 && missing.length === 0 && extra.length === 0 ? 'valid' : 'modified'
  return { state, provenance, mismatches, missing, extra }
}

export function isDirectory(dir: string): boolean {
  try {
    return statSync(dir).isDirectory()
  } catch {
    return false
  }
}
