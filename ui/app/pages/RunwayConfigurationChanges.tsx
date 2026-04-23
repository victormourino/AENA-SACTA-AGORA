import React, { useEffect, useMemo, useRef, useState } from "react";

import type { Timeframe } from "@dynatrace/strato-components/core";
import { MessageContainer, ProgressCircle } from "@dynatrace/strato-components/content";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Tooltip } from "@dynatrace/strato-components/overlays";
import { DataTable, type DataTableColumnDef } from "@dynatrace/strato-components/tables";
import { Heading, List, Paragraph, Strong } from "@dynatrace/strato-components/typography";
import Colors from "@dynatrace/strato-design-tokens/colors";
import { useDql } from "@dynatrace-sdk/react-hooks";
import { HelpIcon } from "@dynatrace/strato-icons";
import {
  getAgoraArrivalsDqlParams,
  getAgoraDeparturesDqlParams,
  getRunwayChangesDqlParams,
  getFlightMovementsDqlParams,
} from "../data/timeframeQueries";
import {
  correlateRunwayChanges,
  normalizeAgoraRunwayConfigurations,
  normalizeFlightMovements,
  normalizeRunwayChanges,
} from "../domain/correlateOperations";
import { buildAvailableOaciOptions, buildAvailableRunwayOptions } from "../domain/viewOptions";
import type { CorrelatedRunwayChange } from "../domain/types";

interface RunwayConfigurationChangesProps {
  timeframe: Timeframe | null;
  selectedOaci: string | null;
  selectedRunway: string | null;
  onAirportOptionsChange: (options: string[]) => void;
  onRunwayOptionsChange: (options: string[]) => void;
  refreshNonce: number;
}

const operationLegendTooltip = (
  <div style={{ maxWidth: 460 }}>
    <List>
      <li>
        <Paragraph>
          <Strong>Llegadas:</Strong> hay al menos una llegada en la ventana entre un cambio y el siguiente.
        </Paragraph>
      </li>
      <li>
        <Paragraph>
          <Strong>Salidas:</Strong> hay al menos una salida en la ventana entre un cambio y el siguiente.
        </Paragraph>
      </li>
      <li>
        <Paragraph>
          <Strong>Llegadas y salidas:</Strong> aparecen llegadas y salidas en la misma ventana.
        </Paragraph>
      </li>
      <li>
        <Paragraph>
          <Strong>Sin vuelos en OACI/Pista:</Strong> no existe ningún movimiento para esa combinación OACI + pista en el conjunto de datos.
        </Paragraph>
      </li>
      <li>
        <Paragraph>
          <Strong>Sin vuelos posteriores:</Strong> sí hay movimientos para esa OACI + pista, pero ninguno cae dentro de la ventana del cambio.
        </Paragraph>
      </li>
      <li>
        <Paragraph>
          <Strong>Datos malformados:</Strong> faltan campos clave o el timestamp no se puede interpretar.
        </Paragraph>
      </li>
      <li>
        <Paragraph>
          <Strong>Error inesperado:</Strong> valor de seguridad cuando no se pudo clasificar un caso válido.
        </Paragraph>
      </li>
    </List>
  </div>
);

const coincidenceStyles = {
  yes: {
    backgroundColor: Colors.Background.Container.Success.Default,
    color: Colors.Text.Success.Default,
  },
  no: {
    backgroundColor: Colors.Background.Container.Critical.Default,
    color: Colors.Text.Critical.Default,
  },
} as const;

const columns: DataTableColumnDef<CorrelatedRunwayChange>[] = [
  {
    id: "timestamp",
    header: "Timestamp",
    accessor: "timestamp",
    sortType: "text",
    width: "1fr",
    minWidth: 120,
  },
  {
    id: "oaci",
    header: "OACI",
    accessor: "oaci",
    sortType: "text",
    width: "1fr",
    minWidth: 120,
  },
  {
    id: "runway",
    header: "Pista",
    accessor: "runway",
    sortType: "text",
    width: "1fr",
    minWidth: 120,
  },
  {
    id: "operation",
    header: () => (
      <DataTable.DefaultCell>
        <Flex alignItems="center" gap={4}>
          <span>Operación</span>
          <Tooltip
            text={operationLegendTooltip}
            placement="bottom-start"
            fallbackPlacements={["bottom", "bottom-end", "right-start", "left-start"]}
            delay="none"
          >
            <span
              aria-label="Ver leyenda de tipos de operación"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 14,
                height: 14,
                color: "inherit",
                lineHeight: 0,
              }}
            >
              <HelpIcon style={{ width: 13, height: 13 }} />
            </span>
          </Tooltip>
        </Flex>
      </DataTable.DefaultCell>
    ),
    accessor: "operation",
    sortType: "text",
    width: "1fr",
    minWidth: 120,
  },
  {
    id: "agoraState",
    header: "Estado Agora",
    accessor: "agoraState",
    sortType: "text",
    width: "1fr",
    minWidth: 120,
  },
  {
    id: "coincidence",
    header: "Coincidencia",
    accessor: "coincidence",
    sortType: "text",
    width: "1fr",
    minWidth: 120,
    cell: ({ value }) => {
      const colorSet = value === "Sí" ? coincidenceStyles.yes : coincidenceStyles.no;

      return (
        <DataTable.DefaultCell>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "2px 10px",
              borderRadius: 999,
              fontWeight: 600,
              lineHeight: 1.4,
              ...colorSet,
            }}
          >
            {value}
          </span>
        </DataTable.DefaultCell>
      );
    },
  },
  {
    id: "capacity",
    header: "Capacidad",
    accessor: "capacity",
    sortType: "text",
    width: "1fr",
    minWidth: 120,
  },
];

export const RunwayConfigurationChanges = ({
  timeframe,
  selectedOaci,
  selectedRunway,
  onAirportOptionsChange,
  onRunwayOptionsChange,
  refreshNonce,
}: RunwayConfigurationChangesProps) => {
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const refreshInProgressRef = useRef(false);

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

    let cancelled = false;
    refreshInProgressRef.current = true;

    const refreshData = async () => {
      setIsManualRefreshing(true);
      try {
        const minVisibleLoading = new Promise((resolve) => {
          setTimeout(resolve, 900);
        });

        await Promise.all([
          airportOptionsQuery.forceRefetch(),
          changesQuery.forceRefetch(),
          flightsQuery.forceRefetch(),
          agoraArrivalsQuery.forceRefetch(),
          agoraDeparturesQuery.forceRefetch(),
          minVisibleLoading,
        ]);
      } finally {
        refreshInProgressRef.current = false;
        if (!cancelled) {
          setIsManualRefreshing(false);
        }
      }
    };

    void refreshData();

    return () => {
      cancelled = true;
    };
  }, [refreshNonce]);

  const hasAgoraError = Boolean(agoraArrivalsQuery.error || agoraDeparturesQuery.error);
  const hasError = Boolean(changesQuery.error || flightsQuery.error || hasAgoraError);
  const isQueriesFetching =
    changesQuery.isFetching ||
    flightsQuery.isFetching ||
    agoraArrivalsQuery.isFetching ||
    agoraDeparturesQuery.isFetching;
  const isLoading =
    isManualRefreshing ||
    isQueriesFetching;
  const showInlineLoading = !isManualRefreshing && isQueriesFetching;

  const airportOptionRecords = airportOptionsQuery.data?.records ?? [];
  const changesRecords = changesQuery.data?.records ?? [];
  const flightsRecords = flightsQuery.data?.records ?? [];
  const agoraArrivalsRecords = agoraArrivalsQuery.data?.records ?? [];
  const agoraDeparturesRecords = agoraDeparturesQuery.data?.records ?? [];

  const normalizedAirportChanges = useMemo(
    () => normalizeRunwayChanges(airportOptionRecords),
    [airportOptionRecords],
  );

  const normalizedChanges = useMemo(
    () => normalizeRunwayChanges(changesRecords),
    [changesRecords],
  );

  const normalizedFlights = useMemo(
    () => normalizeFlightMovements(flightsRecords),
    [flightsRecords],
  );

  const normalizedAgoraConfigurations = useMemo(
    () => normalizeAgoraRunwayConfigurations([...agoraArrivalsRecords, ...agoraDeparturesRecords]),
    [agoraArrivalsRecords, agoraDeparturesRecords],
  );

  const rows = useMemo(() => {
    const filteredChanges = selectedRunway
      ? normalizedChanges.filter((change) => change.runway === selectedRunway)
      : normalizedChanges;

    const filteredFlights = selectedRunway
      ? normalizedFlights.filter((flight) => flight.runway === selectedRunway)
      : normalizedFlights;

    const filteredAgoraConfigurations = selectedRunway
      ? normalizedAgoraConfigurations.filter((configuration) => configuration.runway === selectedRunway)
      : normalizedAgoraConfigurations;

    const correlated = correlateRunwayChanges(
      filteredChanges,
      filteredFlights,
      filteredAgoraConfigurations,
    );

    return correlated;
  }, [
    normalizedChanges,
    normalizedFlights,
    normalizedAgoraConfigurations,
    selectedRunway,
  ]);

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

  return (
    <Flex flexDirection="column" gap={12} padding={16} style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
      <Heading level={2} as="h1">
        Cambios de configuración de pistas
      </Heading>

      {hasError && (
        <MessageContainer variant="critical">
          <MessageContainer.Prefix />
          <MessageContainer.Title>
            Error cargando datos de Dynatrace
          </MessageContainer.Title>
          <MessageContainer.Description>
            {
              changesQuery.error?.message ??
              flightsQuery.error?.message ??
              agoraArrivalsQuery.error?.message ??
              agoraDeparturesQuery.error?.message ??
              "Error inesperado"
            }
          </MessageContainer.Description>
        </MessageContainer>
      )}

      {showInlineLoading && (
        <Flex alignItems="center" gap={12}>
          <ProgressCircle size="small" />
          <Paragraph>Cargando queries y correlacionando resultados...</Paragraph>
        </Flex>
      )}

      {!isLoading && !hasError && rows.length === 0 && (
        <MessageContainer variant="neutral">
          <MessageContainer.Prefix />
          <MessageContainer.Title>Sin resultados</MessageContainer.Title>
          <MessageContainer.Description>
            No se encontraron cambios de configuración en el rango temporal seleccionado.
          </MessageContainer.Description>
        </MessageContainer>
      )}

      <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
        <DataTable
          columns={columns}
          data={rows}
          fullWidth
          fullHeight
          sortable
          rowId={(row) => row.id}
          variant={{
            rowDensity: "default",
            rowSeparation: "zebraStripes",
            verticalDividers: true,
            contained: true,
          }}
          loading={isLoading}
        />

        {isManualRefreshing && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: Colors.Background.Surface.Backdrop,
              pointerEvents: "none",
              zIndex: 20,
            }}
          >
            <Flex
              alignItems="center"
              gap={12}
              style={{
                background: Colors.Background.Surface.Default,
                borderRadius: 8,
                padding: "10px 14px",
                boxShadow: "0 4px 12px rgba(47, 47, 79, 0.16)",
              }}
            >
              <ProgressCircle size="large" />
              <Paragraph>Actualizando datos de la tabla...</Paragraph>
            </Flex>
          </div>
        )}
      </div>
    </Flex>
  );
};
