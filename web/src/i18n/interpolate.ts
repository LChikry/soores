/** Fills `{name}` placeholders: interpolate('{count} items', { count: 14 }) → "14 items". */
export function interpolate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    key in values ? String(values[key]) : placeholder,
  );
}
