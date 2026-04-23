/* eslint-disable noSecrets/no-secrets */

import type { Timeframe } from "@dynatrace/strato-components/core";
import type { DqlQueryParams } from "@dynatrace-sdk/react-hooks";

function normalizeTimestamp(value: string): string | null {
  if (!value) return null;
  
  // Agregar :00 segundos si viene sin ellos (YYYY-MM-DDTHH:mmZ → YYYY-MM-DDTHH:mm:ssZ)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/.test(value)) {
    return value.replace('Z', ':00Z');
  }
  
  return value;
}

function extractTimeValue(value: any): string | null {
  if (!value) return null;
  
  let timestamp = value.absoluteDate ?? value.value ?? null;
  if (!timestamp) return null;
  
  return normalizeTimestamp(timestamp);
}

function resolveTimeRange(timeframe: Timeframe | null): { from: string; to: string } {
  let from = "now()-24h";
  let to = "now()";

  if (timeframe?.from) {
    const fromValue = extractTimeValue(timeframe.from);
    from = fromValue ? `toTimestamp("${fromValue}")` : "now()-24h";
  }

  if (timeframe?.to) {
    const toValue = extractTimeValue(timeframe.to);
    to = toValue ? `toTimestamp("${toValue}")` : "now()";
  }

  return { from, to };
}

/**
 * Generate the runway configuration changes query with dynamic timeframe and optional OACI filter.
 */
function generateRunwayChangesQuery(timeframe: Timeframe | null, selectedOaci?: string | null): string {
  const { from, to } = resolveTimeRange(timeframe);

  let query = `fetch logs, from: ${from}, to: ${to}
| filter dt.system.bucket == "sacta_logs"
| filter matchesValue(log.source,"*agentCDM_SACTA*") and matchesValue(log.source,"*/Logs/AgenteCDM.log")
| filter contains(content, "Action=\\"update\\"")
| filter contains(content,"RWYCAP")
| filter contains(content, "<runwayStatus>") or contains(content, "<defaultDEPCapacity>")
| parse content, "LD 'TimeStamp=' DQS:TimeStamp LD"
| parse content, "LD '<AirportData><Airport><oaci>' LD:OACI '</oaci>' LD:resto '</Airport></AirportData>' LD"
| fieldsAdd pistas = splitByPattern(resto,"'</runways>'")
| expand pistas
| parse pistas, "(LD|'') '<Runway>' LD:Pista '</Runway>' (LD|'')"
| parse pistas, "(LD|'') '<runwayStatus>' LD:estado '</runwayStatus>' (LD|'')"
| parse pistas, "(LD|'') '<defaultDEPCapacity>' LD:Capacidad '</defaultDEPCapacity>' (LD|'')"
| filter isNotNull(Pista)
| filterOut estado=="NOT_USED"
| filterOut estado=="SCHEDULED"`;

  // Add airport filter if selected
  if (selectedOaci && selectedOaci !== '') {
    query += `\n| filter OACI == "${selectedOaci}"`;
  }

  query += `\n| dedup TimeStamp, OACI, Pista
| parse TimeStamp, "LD:dia '/' LD:mes '/' LD:ano ' ' LD:hora ':' LD:min ':' LD:seg '.' LD"
| fieldsAdd Timestamp = formatTimestamp(toTimestamp(concat(ano,"-",mes,"-",dia,"T",hora,":",min,":",seg)), format:"dd/MM/YYYY HH:mm")
| fieldsRename content, Mensaje
| fieldsAdd id=concat(OACI,Pista)
| fields Timestamp, OACI, Pista, Capacidad
| sort Timestamp desc`;

  return query;
}

/**
 * Generate the flight movements query with dynamic timeframe and optional OACI filter.
 */
function generateFlightMovementsQuery(timeframe: Timeframe | null, selectedOaci?: string | null): string {
  const { from, to } = resolveTimeRange(timeframe);

  let query = `fetch logs, from: ${from}, to: ${to}
| filter dt.system.bucket == "sacta_logs"
| filter matchesValue(log.source,"*agentCDM_SACTA*") and matchesValue(log.source,"*/Logs/AgenteCDM.log")
| filter contains(content,"PREAC") or contains(content,"FIN")
| parse content, "LD XML_VERBOSE:xml"
| fieldsAdd Timestamp=xml[CdmFlightInfo][\`@TimeStamp\`]
| fieldsAdd pista=xml[CdmFlightInfo][FlightData][AirportResources][Runway][\`#text\`]
| fieldsAdd tipo_mensaje=xml[CdmFlightInfo][\`@Message\`]
| fieldsAdd oaci_salida=xml[CdmFlightInfo][FlightID][FlightPlan][DepartureAirport][\`#text\`]
| fieldsAdd oaci_llegada=xml[CdmFlightInfo][FlightID][FlightPlan][ArrivalAirport][\`#text\`]
| fieldsAdd vuelo=xml[CdmFlightInfo][FlightData][sid][\`#text\`]
| fieldsAdd OACI = if(tipo_mensaje =="FIN", oaci_llegada, else: oaci_salida)
| fieldsAdd estado = if(tipo_mensaje =="FIN", "LLEGADA", else: "SALIDA")
| filter tipo_mensaje=="FIN" or tipo_mensaje=="PREAC"`;

  // Add airport filter if selected
  if (selectedOaci && selectedOaci !== '') {
    query += `\n| filter OACI == "${selectedOaci}"`;
  }

  query += `\n| sort Timestamp asc, OACI, pista
| fields OACI, pista, tipo_mensaje, Timestamp
| sort Timestamp desc`;

  return query;
}

function generateAgoraArrivalsQuery(timeframe: Timeframe | null, selectedOaci?: string | null): string {
  const { from, to } = resolveTimeRange(timeframe);

  let query = `fetch logs, from: ${from}, to: ${to}
| filter dt.system.bucket== "agora_logs"
| filter contains(content, "Mensaje recibido:")
| parse content, "LD:ts ' INFO ' LD 'Mensaje recibido: ' JSON:json"
| filter isNotNull(json)
| fieldsAdd sType = json[sType]
| filter sType == "RunwayChanges"
| fieldsAdd TimeStamp = json[data][changeDate]
| fieldsAdd OACI = json[data][runwayConfData][aerodrome]
| fieldsAdd pistas_llegadas_array = json[data][runwayConfData][arrRunway]
| fieldsAdd pistas_llegadas_array = replaceString(toString(pistas_llegadas_array), "{", "")
| fieldsAdd pistas_llegadas_array = replaceString(toString(pistas_llegadas_array), "}", "")
| fieldsAdd pistas_llegadas = splitString(toString(pistas_llegadas_array), ",")
| expand pistas_llegadas
| parse pistas_llegadas, "LD ':' DQS:Pista"
| fieldsAdd Configuracion = "Llegadas"
| filterOut isNull(Pista) or Pista == ""`;

  if (selectedOaci && selectedOaci !== "") {
    query += `\n| filter OACI == "${selectedOaci}"`;
  }

  query += "\n| fields TimeStamp, OACI, Pista, Configuracion";

  return query;
}

function generateAgoraDeparturesQuery(timeframe: Timeframe | null, selectedOaci?: string | null): string {
  const { from, to } = resolveTimeRange(timeframe);

  let query = `fetch logs, from: ${from}, to: ${to}
| filter dt.system.bucket== "agora_logs"
| filter contains(content, "Mensaje recibido:")
| parse content, "LD:ts ' INFO ' LD 'Mensaje recibido: ' JSON:json"
| filter isNotNull(json)
| fieldsAdd sType = json[sType]
| filter sType == "RunwayChanges"
| fieldsAdd TimeStamp = json[data][changeDate]
| fieldsAdd OACI = json[data][runwayConfData][aerodrome]
| fieldsAdd pistas_salidas_array = json[data][runwayConfData][depRunway]
| fieldsAdd pistas_salidas_array = replaceString(toString(pistas_salidas_array), "{", "")
| fieldsAdd pistas_salidas_array = replaceString(toString(pistas_salidas_array), "}", "")
| fieldsAdd pistas_salidas = splitString(toString(pistas_salidas_array), ",")
| expand pistas_salidas
| parse pistas_salidas, "LD ':' DQS:Pista"
| fieldsAdd Configuracion = "Salidas"
| filterOut isNull(Pista) or Pista == ""`;

  if (selectedOaci && selectedOaci !== "") {
    query += `\n| filter OACI == "${selectedOaci}"`;
  }

  query += "\n| fields TimeStamp, OACI, Pista, Configuracion";

  return query;
}

export function getRunwayChangesDqlParams(timeframe: Timeframe | null, selectedOaci?: string | null): DqlQueryParams {
  // Generate query using both timeframe and airport filter
  const query = generateRunwayChangesQuery(timeframe, selectedOaci);
  // Las queries generadas ya contienen el timeframe en el from: y to:, 
  // así que no necesitamos pasar defaultTimeframeStart/defaultTimeframeEnd
  return { query };
}

export function getFlightMovementsDqlParams(timeframe: Timeframe | null, selectedOaci?: string | null): DqlQueryParams {
  // Generate query using both timeframe and airport filter
  const query = generateFlightMovementsQuery(timeframe, selectedOaci);

  return { query };
}

export function getAgoraArrivalsDqlParams(timeframe: Timeframe | null, selectedOaci?: string | null): DqlQueryParams {
  return {
    query: generateAgoraArrivalsQuery(timeframe, selectedOaci),
  };
}

export function getAgoraDeparturesDqlParams(timeframe: Timeframe | null, selectedOaci?: string | null): DqlQueryParams {
  return {
    query: generateAgoraDeparturesQuery(timeframe, selectedOaci),
  };
}
