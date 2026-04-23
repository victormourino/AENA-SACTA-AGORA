import React, { useState } from "react";
import type { Timeframe } from "@dynatrace/strato-components/core";
import { TimeframeSelector } from "@dynatrace/strato-components/filters";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { Button } from "@dynatrace/strato-components/buttons";
import { Select } from "@dynatrace/strato-components/forms";
import { LocationMarkerIcon, TableIcon } from "@dynatrace/strato-icons";

type SectionName = "tabla" | "mapa";

interface HeaderProps {
  onTimeframeChange: (timeframe: Timeframe | null) => void;
  selectedSection: SectionName;
  selectedOaci: string | null;
  selectedRunway: string | null;
  airportOptions: string[];
  runwayOptions: string[];
  onSectionChange: (section: SectionName) => void;
  onOaciChange: (oaci: string | null) => void;
  onRunwayChange: (runway: string | null) => void;
  onRefresh: () => void | Promise<void>;
}

export const Header = ({ 
  onTimeframeChange, 
  selectedSection,
  selectedOaci, 
  selectedRunway,
  airportOptions,
  runwayOptions,
  onSectionChange,
  onOaciChange,
  onRunwayChange,
  onRefresh
}: HeaderProps) => {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <Flex
      flexDirection="column"
      padding={16}
      gap={8}
      justifyContent="space-between"
    >
      <Flex
        alignItems="center"
        gap={8}
        padding={4}
        style={{
          borderRadius: 12,
          border: "1px solid rgba(0, 0, 0, 0.12)",
          background: "rgba(255, 255, 255, 0.85)",
          width: "fit-content",
          boxShadow: "0 2px 10px rgba(0, 0, 0, 0.08)",
        }}
      >
        <Button
          variant={selectedSection === "tabla" ? "emphasized" : "default"}
          color="neutral"
          onClick={() => onSectionChange("tabla")}
          aria-label="Ir a la vista de tabla"
          style={{ minHeight: 40, minWidth: 132, fontWeight: 600 }}
        >
          <Button.Prefix>
            <TableIcon />
          </Button.Prefix>
          Tabla
        </Button>

        <Button
          variant={selectedSection === "mapa" ? "emphasized" : "default"}
          color="neutral"
          onClick={() => onSectionChange("mapa")}
          aria-label="Ir a la vista de mapa"
          style={{ minHeight: 40, minWidth: 132, fontWeight: 600 }}
        >
          <Button.Prefix>
            <LocationMarkerIcon />
          </Button.Prefix>
          Mapa
        </Button>
      </Flex>

      {/* Title and description */}
      <Flex
        flexDirection="row"
        justifyContent="space-between"
        alignItems="flex-start"
        gap={16}
        flexWrap="wrap"
      >
        <Flex flexDirection="column" gap={4}>
          <Heading level={3} as="h2">
            Configuración de Pistas
          </Heading>
          <Paragraph>Cambios en la configuración de pistas a partir de información de SACTA/AGORA</Paragraph>
        </Flex>

        {/* Controls - airport filter, timeframe selector, and refresh button */}
        <Flex
          gap={8}
          alignItems="center"
          justifyContent="flex-end"
          flexWrap="wrap"
          style={{ maxWidth: "100%" }}
        >
          <Select<string>
            value={selectedOaci ?? undefined}
            onChange={(value) => onOaciChange(value ?? null)}
            clearable
          >
            <Select.Trigger placeholder="Filtrar por aeropuerto" width="220px">
              {selectedOaci ?? undefined}
            </Select.Trigger>
            <Select.Content>
              {airportOptions.map((oaci) => (
                <Select.Option key={oaci} value={oaci} textValue={oaci}>
                  {oaci}
                </Select.Option>
              ))}
            </Select.Content>
          </Select>

          {selectedOaci && (
            <Select<string>
              value={selectedRunway ?? undefined}
              onChange={(value) => onRunwayChange(value ?? null)}
              clearable
            >
              <Select.Trigger placeholder="Filtrar por pista" width="200px">
                {selectedRunway ?? undefined}
              </Select.Trigger>
              <Select.Content>
                {runwayOptions.map((runway) => (
                  <Select.Option key={runway} value={runway} textValue={runway}>
                    {runway}
                  </Select.Option>
                ))}
              </Select.Content>
            </Select>
          )}

          <TimeframeSelector
            defaultValue={{ from: "now-24h", to: "now" }}
            onChange={onTimeframeChange}
            aria-label="Select time range for runway operations"
          />

          <Button
            onClick={() => {
              void handleRefresh();
            }}
            loading={isRefreshing}
            color="neutral"
            size="default"
          >
            Refresh
          </Button>
        </Flex>
      </Flex>
    </Flex>
  );
};
