import {
  type CoincidenceLabel,
  type AgoraConfigurationType,
  type AgoraRunwayConfiguration,
  type AgoraStateLabel,
  type CorrelatedRunwayChange,
  type FlightMessageType,
  type FlightMovement,
  type OperationLabel,
  type RunwayChange,
} from "./types";

const CHANGE_TIMESTAMP_KEYS = ["RawTimestamp", "TimeStamp", "Timestamp"] as const;
const FLIGHT_TIMESTAMP_KEYS = ["Timestamp"] as const;
const AGORA_TIMESTAMP_KEYS = ["TimeStamp", "Timestamp"] as const;

function normalizeField(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const cleaned = value.trim();
  return cleaned.length > 0 ? cleaned : null;
}

function parseTimestampToEpoch(value: string): number | null {
  // Intenta ISO 8601 primero
  const maybeIso = Date.parse(value);
  if (!Number.isNaN(maybeIso)) {
    return maybeIso;
  }

  // Formato dd/MM/YYYY HH:mm:ss.sss o dd/MM/YYYY HH:mm
  // Acepta segundos y milisegundos opcionales
  const dateTimeMatch = value.match(
    /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,3}))?$/,
  );
  if (!dateTimeMatch) {
    return null;
  }

  const [
    ,
    day,
    month,
    year,
    hour,
    minute,
    second = "00",
    millisecond = "000",
  ] = dateTimeMatch;

  const normalizedMs = millisecond.padEnd(3, "0").slice(0, 3);
  const localDate = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
    Number(normalizedMs),
  );

  const epoch = localDate.getTime();
  return Number.isNaN(epoch) ? null : epoch;
}

function getFirstPresentField(
  record: Record<string, unknown>,
  keys: readonly string[],
): string | null {
  for (const key of keys) {
    const maybeValue = normalizeField(record[key]);
    if (maybeValue) {
      return maybeValue;
    }
  }

  return null;
}

function makeFlightMap(flights: FlightMovement[]): Map<string, FlightMovement[]> {
  const flightMap = new Map<string, FlightMovement[]>();

  for (const flight of flights) {
    const key = `${flight.oaci}|${flight.runway}`;
    const bucket = flightMap.get(key) ?? [];
    bucket.push(flight);
    flightMap.set(key, bucket);
  }

  for (const bucket of flightMap.values()) {
    bucket.sort((left, right) => left.epochMs - right.epochMs);
  }

  return flightMap;
}

function makeAgoraMap(configurations: AgoraRunwayConfiguration[]): Map<string, AgoraRunwayConfiguration[]> {
  const agoraMap = new Map<string, AgoraRunwayConfiguration[]>();

  for (const configuration of configurations) {
    const key = `${configuration.oaci}|${configuration.runway}`;
    const bucket = agoraMap.get(key) ?? [];
    bucket.push(configuration);
    agoraMap.set(key, bucket);
  }

  for (const bucket of agoraMap.values()) {
    bucket.sort((left, right) => left.epochMs - right.epochMs);
  }

  return agoraMap;
}

function classifyWindowOperationFlags(
  hasFlightsInWindow: boolean,
  hasArrivals: boolean,
  hasDepartures: boolean,
): OperationLabel {
  if (!hasFlightsInWindow) {
    return "Sin vuelos posteriores";
  }

  if (hasArrivals && hasDepartures) {
    return "Llegadas y salidas";
  }

  if (hasArrivals) {
    return "Llegadas";
  }

  return "Salidas";
}

function classifyFlightsWindow(
  flights: FlightMovement[],
  startEpochMs: number,
  startIndex: number,
  nextChangeEpochMs: number | null,
): { operation: OperationLabel; nextStartIndex: number } {
  let index = startIndex;
  while (index < flights.length && flights[index].epochMs <= startEpochMs) {
    index += 1;
  }

  let hasFlightsInWindow = false;
  let hasArrivals = false;
  let hasDepartures = false;

  let probe = index;
  while (probe < flights.length) {
    const flight = flights[probe];
    if (nextChangeEpochMs !== null && flight.epochMs >= nextChangeEpochMs) {
      break;
    }

    hasFlightsInWindow = true;
    if (flight.messageType === "FIN") {
      hasArrivals = true;
    }

    if (flight.messageType === "PREAC") {
      hasDepartures = true;
    }

    if (hasArrivals && hasDepartures) {
      return {
        operation: "Llegadas y salidas",
        nextStartIndex: index,
      };
    }

    probe += 1;
  }

  return {
    operation: classifyWindowOperationFlags(hasFlightsInWindow, hasArrivals, hasDepartures),
    nextStartIndex: index,
  };
}

function classifyAgoraWindowStateFlags(
  hasConfigurationsInWindow: boolean,
  hasArrivals: boolean,
  hasDepartures: boolean,
): AgoraStateLabel {
  if (!hasConfigurationsInWindow) {
    return "Sin datos en AGORA";
  }

  if (hasArrivals && hasDepartures) {
    return "Llegadas y salidas";
  }

  if (hasArrivals) {
    return "Llegadas";
  }

  return "Salidas";
}

function classifyAgoraWindow(
  configurations: AgoraRunwayConfiguration[],
  startEpochMs: number,
  nextChangeEpochMs: number | null,
  startIndex: number,
): { agoraState: AgoraStateLabel; nextStartIndex: number } {
  let index = startIndex;
  while (index < configurations.length && configurations[index].epochMs <= startEpochMs) {
    index += 1;
  }

  let hasConfigurationsInWindow = false;
  let hasArrivals = false;
  let hasDepartures = false;

  let probe = index;
  while (probe < configurations.length) {
    const configuration = configurations[probe];
    if (nextChangeEpochMs !== null && configuration.epochMs >= nextChangeEpochMs) {
      break;
    }

    hasConfigurationsInWindow = true;
    if (configuration.configuration === "Llegadas") {
      hasArrivals = true;
    }

    if (configuration.configuration === "Salidas") {
      hasDepartures = true;
    }

    if (hasArrivals && hasDepartures) {
      return {
        agoraState: "Llegadas y salidas",
        nextStartIndex: index,
      };
    }

    probe += 1;
  }

  return {
    agoraState: classifyAgoraWindowStateFlags(hasConfigurationsInWindow, hasArrivals, hasDepartures),
    nextStartIndex: index,
  };
}

function getCoincidenceLabel(
  operation: OperationLabel,
  agoraState: AgoraStateLabel,
): CoincidenceLabel {
  // No conocemos estado SACTA → no mostramos discrepancia
  if (operation === "Sin vuelos en OACI/Pista") {
    return "Sí";
  }

  if (
    operation === "Sin vuelos posteriores" &&
    agoraState === "Sin datos en AGORA"
  ) {
    return "Sí";
  }

  if (
    operation !== "Llegadas" &&
    operation !== "Salidas" &&
    operation !== "Llegadas y salidas"
  ) {
    return "No";
  }

  return operation === agoraState ? "Sí" : "No";
}

export function normalizeRunwayChanges(records: unknown[]): RunwayChange[] {
  return records.map((rawRecord, index) => {
    const record = (rawRecord ?? {}) as Record<string, unknown>;
    const timestamp = getFirstPresentField(record, CHANGE_TIMESTAMP_KEYS) ?? "N/D";
    const oaci = normalizeField(record.OACI) ?? "N/D";
    const runway = normalizeField(record.Pista) ?? "N/D";
    const capacity = normalizeField(record.Capacidad) ?? null;
    const parsedEpoch = parseTimestampToEpoch(timestamp);
    const malformed =
      oaci === "N/D" || runway === "N/D" || timestamp === "N/D" || parsedEpoch === null;

    return {
      timestamp,
      oaci,
      runway,
      capacity,
      correlationEpochMs: parsedEpoch,
      malformed,
      id: `${oaci}|${runway}|${timestamp}|${index}`,
    } as RunwayChange & { id: string };
  });
}

export function normalizeFlightMovements(records: unknown[]): FlightMovement[] {
  const normalized: FlightMovement[] = [];

  for (const rawRecord of records) {
    const record = (rawRecord ?? {}) as Record<string, unknown>;
    const timestamp = getFirstPresentField(record, FLIGHT_TIMESTAMP_KEYS);
    const oaci = normalizeField(record.OACI);
    const runway = normalizeField(record.pista);
    const messageType = normalizeField(record.tipo_mensaje) as FlightMessageType | null;

    if (!timestamp || !oaci || !runway || !messageType) {
      continue;
    }

    if (messageType !== "FIN" && messageType !== "PREAC") {
      continue;
    }

    const epochMs = parseTimestampToEpoch(timestamp);
    if (epochMs === null) {
      continue;
    }

    normalized.push({
      timestamp,
      oaci,
      runway,
      messageType,
      epochMs,
    });
  }

  return normalized;
}

export function normalizeAgoraRunwayConfigurations(records: unknown[]): AgoraRunwayConfiguration[] {
  const normalized: AgoraRunwayConfiguration[] = [];

  for (const rawRecord of records) {
    const record = (rawRecord ?? {}) as Record<string, unknown>;
    const timestamp = getFirstPresentField(record, AGORA_TIMESTAMP_KEYS);
    const oaci = normalizeField(record.OACI);
    const runway = normalizeField(record.Pista);
    const configuration = normalizeField(record.Configuracion) as AgoraConfigurationType | null;

    if (!timestamp || !oaci || !runway || !configuration) {
      continue;
    }

    if (configuration !== "Llegadas" && configuration !== "Salidas") {
      continue;
    }

    const epochMs = parseTimestampToEpoch(timestamp);
    if (epochMs === null) {
      continue;
    }

    normalized.push({
      timestamp,
      oaci,
      runway,
      configuration,
      epochMs,
    });
  }

  return normalized;
}

export function correlateRunwayChanges(
  changes: RunwayChange[],
  flights: FlightMovement[],
  agoraConfigurations: AgoraRunwayConfiguration[] = [],
): CorrelatedRunwayChange[] {
  const flightMap = makeFlightMap(flights);
  const agoraMap = makeAgoraMap(agoraConfigurations);

  const validChangesByKey = new Map<
    string,
    Array<{ change: RunwayChange; originalIndex: number; epochMs: number }>
  >();

  for (let index = 0; index < changes.length; index++) {
    const change = changes[index];

    if (change.malformed || change.correlationEpochMs === null) {
      continue;
    }

    const key = `${change.oaci}|${change.runway}`;
    const bucket = validChangesByKey.get(key) ?? [];

    bucket.push({
      change,
      originalIndex: index,
      epochMs: change.correlationEpochMs,
    });

    validChangesByKey.set(key, bucket);
  }

  for (const bucket of validChangesByKey.values()) {
    bucket.sort((left, right) => left.epochMs - right.epochMs);
  }

  const operationByIndex = new Map<number, OperationLabel>();
  const agoraStateByIndex = new Map<number, AgoraStateLabel>();

  for (const [key, bucket] of validChangesByKey.entries()) {
    const matchingFlights = flightMap.get(key);
    const matchingAgoraConfigurations = agoraMap.get(key) ?? [];
    let flightsStartIndex = 0;
    let agoraStartIndex = 0;

    for (let index = 0; index < bucket.length; index++) {
      const startEpochMs = bucket[index].epochMs;
      const nextChangeEpochMs = index < bucket.length - 1 ? bucket[index + 1].epochMs : null;

      if (!matchingFlights || matchingFlights.length === 0) {
        operationByIndex.set(bucket[index].originalIndex, "Sin vuelos en OACI/Pista");
      } else {
        const { operation, nextStartIndex } = classifyFlightsWindow(
          matchingFlights,
          startEpochMs,
          flightsStartIndex,
          nextChangeEpochMs,
        );
        flightsStartIndex = nextStartIndex;
        operationByIndex.set(bucket[index].originalIndex, operation);
      }

      const { agoraState, nextStartIndex } = classifyAgoraWindow(
        matchingAgoraConfigurations,
        startEpochMs,
        nextChangeEpochMs,
        agoraStartIndex,
      );
      agoraStartIndex = nextStartIndex;
      agoraStateByIndex.set(
        bucket[index].originalIndex,
        agoraState,
      );
    }
  }

  return changes.map((change, index) => {
    if (change.malformed || change.correlationEpochMs === null) {
      return {
        id: `${change.oaci}|${change.runway}|${change.timestamp}|${index}`,
        timestamp: change.timestamp,
        oaci: change.oaci,
        runway: change.runway,
        capacity: change.capacity,
        operation: "Datos malformados",
        agoraState: "Datos malformados",
        coincidence: "No",
      };
    }

    const operation = operationByIndex.get(index) ?? "Error inesperado";
    const agoraState = agoraStateByIndex.get(index) ?? "Sin datos en AGORA";

    return {
      id: `${change.oaci}|${change.runway}|${change.timestamp}|${index}`,
      timestamp: change.timestamp,
      oaci: change.oaci,
      runway: change.runway,
      capacity: change.capacity,
      operation,
      agoraState,
      coincidence: getCoincidenceLabel(operation, agoraState),
    };
  });
}
