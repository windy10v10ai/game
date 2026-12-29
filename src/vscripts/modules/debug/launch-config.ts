interface DebugLaunchConfig {
  hero?: string;
  scriptTest?: boolean;
}

function loadConfig(): DebugLaunchConfig | undefined {
  if (!IsInToolsMode()) return undefined;
  const requireFn = (_G as unknown as { require: (this: void, name: string) => unknown }).require;
  const [ok, result] = pcall(requireFn, 'debug_launch_config');
  return ok ? (result as DebugLaunchConfig) : undefined;
}

export const DEBUG_LAUNCH_CONFIG = loadConfig();
