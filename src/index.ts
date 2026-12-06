/** Nothing is declared on plugin load: a downloaded composition runs only after explicit confirmation. */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type { AgentPresetRegistry } from '@deepseek-ai/dsh-agent-preset-registry'
import { mountOnce } from './mount-once.ts'
import { PresetDeclarations } from './host/declarations.ts'
import { makePresetCenterRoutes } from './routes.ts'

export const name = 'ui-preset-center'

export const inject = ['webServer']

export const apply = mountOnce('@linxin666/dsh-client-ui-preset-center', applyImpl)

function applyImpl(ctx: Context): void {
  const declarations = new PresetDeclarations(() => ctx.get('agentPresets') as AgentPresetRegistry | undefined)
  ctx.effect(() => () => declarations.release(), 'dsh-preset-center: preset declarations')
  const routes = makePresetCenterRoutes({ ctx, declarations })
  for (const route of routes) {
    try {
      ctx.effect(() => {
        const dispose = ctx.webServer.register(route)
        return () => { dispose() }
      }, `dsh-preset-center: route ${route.path}`)
    } catch {
      /* settings-only install: the panel degrades to a gateway-unavailable note */
    }
  }
}

export { makePresetCenterRoutes, PRESET_CENTER_API_PREFIX, COMPOSITION_MAX_BYTES } from './routes.ts'
export type { PresetCenterRouteDeps } from './routes.ts'
export {
  listPresetStates,
  readPresetState,
  scanPresetIds,
  uninstallPreset,
  libraryDirOf,
  PresetOperationError,
} from './core/library.ts'
export type { PresetOperationCode, PresetStateRow } from './core/library.ts'
export { profileComposition, profilePresetDir, needsConfirmation } from './core/profile.ts'
export type { CodeExecution, CompositionProfile } from './core/profile.ts'
export { readProvenance, verifyProvenance, listFiles } from './core/provenance.ts'
export type { PresetProvenance, ProvenanceReport, ProvenanceState } from './core/provenance.ts'
export {
  COMPOSITION_FILE,
  LIBRARY_DIR,
  METADATA_FILE,
  PRESET_ID_RE,
  PROVENANCE_FILENAME,
  isPresetId,
  libraryRoot,
} from './core/paths.ts'
export { presetDefinition, readCompositionRows, readPresetDefinition, readPresetMetadata } from './core/definition.ts'
export type { PresetMetadata } from './core/definition.ts'
export { readCordisYaml, CompositionError } from './core/yaml.ts'
export type { JsExpression } from './core/yaml.ts'
export { DeclarationError, PresetDeclarations } from './host/declarations.ts'
export type { DeclarationFailure, PresetRegistry } from './host/declarations.ts'
