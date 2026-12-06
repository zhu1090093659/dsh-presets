/** The Workshop card owns catalog fetching; every mutation goes through the loopback gateway. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import { PresetPanel, type WorkshopPanelKeyProps, type WorkshopPanelOwnerProps } from './PresetPanel.tsx'
import { NS, en, zh, type PresetCenterKey } from './locales.ts'

export type { PresetPanelProps, WorkshopPanelKeyProps, WorkshopPanelOwnerProps, WorkshopPresetRecord } from './PresetPanel.tsx'
export { NS } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    'dsh-web-ui-preset-center': PresetCenterKey
  }

  interface SlotMap {
    'dsh-workshop.panel': {
      kind: 'keyed'
      scope: 'root'
      owner: WorkshopPanelOwnerProps
      keyProps: { preset: WorkshopPanelKeyProps }
    }
  }
}

export const inject = ['slots', 'locale']

export function apply(ctx: ClientContext): void {
  ctx.effect(() => {
    try {
      return ctx.locale.register(NS, { zh, en })
    } catch {
      return () => {}
    }
  }, 'dsh-preset-center: dictionaries')

  ctx.slots.inject('dsh-workshop.panel', () => {
    try {
      const unregister = ctx.slots.register({
        name: 'dsh-workshop.panel',
        key: 'preset',
        locale: NS,
      }, PresetPanel)
      return () => { unregister() }
    } catch {
      return () => {}
    }
  })
}
