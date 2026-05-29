export const PLUGIN_REGISTRY_STATE = Symbol.for("openclaw.pluginRegistryState");

type PluginRegistryWorkspaceState = typeof globalThis & {
  [PLUGIN_REGISTRY_STATE]?: {
    workspaceDir?: string | null;
  };
};

export function getActivePluginRegistryWorkspaceDirFromState(): string | undefined {
  const state = (globalThis as PluginRegistryWorkspaceState)[PLUGIN_REGISTRY_STATE];
  return state?.workspaceDir ?? undefined;
}
