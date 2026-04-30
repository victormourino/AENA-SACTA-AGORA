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

function toSecondPrecision(epochMs: number): number {
  return Math.floor(epochMs / 1000) * 1000;
}

function getFlightsInWindow(
  flights: FlightMovement[],
  startEpochMs: number,
  nextChangeEpochMs: number | null,
): FlightMovement[] {
  const startEpochMsSecond = toSecondPrecision(startEpochMs);
  const nextChangeEpochMsSecond =
    nextChangeEpochMs === null ? null : toSecondPrecision(nextChangeEpochMs);

  return flights.filter((flight) => {
    const flightEpochMsSecond = toSecondPrecision(flight.epochMs);

    if (flightEpochMsSecond < startEpochMsSecond) {
      return false;
    }

    if (nextChangeEpochMsSecond !== null && flightEpochMsSecond >= nextChangeEpochMsSecond) {
      return false;
    }

    return true;
  });
}

function classifyWindowOperation(windowFlights: FlightMovement[]): OperationLabel {
  if (windowFlights.length === 0) {
    return "Sin vuelos posteriores";
  }

  let hasArrivals = false;
  let hasDepartures = false;

  for (const flight of windowFlights) {
    if (flight.messageType === "FIN") {
      hasArrivals = true;
    }

    if (flight.messageType === "PREAC") {
      hasDepartures = true;
    }

    if (hasArrivals && hasDepartures) {
      return "Llegadas y salidas";
    }
  }

  if (hasArrivals) {
    return "Llegadas";
  }

  return "Salidas";
}

function getAgoraConfigurationsInWindow(
  configurations: AgoraRunwayConfiguration[],
  startEpochMs: number,
  nextChangeEpochMs: number | null,
): AgoraRunwayConfiguration[] {
  const startEpochMsSecond = toSecondPrecision(startEpochMs);
  const nextChangeEpochMsSecond =
    nextChangeEpochMs === null ? null : toSecondPrecision(nextChangeEpochMs);

  return configurations.filter((configuration) => {
    const configurationEpochMsSecond = toSecondPrecision(configuration.epochMs);

    if (configurationEpochMsSecond < startEpochMsSecond) {
      return false;
    }

    if (
      nextChangeEpochMsSecond !== null &&
      configurationEpochMsSecond >= nextChangeEpochMsSecond
    ) {
      return false;
    }

    return true;
  });
}

function getCarryForwardAgoraConfiguration(
  configurations: AgoraRunwayConfiguration[],
  startEpochMs: number,
): AgoraRunwayConfiguration | null {
  const startEpochMsSecond = toSecondPrecision(startEpochMs);
  let last: AgoraRunwayConfiguration | null = null;

  for (const config of configurations) {
    if (toSecondPrecision(config.epochMs) < startEpochMsSecond) {
      last = config;
    } else {
      break;
    }
  }

  return last;
}

function classifyAgoraWindowState(windowConfigurations: AgoraRunwayConfiguration[]): AgoraStateLabel {
  if (windowConfigurations.length === 0) {
    return "Sin datos en AGORA";
  }

  let hasArrivals = false;
  let hasDepartures = false;

  for (const configuration of windowConfigurations) {
    if (configuration.configuration === "Llegadas") {
      hasArrivals = true;
    }

    if (configuration.configuration === "Salidas") {
      hasDepartures = true;
    }

    if (hasArrivals && hasDepartures) {
      return "Llegadas y salidas";
    }
  }

  if (hasArrivals) {
    return "Llegadas";
  }

  return "Salidas";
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

    for (let index = 0; index < bucket.length; index++) {
      const startEpochMs = bucket[index].epochMs;
      const nextChangeEpochMs = index < bucket.length - 1 ? bucket[index + 1].epochMs : null;

      if (!matchingFlights || matchingFlights.length === 0) {
        operationByIndex.set(bucket[index].originalIndex, "Sin vuelos en OACI/Pista");
      } else {
        const windowFlights = getFlightsInWindow(matchingFlights, startEpochMs, nextChangeEpochMs);
        operationByIndex.set(bucket[index].originalIndex, classifyWindowOperation(windowFlights));
      }

      const windowAgoraConfigurations = getAgoraConfigurationsInWindow(
        matchingAgoraConfigurations,
        startEpochMs,
        nextChangeEpochMs,
      );

      let agoraState: AgoraStateLabel;
      if (windowAgoraConfigurations.length > 0) {
        agoraState = classifyAgoraWindowState(windowAgoraConfigurations);
      } else {
        const carryForward = getCarryForwardAgoraConfiguration(matchingAgoraConfigurations, startEpochMs);
        agoraState = classifyAgoraWindowState(carryForward ? [carryForward] : []);
      }

      agoraStateByIndex.set(bucket[index].originalIndex, agoraState);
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
