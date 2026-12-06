/** Shallow display-only scan, not a sandbox: the parsed definition and registry roster own what mounts. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { COMPOSITION_FILE } from './paths.ts'
import { listFiles } from './provenance.ts'

export type CodeExecution = 'none' | 'inline' | 'local'

export interface CompositionProfile {
  plugins: string[]
  relativeNames: string[]
  inlineExpressions: number
  codeFiles: string[]
  codeExecution: CodeExecution
  rows: number
}

const CODE_FILE_RE = /\.(?:mjs|cjs|js)$/

function unquote(value: string): string {
  const trimmed = value.trim()
  if ((trimmed.startsWith("'") && trimmed.endsWith("'")) || (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

export function profileComposition(text: string, codeFiles: readonly string[]): CompositionProfile {
  const plugins: string[] = []
  const relativeNames: string[] = []
  let inlineExpressions = 0
  let rows = 0
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+#.*$/, '')
    if (line.includes('!!js')) inlineExpressions += 1
    const match = /^\s*-?\s*name:\s*(.+?)\s*$/.exec(line)
    if (match === null) continue
    rows += 1
    const name = unquote(match[1])
    if (name === '' || name === 'cordis:group') continue
    if (name.startsWith('.')) relativeNames.push(name)
    else plugins.push(name)
  }
  const localCode = codeFiles.filter((rel) => CODE_FILE_RE.test(rel))
  const codeExecution: CodeExecution = localCode.length > 0 || relativeNames.length > 0
    ? 'local'
    : inlineExpressions > 0 ? 'inline' : 'none'
  return {
    plugins: [...new Set(plugins)],
    relativeNames: [...new Set(relativeNames)],
    inlineExpressions,
    codeFiles: localCode,
    codeExecution,
    rows,
  }
}

export function profilePresetDir(dir: string): CompositionProfile {
  let text = ''
  try {
    text = readFileSync(join(dir, COMPOSITION_FILE), 'utf8')
  } catch {
    text = ''
  }
  return profileComposition(text, listFiles(dir))
}

export function needsConfirmation(profile: CompositionProfile): boolean {
  return profile.codeExecution !== 'none'
}
