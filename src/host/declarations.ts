/** A declaration owns the registry disposer; dropping it unmounts rows while installed bytes stay on disk. */
import type { AgentPresetRegistry, PresetDefinition } from '@deepseek-ai/dsh-agent-preset-registry'

export type PresetRegistry = Pick<AgentPresetRegistry, 'register' | 'list' | 'defaultId'>

export type DeclarationFailure = 'unavailable' | 'shadowed' | 'invalid'

export class DeclarationError extends Error {
  readonly code: DeclarationFailure
  constructor(code: DeclarationFailure, message: string) {
    super(message)
    this.code = code
    this.name = 'DeclarationError'
  }
}

const DUPLICATE_RE = /duplicate agent preset/i

export class PresetDeclarations {
  private readonly live = new Map<string, () => Promise<void>>()
  private readonly pending = new Map<string, Promise<void>>()
  private readonly registry: () => PresetRegistry | undefined

  constructor(registry: () => PresetRegistry | undefined) {
    this.registry = registry
  }

  declared(): ReadonlySet<string> {
    return new Set(this.live.keys())
  }

  has(id: string): boolean {
    return this.live.has(id)
  }

  async declare(definition: PresetDefinition): Promise<void> {
    const registry = this.registry()
    if (registry === undefined) {
      throw new DeclarationError('unavailable', 'the agent-preset registry is unavailable')
    }
    if (this.live.has(definition.id)) return
    const inflight = this.pending.get(definition.id)
    if (inflight !== undefined) return inflight
    const task = (async () => {
      let dispose: () => Promise<void>
      try {
        dispose = await registry.register(definition)
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        throw new DeclarationError(DUPLICATE_RE.test(message) ? 'shadowed' : 'invalid', message)
      }
      this.live.set(definition.id, dispose)
    })()
    this.pending.set(definition.id, task)
    try {
      await task
    } finally {
      this.pending.delete(definition.id)
    }
  }

  async undeclare(id: string): Promise<boolean> {
    const inflight = this.pending.get(id)
    if (inflight !== undefined) {
      try {
        await inflight
      } catch {
      }
    }
    const dispose = this.live.get(id)
    if (dispose === undefined) return false
    await dispose()
    this.live.delete(id)
    return true
  }

  async release(): Promise<void> {
    const all = [...this.live.values()]
    this.live.clear()
    for (const dispose of all) {
      try {
        await dispose()
      } catch {
      }
    }
  }
}
