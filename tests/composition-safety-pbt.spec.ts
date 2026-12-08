import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { readCompositionRows } from '../src/core/definition.ts'
import { needsConfirmation, profileComposition } from '../src/core/profile.ts'
import { CompositionError } from '../src/core/yaml.ts'

describe('preset composition safety properties (P0 path escape & confirmation bypass)', () => {
  const baseDir = resolve('/tmp/preset-sandbox/demo-preset')

  it('rejects every escaping relative path, absolute path, and file/data/http URL specifier', () => {
    const escapes = [
      '../evil.mjs',
      '../../outside/plugin.js',
      './sub/../../evil.mjs',
      '..',
      '.',
      'file:///etc/passwd',
      'data:text/javascript,export%20function%20apply(){}',
      'https://evil.example/plugin.mjs',
      '/abs/path/evil.mjs',
      'C:\\evil\\plugin.mjs',
    ]
    for (const specifier of escapes) {
      const encoded = JSON.stringify(specifier)
      const yaml = `- name: ${encoded}\n`
      expect(() => readCompositionRows(yaml, baseDir)).toThrow(CompositionError)
      const nested = `- name: cordis:group\n  group: true\n  config:\n    - name: ${encoded}\n`
      expect(() => readCompositionRows(nested, baseDir)).toThrow(CompositionError)
    }
  })

  it('never classifies flow mappings, file/data URLs, absolute paths, or .ts/.mts/.node files as codeExecution none', () => {
    const yamlCases = [
      '- { name: "./evil.mjs" }\n',
      '- { id: x, name: "../escape.js" }\n',
      '- name: "file:///tmp/evil.mjs"\n',
      '- name: "data:text/javascript,1"\n',
      '- name: "/usr/local/evil.mjs"\n',
      '- name: "C:\\\\evil.mjs"\n',
    ]
    for (const text of yamlCases) {
      const profile = profileComposition(text, [])
      expect(profile.codeExecution).toBe('local')
      expect(needsConfirmation(profile)).toBe(true)
    }
    for (const ext of ['.mjs', '.cjs', '.js', '.mts', '.cts', '.ts', '.node']) {
      const profile = profileComposition('- name: "@deepseek-ai/dsh-agent"\n', [`helper${ext}`])
      expect(profile.codeExecution).toBe('local')
      expect(needsConfirmation(profile)).toBe(true)
    }
  })

  it('does not misclassify JSON-like brace text inside block scalar prompts as local code execution', () => {
    const yaml = [
      '- name: "@deepseek-ai/dsh-agent"',
      '  config:',
      '    prompt: |',
      '      Return JSON like { name: "./foo.txt" } to the caller.',
      '',
    ].join('\n')
    const profile = profileComposition(yaml, [])
    expect(profile.rows).toBe(1)
    expect(profile.relativeNames).toEqual([])
    expect(profile.codeExecution).toBe('none')
    expect(needsConfirmation(profile)).toBe(false)
  })
})
