/** Cross-package storage contract: the market installer writes here and the preset center reads here. */
import { join } from 'node:path'

export const LIBRARY_DIR = 'agent-presets'

export const PROVENANCE_FILENAME = 'dsh-market.provenance.json'

export const COMPOSITION_FILE = 'agent.cordis.yml'

export const METADATA_FILE = 'preset.yml'

export const PRESET_ID_RE = /^[a-z0-9][a-z0-9-]*$/

export function isPresetId(id: unknown): id is string {
  return typeof id === 'string' && PRESET_ID_RE.test(id)
}

export function libraryRoot(dshHome: string): string {
  return join(dshHome, LIBRARY_DIR)
}
