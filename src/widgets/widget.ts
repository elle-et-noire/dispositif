export type WidgetState = { active: boolean; step: number };
export type MountWidget = (host: HTMLElement, config: unknown) => ((state: WidgetState) => void) | void;

export type WidgetDefinition = {
  build: (yaml: Record<string, unknown>) => { config: unknown; html: string };
};

export function defineWidget<Config>(
  parse: (yaml: Record<string, unknown>) => Config,
  render: (config: Config) => string,
): WidgetDefinition {
  return {
    build(yaml) {
      const config = parse(yaml);
      return { config, html: render(config) };
    },
  };
}

export function checkKeys(config: Record<string, unknown>, keys: string[]) {
  const unknown = Object.keys(config).find((key) => !keys.includes(key));
  if (unknown) throw new Error(`不明な設定項目「${unknown}」。`);
}
