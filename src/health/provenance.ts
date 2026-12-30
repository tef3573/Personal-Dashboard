import type { HealthSourceName } from './dedup';

const SOURCE_LABELS: Record<string, string> = {
  vesync: 'VeSync',
  apple_health: 'Apple Health',
  health: 'Apple Health',
  myfitnesspal: 'MyFitnessPal',
  manual: 'Manual',
};

export function formatSourceLabel(source: string | null | undefined): string {
  if (!source) return 'Unknown';
  const normalized = source.toLowerCase().replace(/^apple:/, '').trim();
  return SOURCE_LABELS[normalized] ?? source;
}

export function formatProvenanceBadge(
  primarySource: string | null | undefined,
  alternateSources: readonly string[] | null | undefined
): string {
  const primary = formatSourceLabel(primarySource);
  const alts = Array.from(
    new Set(
      (alternateSources ?? [])
        .map((s) => formatSourceLabel(s))
        .filter((label) => label !== 'Unknown' && label !== primary)
    )
  );
  if (alts.length === 0) return primary;
  return `${primary} (also in ${alts.join(', ')})`;
}
