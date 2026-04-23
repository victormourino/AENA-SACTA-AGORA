/* eslint-disable noSecrets/no-secrets */

export const RUNWAY_CONFIGURATION_CHANGES_QUERY = `fetch logs, from: now()-24h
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
| filterOut estado=="SCHEDULED"
| dedup TimeStamp, OACI, Pista
| parse TimeStamp, "LD:dia '/' LD:mes '/' LD:ano ' ' LD:hora ':' LD:min ':' LD:seg '.' LD"
| fieldsAdd Timestamp = formatTimestamp(toTimestamp(concat(ano,"-",mes,"-",dia,"T",hora,":",min,":",seg)), format:"dd/MM/YYYY HH:mm")
| fieldsRename  content, Mensaje
| fieldsAdd id=concat(OACI,Pista)
| fields Timestamp, OACI, Pista, Capacidad
| sort Timestamp desc`;

export const FLIGHT_MOVEMENTS_QUERY = `fetch logs, from: now()-24h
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
| filter tipo_mensaje=="FIN" or tipo_mensaje=="PREAC"
| sort Timestamp asc, OACI, pista
| fields OACI, pista, tipo_mensaje, Timestamp
| sort Timestamp desc`;
