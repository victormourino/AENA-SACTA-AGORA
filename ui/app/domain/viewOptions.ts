import type { RunwayChange } from "./types";

export function buildAvailableOaciOptions(changes: RunwayChange[]): string[] {
  const unique = new Set<string>();

  for (const change of changes) {
    if (change.oaci !== "N/D") {
      unique.add(change.oaci);
    }
  }

  return Array.from(unique).sort((left, right) => left.localeCompare(right));
}

export function buildAvailableRunwayOptions(
  changes: RunwayChange[],
  selectedOaci: string | null,
): string[] {
  if (!selectedOaci) {
    return [];
  }

  const unique = new Set<string>();

  for (const change of changes) {
    if (change.runway !== "N/D") {
      unique.add(change.runway);
    }
  }

  return Array.from(unique).sort((left, right) => left.localeCompare(right));
}
