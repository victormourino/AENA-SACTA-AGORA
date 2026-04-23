import React, { memo, useEffect, useMemo, useRef, useState } from "react";

import type { Timeframe } from "@dynatrace/strato-components/core";
import { MessageContainer, ProgressCircle } from "@dynatrace/strato-components/content";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Tooltip } from "@dynatrace/strato-components/overlays";
import { Button } from "@dynatrace/strato-components/buttons";
import { Heading, Paragraph, Strong } from "@dynatrace/strato-components/typography";
import { AirportFilledIcon } from "@dynatrace/strato-icons";
import { useDql } from "@dynatrace-sdk/react-hooks";
import { Marker } from "@vis.gl/react-maplibre";
import { BaseLayer, MapView } from "@dynatrace/strato-geo";
import {
  getAgoraArrivalsDqlParams,
  getAgoraDeparturesDqlParams,
  getFlightMovementsDqlParams,
  getRunwayChangesDqlParams,
} from "../data/timeframeQueries";
import { SPANISH_AIRPORT_COORDINATES_BY_OACI } from "../data/spanishAirportCoordinates";
import {
  correlateRunwayChanges,
  normalizeAgoraRunwayConfigurations,
  normalizeFlightMovements,
  normalizeRunwayChanges,
} from "../domain/correlateOperations";
import { buildAvailableOaciOptions, buildAvailableRunwayOptions } from "../domain/viewOptions";

interface MapaProps {
  timeframe: Timeframe | null;
  selectedOaci: string | null;
  selectedRunway: string | null;
  onAirportOptionsChange: (options: string[]) => void;
  onRunwayOptionsChange: (options: string[]) => void;
  refreshNonce: number;
}

interface AirportMapPoint {
  latitude: number;
  longitude: number;
  oaci: string;
  name: string;
  changes: number;
  mismatches: number;
  allCoincide: boolean;
  lastChangeTimestamp: string;
}

function getPointColor(allCoincide: boolean): string {
  return allCoincide ? "#2E7D32" : "#C41439";
}

function buildMissingCoordinatesMessage(airports: string[]): string {
  if (airports.length === 1) {
    return `No hay coordenadas disponibles para el aeropuerto ${airports[0]}.`;
  }

  return `No hay coordenadas disponibles para los siguientes aeropuertos: ${airports.join(", ")}.`;
}

interface AirportMarkerProps {
  point: AirportMapPoint;
  onSelectAirport: (oaci: string) => void;
}

const AirportMarker = memo(({ point, onSelectAirport }: AirportMarkerProps) => (
  <Marker
    latitude={point.latitude}
    longitude={point.longitude}
    anchor="bottom"
    onClick={() => onSelectAirport(point.oaci)}
  >
    <Tooltip
      text={(
        <Flex flexDirection="column" gap={2}>
          <Paragraph>
            <Strong>{point.name}</Strong> ({point.oaci})
          </Paragraph>
          <Paragraph>Cambios detectados: {point.changes}</Paragraph>
          <Paragraph>No coincidentes con AGORA: {point.mismatches}</Paragraph>
          <Paragraph>
            Estado: {point.allCoincide ? "Todos coinciden" : "Hay discrepancias"}
          </Paragraph>
          <Paragraph>Ultimo cambio: {point.lastChangeTimestamp}</Paragraph>
        </Flex>
      )}
      placement="top"
      fallbackPlacements={["top-start", "top-end", "bottom", "right-start", "left-start"]}
      delay="none"
    >
      <div
        aria-label={`${point.name} ${point.oaci}. Cambios detectados: ${point.changes}. Ultimo cambio: ${point.lastChangeTimestamp}`}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: "translateY(4px)",
          cursor: "pointer",
          lineHeight: 0,
        }}
      >
        <AirportFilledIcon
          style={{
            width: 30,
            height: 30,
            color: getPointColor(point.allCoincide),
          }}
        />
      </div>
    </Tooltip>
  </Marker>
));

AirportMarker.displayName = "AirportMarker";

export const Mapa = ({
  timeframe,
  selectedOaci,
  selectedRunway,
  onAirportOptionsChange,
  onRunwayOptionsChange,
  refreshNonce,
}: MapaProps) => {
  const [selectedAirportDetail, setSelectedAirportDetail] = useState<string | null>(null);
  const refreshInProgressRef = useRef(false);

  // Main queries for map and overall data (use selectedOaci from header filter, or all if null)
  const airportOptionsQuery = useDql(getRunwayChangesDqlParams(timeframe, null));
  const changesQuery = useDql(getRunwayChangesDqlParams(timeframe, selectedOaci));
  const flightsQuery = useDql(getFlightMovementsDqlParams(timeframe, selectedOaci));
  const agoraArrivalsQuery = useDql(getAgoraArrivalsDqlParams(timeframe, selectedOaci));
  const agoraDeparturesQuery = useDql(getAgoraDeparturesDqlParams(timeframe, selectedOaci));

  useEffect(() => {
    if (refreshNonce === 0) {
      return;
    }

    if (refreshInProgressRef.current) {
      return;
    }

    refreshInProgressRef.current = true;

    const refetchPromises = [
      airportOptionsQuery.forceRefetch(),
      changesQuery.forceRefetch(),
      flightsQuery.forceRefetch(),
      agoraArrivalsQuery.forceRefetch(),
      agoraDeparturesQuery.forceRefetch(),
    ];

    void Promise.all(refetchPromises).finally(() => {
      refreshInProgressRef.current = false;
    });
  }, [refreshNonce, airportOptionsQuery, changesQuery, flightsQuery, agoraArrivalsQuery, agoraDeparturesQuery]);

  const normalizedAirportChanges = useMemo(() => {
    const records = airportOptionsQuery.data?.records ?? [];
    return normalizeRunwayChanges(records);
  }, [airportOptionsQuery.data?.records]);

  const normalizedChanges = useMemo(() => {
    const records = changesQuery.data?.records ?? [];
    const normalized = normalizeRunwayChanges(records);

    if (!selectedRunway) {
      return normalized;
    }

    return normalized.filter((item) => item.runway === selectedRunway);
  }, [changesQuery.data?.records, selectedRunway]);

  const normalizedFlights = useMemo(() => {
    const records = flightsQuery.data?.records ?? [];
    const normalized = normalizeFlightMovements(records);

    if (!selectedRunway) {
      return normalized;
    }

    return normalized.filter((item) => item.runway === selectedRunway);
  }, [flightsQuery.data?.records, selectedRunway]);

  const normalizedAgoraConfigurations = useMemo(() => {
    const arrivals = agoraArrivalsQuery.data?.records ?? [];
    const departures = agoraDeparturesQuery.data?.records ?? [];
    const normalized = normalizeAgoraRunwayConfigurations([...arrivals, ...departures]);

    if (!selectedRunway) {
      return normalized;
    }

    return normalized.filter((item) => item.runway === selectedRunway);
  }, [agoraArrivalsQuery.data?.records, agoraDeparturesQuery.data?.records, selectedRunway]);

  const correlatedChanges = useMemo(
    () => correlateRunwayChanges(normalizedChanges, normalizedFlights, normalizedAgoraConfigurations),
    [normalizedChanges, normalizedFlights, normalizedAgoraConfigurations],
  );

  const runwayStatsByAirport = useMemo(() => {
    const stats = new Map<string, Map<string, { changes: number; mismatches: number; lastTimestamp: string }>>();

    for (const item of correlatedChanges) {
      const oaciKey = item.oaci.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const runwayKey = item.runway.trim().toUpperCase();

      if (!oaciKey || oaciKey === "ND" || !runwayKey || runwayKey === "N/D") {
        continue;
      }

      const byRunway = stats.get(oaciKey) ?? new Map<string, { changes: number; mismatches: number; lastTimestamp: string }>();
      const current = byRunway.get(runwayKey);

      if (!current) {
        byRunway.set(runwayKey, {
          changes: 1,
          mismatches: item.coincidence === "No" ? 1 : 0,
          lastTimestamp: item.timestamp,
        });
      } else {
        byRunway.set(runwayKey, {
          changes: current.changes + 1,
          mismatches: current.mismatches + (item.coincidence === "No" ? 1 : 0),
          lastTimestamp: current.lastTimestamp,
        });
      }

      stats.set(oaciKey, byRunway);
    }

    return stats;
  }, [correlatedChanges]);

  // Build map points from the same base airport source used to populate app airport filters,
  // so the map reproduces airports shown in the app for the selected timeframe.
  const mapSourceChanges = useMemo(() => {
    let source = normalizedAirportChanges;

    if (selectedOaci) {
      source = source.filter((item) => item.oaci === selectedOaci);
    }

    if (selectedRunway) {
      source = source.filter((item) => item.runway === selectedRunway);
    }

    return source;
  }, [normalizedAirportChanges, selectedOaci, selectedRunway]);

  const availableOaciOptions = useMemo(() => {
    return buildAvailableOaciOptions(normalizedAirportChanges);
  }, [normalizedAirportChanges]);

  useEffect(() => {
    onAirportOptionsChange(availableOaciOptions);
  }, [availableOaciOptions, onAirportOptionsChange]);

  const availableRunwayOptions = useMemo(() => {
    return buildAvailableRunwayOptions(normalizedChanges, selectedOaci);
  }, [normalizedChanges, selectedOaci]);

  useEffect(() => {
    onRunwayOptionsChange(availableRunwayOptions);
  }, [availableRunwayOptions, onRunwayOptionsChange]);

  const { points, missingCoordinateAirports } = useMemo(() => {
    const byAirport = new Map<string, {
      changes: number;
      lastChangeTimestamp: string;
    }>();

    const mismatchCountsByAirport = new Map<string, number>();

    for (const item of correlatedChanges) {
      const oaciKey = item.oaci.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

      if (!oaciKey || oaciKey === "ND") {
        continue;
      }

      if (item.coincidence === "No") {
        mismatchCountsByAirport.set(oaciKey, (mismatchCountsByAirport.get(oaciKey) ?? 0) + 1);
      }
    }

    for (const item of mapSourceChanges) {
      if (item.oaci === "N/D" || item.timestamp === "N/D") {
        continue;
      }

      const oaciKey = item.oaci.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const existing = byAirport.get(oaciKey);

      if (!existing) {
        byAirport.set(oaciKey, {
          changes: 1,
          lastChangeTimestamp: item.timestamp,
        });
      } else {
        byAirport.set(oaciKey, {
          changes: existing.changes + 1,
          lastChangeTimestamp: existing.lastChangeTimestamp,
        });
      }
    }

    const mapPoints: AirportMapPoint[] = [];
    const missing: string[] = [];

    for (const [oaci, airportInfo] of byAirport.entries()) {
      const normalizedOaci = oaci.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const coordinates = SPANISH_AIRPORT_COORDINATES_BY_OACI.get(normalizedOaci);

      if (!coordinates) {
        missing.push(oaci);
        continue;
      }

      mapPoints.push({
        oaci: normalizedOaci,
        name: coordinates.name,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        changes: airportInfo.changes,
        mismatches: mismatchCountsByAirport.get(normalizedOaci) ?? 0,
        allCoincide: (mismatchCountsByAirport.get(normalizedOaci) ?? 0) === 0,
        lastChangeTimestamp: airportInfo.lastChangeTimestamp,
      });
    }

    return {
      points: mapPoints,
      missingCoordinateAirports: missing.sort((a, b) => a.localeCompare(b)),
    };
  }, [mapSourceChanges, correlatedChanges]);

  const isLoading =
    airportOptionsQuery.isFetching ||
    changesQuery.isFetching ||
    flightsQuery.isFetching ||
    agoraArrivalsQuery.isFetching ||
    agoraDeparturesQuery.isFetching;
  const hasError = Boolean(
    airportOptionsQuery.error ||
    changesQuery.error ||
    flightsQuery.error ||
    agoraArrivalsQuery.error ||
    agoraDeparturesQuery.error,
  );

  const airportDetail = useMemo(() => {
    if (!selectedAirportDetail) {
      return null;
    }

    const coordinates = SPANISH_AIRPORT_COORDINATES_BY_OACI.get(selectedAirportDetail);
    if (!coordinates) {
      return null;
    }

    const byRunway = runwayStatsByAirport.get(selectedAirportDetail) ?? new Map();
    const runwayStats = Array.from(byRunway.entries())
      .map(([runway, stat]) => ({
        runway,
        changes: stat.changes,
        mismatches: stat.mismatches,
        allCoincide: stat.mismatches === 0,
      }))
      .sort((left, right) => left.runway.localeCompare(right.runway));

    return {
      oaci: selectedAirportDetail,
      name: coordinates.name,
      runwayStats,
    };
  }, [selectedAirportDetail, runwayStatsByAirport]);

  return (
    <Flex flexDirection="column" gap={12} padding={16} style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
      <Heading level={2} as="h1">
        Mapa de cambios de configuración
      </Heading>

      {hasError && (
        <MessageContainer variant="critical">
          <MessageContainer.Prefix />
          <MessageContainer.Title>Error cargando datos de Dynatrace</MessageContainer.Title>
          <MessageContainer.Description>
            {
              changesQuery.error?.message ??
              flightsQuery.error?.message ??
              agoraArrivalsQuery.error?.message ??
              agoraDeparturesQuery.error?.message ??
              airportOptionsQuery.error?.message ??
              "Error inesperado"
            }
          </MessageContainer.Description>
        </MessageContainer>
      )}

      {!hasError && missingCoordinateAirports.length > 0 && (
        <MessageContainer variant="warning">
          <MessageContainer.Prefix />
          <MessageContainer.Title>Coordenadas de aeropuerto no disponibles</MessageContainer.Title>
          <MessageContainer.Description>
            {buildMissingCoordinatesMessage(missingCoordinateAirports)}
          </MessageContainer.Description>
        </MessageContainer>
      )}

      {isLoading && (
        <Flex alignItems="center" gap={12}>
          <ProgressCircle size="small" />
          <Paragraph>Cargando mapa de aeropuertos...</Paragraph>
        </Flex>
      )}

      {!isLoading && !hasError && points.length === 0 && (
        <MessageContainer variant="neutral">
          <MessageContainer.Prefix />
          <MessageContainer.Title>Sin datos para representar</MessageContainer.Title>
          <MessageContainer.Description>
            No se detectaron aeropuertos con cambios de configuración en el rango seleccionado.
          </MessageContainer.Description>
        </MessageContainer>
      )}

      {!hasError && points.length > 0 && (
        <Flex alignItems="center" gap={16} style={{ marginLeft: "auto", marginRight: "auto" }}>
          <Flex alignItems="center" gap={6}>
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                backgroundColor: "#2E7D32",
                display: "inline-block",
              }}
            />
            <Paragraph>Verde: todos los cambios coinciden con AGORA</Paragraph>
          </Flex>
          <Flex alignItems="center" gap={6}>
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                backgroundColor: "#C41439",
                display: "inline-block",
              }}
            />
            <Paragraph>Rojo: existe al menos un cambio no coincidente con AGORA</Paragraph>
          </Flex>
        </Flex>
      )}

      {!hasError && !isLoading && (
        <Flex justifyContent="center">
          <Paragraph>
            Haz click en un aeropuerto para ver detalle de pistas y cambios de configuración.
          </Paragraph>
        </Flex>
      )}

      <div style={{ display: "flex", justifyContent: "center" }}>
        <div
          style={{
            width: "min(100%, 1120px)",
            height: 820,
            border: "1px solid rgba(0, 0, 0, 0.18)",
            borderRadius: 10,
            overflow: "hidden",
            boxShadow: "0 8px 20px rgba(0, 0, 0, 0.12)",
            backgroundColor: "#ffffff",
          }}
        >
        <MapView
          height={820}
          loading={isLoading}
          initialViewState={{ latitude: 36.6, longitude: -7.6, zoom: 4.15 }}
        >
          <BaseLayer include={["ES"]} />
          <MapView.Zoom />

          {points.map((point) => (
            <AirportMarker key={point.oaci} point={point} onSelectAirport={setSelectedAirportDetail} />
          ))}
        </MapView>
        </div>
      </div>

      {airportDetail && (
        <Flex flexDirection="column" gap={12}>
          <Flex alignItems="center" justifyContent="space-between">
            <Heading level={3} as="h2">
              Detalle del aeropuerto {airportDetail.name} ({airportDetail.oaci})
            </Heading>
            <Button
              onClick={() => setSelectedAirportDetail(null)}
              variant="default"
              color="neutral"
              size="default"
            >
              Cerrar detalles
            </Button>
          </Flex>

          <Flex flexDirection="column" gap={6} style={{ width: "min(100%, 980px)", margin: "0 auto" }}>
            {airportDetail.runwayStats.length === 0 ? (
              <MessageContainer variant="neutral">
                <MessageContainer.Prefix />
                <MessageContainer.Title>Sin pistas con cambios en este aeropuerto</MessageContainer.Title>
                <MessageContainer.Description>
                  No se detectaron cambios de configuración por pista para el rango temporal seleccionado.
                </MessageContainer.Description>
              </MessageContainer>
            ) : (
              airportDetail.runwayStats.map((runway) => (
                <Flex
                  key={runway.runway}
                  alignItems="center"
                  justifyContent="space-between"
                  style={{
                    border: "1px solid rgba(0, 0, 0, 0.12)",
                    borderRadius: 8,
                    padding: "8px 12px",
                    backgroundColor: "#fff",
                  }}
                >
                  <Paragraph>
                    <Strong>Pista {runway.runway}</Strong>
                  </Paragraph>
                  <Paragraph>
                    Cambios: {runway.changes} | No coincidentes: {runway.mismatches} | Estado: {runway.allCoincide ? "Todos coinciden" : "Hay discrepancias"}
                  </Paragraph>
                </Flex>
              ))
            )}
          </Flex>
        </Flex>
      )}
    </Flex>
  );
};
