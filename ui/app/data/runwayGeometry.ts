export interface RunwayVisualStat {
  runway: string;
  changes: number;
  mismatches: number;
  allCoincide: boolean;
}

interface AirportCenter {
  latitude: number;
  longitude: number;
}

interface RunwayConfig {
  code: string;
  heading: number;
  lengthMeters?: number;
}

interface GeoJsonLineFeature {
  type: "Feature";
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
  properties: {
    runway: string;
    changes: number;
    mismatches: number;
    allCoincide: boolean;
    hasData: boolean;
  };
}

export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: GeoJsonLineFeature[];
}

function parseRunwayHeading(runway: string): number | null {
  const match = runway.trim().toUpperCase().match(/^(\d{2})/);
  if (!match) {
    return null;
  }

  const runwayNumber = Number(match[1]);
  if (runwayNumber < 1 || runwayNumber > 36) {
    return null;
  }

  return runwayNumber * 10;
}

function computeRunwayLine(
  center: AirportCenter,
  headingDegrees: number,
  lengthKm: number,
  lateralOffsetKm = 0,
): [number, number][] {
  const perpendicularRad = ((headingDegrees + 90) * Math.PI) / 180;
  const offsetEastKm = Math.sin(perpendicularRad) * lateralOffsetKm;
  const offsetNorthKm = Math.cos(perpendicularRad) * lateralOffsetKm;

  const latRad = (center.latitude * Math.PI) / 180;
  const centerLat = center.latitude + offsetNorthKm / 110.574;
  const centerLon = center.longitude + offsetEastKm / (111.320 * Math.cos(latRad));

  const halfLengthKm = lengthKm / 2;
  const headingRad = (headingDegrees * Math.PI) / 180;

  const eastKm = Math.sin(headingRad) * halfLengthKm;
  const northKm = Math.cos(headingRad) * halfLengthKm;

  const latDelta = northKm / 110.574;
  const lonDelta = eastKm / (111.320 * Math.cos(latRad));

  return [
    [centerLon - lonDelta, centerLat - latDelta],
    [centerLon + lonDelta, centerLat + latDelta],
  ];
}

function normalizeAxis(heading: number): number {
  const normalized = ((heading % 360) + 360) % 360;
  return normalized >= 180 ? normalized - 180 : normalized;
}

function suffixRank(code: string): number {
  const suffix = code.trim().toUpperCase().match(/[LRC]$/)?.[0] ?? "";
  if (suffix === "L") return -1;
  if (suffix === "C") return 0;
  if (suffix === "R") return 1;
  return 0;
}

function runwayNumber(code: string): number | null {
  const parsed = parseRunwayHeading(code);
  if (parsed === null) return null;
  return parsed / 10;
}

function isReciprocal(a: string, b: string): boolean {
  const left = runwayNumber(a);
  const right = runwayNumber(b);
  if (left === null || right === null) return false;
  const reciprocal = ((left + 18 - 1) % 36) + 1;
  return reciprocal === right;
}

function computeLateralOffsets(runways: RunwayConfig[]): Map<string, number> {
  const offsets = new Map<string, number>();
  const byAxis = new Map<number, RunwayConfig[]>();

  for (const runway of runways) {
    const axis = normalizeAxis(runway.heading);
    const bucket = byAxis.get(axis) ?? [];
    bucket.push(runway);
    byAxis.set(axis, bucket);
  }

  for (const bucket of byAxis.values()) {
    if (bucket.length === 1) {
      offsets.set(bucket[0].code, 0);
      continue;
    }

    const allNoSuffix = bucket.every((item) => !/[LRC]$/i.test(item.code));
    if (bucket.length === 2 && allNoSuffix && isReciprocal(bucket[0].code, bucket[1].code)) {
      offsets.set(bucket[0].code, 0);
      offsets.set(bucket[1].code, 0);
      continue;
    }

    const withSuffix = bucket.some((item) => /[LRC]$/i.test(item.code));
    if (withSuffix) {
      for (const runway of bucket) {
        offsets.set(runway.code, suffixRank(runway.code) * 0.35);
      }
      continue;
    }

    const ordered = [...bucket].sort((left, right) => left.code.localeCompare(right.code));
    const center = (ordered.length - 1) / 2;
    ordered.forEach((runway, index) => {
      offsets.set(runway.code, (index - center) * 0.3);
    });
  }

  return offsets;
}

export function buildAirportRunwayGeoJson(
  center: AirportCenter,
  runwayStats: RunwayVisualStat[],
  realRunways: RunwayConfig[] = [],
): GeoJsonFeatureCollection {
  const features: GeoJsonLineFeature[] = [];

  // Build a map of runway codes with their statistics
  const statsMap = new Map<string, RunwayVisualStat>();
  for (const stat of runwayStats) {
    const normalized = stat.runway.trim().toUpperCase();
    statsMap.set(normalized, stat);
  }

  // If we have real runway configs, use those; otherwise fall back to runway codes from stats
  const runwaysToRender = realRunways.length > 0 ? realRunways : [];

  if (realRunways.length > 0) {
    const lateralOffsets = computeLateralOffsets(realRunways);

    // Render all real runways, coloring by data availability
    for (const runway of realRunways) {
      const runwayLengthKm = Math.max(1.4, Math.min(5.0, (runway.lengthMeters ?? 2600) / 1000));
      const lateralOffsetKm = lateralOffsets.get(runway.code) ?? 0;
      const line = computeRunwayLine(center, runway.heading, runwayLengthKm, lateralOffsetKm);
      const stat = statsMap.get(runway.code.trim().toUpperCase());

      features.push({
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: line,
        },
        properties: {
          runway: runway.code,
          changes: stat?.changes ?? 0,
          mismatches: stat?.mismatches ?? 0,
          allCoincide: (stat?.mismatches ?? 1) === 0, // null stat means no data, so not coincident
          hasData: !!stat,
        },
      });
    }
  } else {
    // Fallback: render only runways from stats (legacy behavior)
    for (const runway of runwayStats) {
      const heading = parseRunwayHeading(runway.runway);
      if (heading === null) {
        continue;
      }

      const line = computeRunwayLine(center, heading, 2.6);

      features.push({
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: line,
        },
        properties: {
          runway: runway.runway,
          changes: runway.changes,
          mismatches: runway.mismatches,
          allCoincide: runway.allCoincide,
          hasData: true,
        },
      });
    }
  }

  return {
    type: "FeatureCollection",
    features,
  };
}
