export type FlightMessageType = "FIN" | "PREAC";
export type AgoraConfigurationType = "Llegadas" | "Salidas";

export type OperationLabel =
  | "Llegadas"
  | "Salidas"
  | "Llegadas y salidas"
  | "Sin vuelos en OACI/Pista"
  | "Sin vuelos posteriores"
  | "Datos malformados"
  | "Error inesperado";

export type AgoraStateLabel =
  | "Llegadas"
  | "Salidas"
  | "Llegadas y salidas"
  | "Sin datos en AGORA"
  | "Datos malformados"
  | "Error inesperado";

export type CoincidenceLabel = "Sí" | "No";

export interface RunwayChange {
  timestamp: string;
  oaci: string;
  runway: string;
  capacity: string | null;
  correlationEpochMs: number | null;
  malformed: boolean;
}

export interface FlightMovement {
  timestamp: string;
  oaci: string;
  runway: string;
  messageType: FlightMessageType;
  epochMs: number;
}

export interface AgoraRunwayConfiguration {
  timestamp: string;
  oaci: string;
  runway: string;
  configuration: AgoraConfigurationType;
  epochMs: number;
}

export interface CorrelatedRunwayChange {
  id: string;
  timestamp: string;
  oaci: string;
  runway: string;
  capacity: string | null;
  operation: OperationLabel;
  agoraState: AgoraStateLabel;
  coincidence: CoincidenceLabel;
}
