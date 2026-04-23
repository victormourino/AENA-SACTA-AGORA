import { Page } from "@dynatrace/strato-components-preview/layouts";
import React, { useState } from "react";
import type { Timeframe } from "@dynatrace/strato-components/core";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Header } from "./components/Header";
import { Mapa } from "./pages/Mapa";
import { RunwayConfigurationChanges } from "./pages/RunwayConfigurationChanges";

export const App = () => {
  const [timeframe, setTimeframe] = useState<Timeframe | null>(null);
  const [selectedOaci, setSelectedOaci] = useState<string | null>(null);
  const [selectedRunway, setSelectedRunway] = useState<string | null>(null);
  const [airportOptions, setAirportOptions] = useState<string[]>([]);
  const [runwayOptions, setRunwayOptions] = useState<string[]>([]);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  const handleOaciChange = (oaci: string | null) => {
    setSelectedOaci(oaci);
    // Reset runway filter whenever airport changes.
    setSelectedRunway(null);
  };

  const handleRunwayOptionsChange = (options: string[]) => {
    setRunwayOptions(options);

    // If selected runway is no longer available in this timeframe/airport, reset it.
    setSelectedRunway((current) => (current && options.includes(current) ? current : null));
  };

  const handleRefresh = () => {
    setRefreshNonce((current) => current + 1);
  };

  const selectedSection = location.pathname.startsWith("/mapa") ? "mapa" : "tabla";

  const handleSectionChange = (section: "tabla" | "mapa") => {
    navigate(section === "mapa" ? "/mapa" : "/");
  };

  return (
    <Page>
      <Page.Header>
        <Header 
          onTimeframeChange={setTimeframe}
          selectedSection={selectedSection}
          selectedOaci={selectedOaci}
          selectedRunway={selectedRunway}
          airportOptions={airportOptions}
          runwayOptions={runwayOptions}
          onSectionChange={handleSectionChange}
          onOaciChange={handleOaciChange}
          onRunwayChange={setSelectedRunway}
          onRefresh={handleRefresh}
        />
      </Page.Header>
      <Page.Main>
        <Routes>
          <Route
            path="/"
            element={
              <RunwayConfigurationChanges 
                timeframe={timeframe}
                selectedOaci={selectedOaci}
                selectedRunway={selectedRunway}
                onAirportOptionsChange={setAirportOptions}
                onRunwayOptionsChange={handleRunwayOptionsChange}
                refreshNonce={refreshNonce}
              />
            }
          />
          <Route
            path="/mapa"
            element={
              <Mapa
                timeframe={timeframe}
                selectedOaci={selectedOaci}
                selectedRunway={selectedRunway}
                onAirportOptionsChange={setAirportOptions}
                onRunwayOptionsChange={handleRunwayOptionsChange}
                refreshNonce={refreshNonce}
              />
            }
          />
        </Routes>
      </Page.Main>
    </Page>
  );
};
