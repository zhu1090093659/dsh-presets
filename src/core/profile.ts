/** Shallow display-only scan, not a sandbox: the parsed definition and registry roster own what mounts. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { COMPOSITION_FILE } from './paths.ts'
import { listFiles } from './provenance.ts'
import { readCordisYaml } from './yaml.ts'

export type CodeExecution = 'none' | 'inline' | 'local'

export interface CompositionProfile {
  plugins: string[]
  relativeNames: string[]
  inlineExpressions: number
  codeFiles: string[]
  codeExecution: CodeExecution
  rows: number
}

const CODE_FILE_RE = /\.(?:mjs|cjs|js|mts|cts|ts|node)$/i

function isLocalOrUrlSpecifier(name: string): boolean {
  return name.startsWith('.')
    || name.startsWith('/')
    || name.startsWith('\\')
    || /^[a-zA-Z]:[\\/]/.test(name)
    || /^(?:file|data|http|https):/i.test(name)
}

function collectYamlRowNames(value: unknown, plugins: string[], relativeNames: string[]): number {
  if (!Array.isArray(value)) return 0
  let count = 0
  for (const item of value) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue
    const row = item as Record<string, unknown>
    if (typeof row['name'] === 'string') {
      count += 1
      const name = row['name'].trim()
      if (name !== '' && name !== 'cordis:group') {
        if (isLocalOrUrlSpecifier(name)) relativeNames.push(name)
        else plugins.push(name)
      }
    }
    if (row['group'] === true && Array.isArray(row['config'])) {
      count += collectYamlRowNames(row['config'], plugins, relativeNames)
    }
  }
  return count
}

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
    if (rawLine.includes('!!js')) inlineExpressions += 1
  }
  let parsedOk = false
  if (text.trim() !== '') {
    try {
      const parsed = readCordisYaml(text)
      if (Array.isArray(parsed)) {
        rows = collectYamlRowNames(parsed, plugins, relativeNames)
        parsedOk = true
      }
    } catch {
      parsedOk = false
    }
  }
  for (const rawLine of text.split(/\r?\n/)) {
    if (parsedOk && !rawLine.includes('{')) continue
    const line = rawLine.replace(/\s+#.*$/, '')
    const flowMatches = line.matchAll(/\bname\s*:\s*("(?:\\.|[^"])*"|'(?:''|[^'])*'|[^,}\]]+)/g)
    for (const match of flowMatches) {
      rows += 1
      const name = unquote(match[1] ?? '')
      if (name === '' || name === 'cordis:group') continue
      if (isLocalOrUrlSpecifier(name)) relativeNames.push(name)
      else plugins.push(name)
    }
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
