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
  private readonly chains = new Map<string, Promise<void>>()
  private readonly registry: () => PresetRegistry | undefined

  constructor(registry: () => PresetRegistry | undefined) {
    this.registry = registry
  }

  private runExclusive<T>(id: string, task: () => Promise<T>): Promise<T> {
    const previous = this.chains.get(id) ?? Promise.resolve()
    const current = previous.then(task, task)
    const tail = current.then(() => undefined, () => undefined).finally(() => {
      if (this.chains.get(id) === tail) this.chains.delete(id)
    })
    this.chains.set(id, tail)
    return current
  }

  declared(): ReadonlySet<string> {
    return new Set(this.live.keys())
  }

  has(id: string): boolean {
    return this.live.has(id)
  }

  async declare(definition: PresetDefinition): Promise<void> {
    return await this.runExclusive(definition.id, async () => {
      const registry = this.registry()
      if (registry === undefined) {
        throw new DeclarationError('unavailable', 'the agent-preset registry is unavailable')
      }
      if (this.live.has(definition.id)) return
      let dispose: () => Promise<void>
      try {
        dispose = await registry.register(definition)
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        throw new DeclarationError(DUPLICATE_RE.test(message) ? 'shadowed' : 'invalid', message)
      }
      this.live.set(definition.id, dispose)
    })
  }

  async undeclare(id: string): Promise<boolean> {
    return await this.runExclusive(id, async () => {
      const dispose = this.live.get(id)
      if (dispose === undefined) return false
      await dispose()
      this.live.delete(id)
      return true
    })
  }

  async release(): Promise<void> {
    await Promise.allSettled([...this.chains.values()])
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
