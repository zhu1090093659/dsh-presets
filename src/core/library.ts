/** Downloaded presets stay inert until declared; enablement is process state, never filesystem state. */
import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { isPresetId, libraryRoot } from './paths.ts'
import { isDirectory, verifyProvenance, type ProvenanceReport } from './provenance.ts'

export type PresetOperationCode =
  | 'invalid-id'
  | 'not-installed'
  | 'not-managed'
  | 'write'

export class PresetOperationError extends Error {
  readonly code: PresetOperationCode
  constructor(code: PresetOperationCode, message: string) {
    super(message)
    this.code = code
  }
}

export interface PresetStateRow {
  id: string
  installed: boolean
  enabled: boolean
  managed: boolean
  assetVersion?: string
  installedAt?: string
  integrity: 'valid' | 'modified' | 'missing' | 'none'
  dir: string
}

export function scanPresetIds(root: string): string[] {
  let entries
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && isPresetId(entry.name))
    .map((entry) => entry.name)
    .sort()
}

export function readPresetState(dshHome: string, id: string, declared: ReadonlySet<string>): PresetStateRow {
  const dir = libraryDirOf(dshHome, id)
  const installed = isDirectory(dir)
  const report: ProvenanceReport = installed
    ? verifyProvenance(dir, id)
    : { state: 'missing', provenance: null, mismatches: [], missing: [], extra: [] }
  const provenance = report.provenance
  return {
    id,
    installed,
    enabled: installed && declared.has(id),
    managed: provenance !== null,
    ...(provenance?.assetVersion === undefined ? {} : { assetVersion: provenance.assetVersion }),
    ...(provenance?.installedAt === undefined ? {} : { installedAt: provenance.installedAt }),
    integrity: installed ? report.state : 'none',
    dir,
  }
}

export function listPresetStates(dshHome: string, declared: ReadonlySet<string>): PresetStateRow[] {
  return scanPresetIds(libraryRoot(dshHome)).map((id) => readPresetState(dshHome, id, declared))
}

export function libraryDirOf(dshHome: string, id: string): string {
  return join(libraryRoot(dshHome), id)
}

export function uninstallPreset(dshHome: string, id: string): void {
  if (!isPresetId(id)) throw new PresetOperationError('invalid-id', `invalid preset id: ${String(id)}`)
  const dir = libraryDirOf(dshHome, id)
  if (!isDirectory(dir)) return
  if (!verifyProvenance(dir, id).provenance) {
    throw new PresetOperationError('not-managed', `preset was not installed from the Workshop: ${id}`)
  }
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 })
  } catch (err) {
    throw new PresetOperationError('write', err instanceof Error ? err.message : String(err))
  }
}
