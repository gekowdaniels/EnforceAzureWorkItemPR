export function parseWorkItemIds(body: string | null | undefined): number[] {
  if (!body) return [];
  const ids = new Set<number>();
  for (const match of body.matchAll(/\bAB#(\d+)\b/gi)) {
    ids.add(Number(match[1]));
  }
  return [...ids];
}
