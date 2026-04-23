# PLAN: Obtener Datos REALES de Pistas desde AIXM5 de ENAIRE

## Estado Actual (22 Abril 2026)
- **Problema Identificado**: Dataset anterior fabricado sin verificación
- **Solución en Progreso**: Transición a datos AIXM5 oficial de ENAIRE
- **Disclaimer**: El data actual es INTERIM mientras se completa la integración AIXM5

---

## Opción 1: AIXM5 de ENAIRE (LA CORRECTA)

### Localización de Datos
**Sitio Oficial**: https://aip.enaire.es/aip/DatosDigitales-es.html
- Administrador: ENAIRE (gestor del espacio aéreo español)
- Formato: AIXM5 (XML) - Estándar internacional ICAO
- Actualización: AIRAC 03/26 (cada 28 días)

### Estructura de Descarga
Cada aeródromo tiene su propio archivo AIXM5 listado como:
```
AD LEMD - MADRID/Adolfo Suárez Madrid-Barajas [AIXM5] [Metadatos]
AD LEBL - BARCELONA/Josep Tarradellas Barcelona-El Prat [AIXM5] [Metadatos]
AD LEMG - MÁLAGA/Costa del Sol [AIXM5] [Metadatos]
... etc para 40+ aeródromos españoles
```

### Desafío Técnico
1. **URLs NO directas** - Hay que hacer click descargable desde la web
2. **Formato XML verboso** - AIXM5 es complejo, no es JSON nativo
3. **Parse requerido** - Necesita script XML → JSON conversion

### Solución: Script de Descarga y Parsing
He creado `scripts/fetch-aixm5-runways.js` que:
1. Descarga AIXM5 XML por aeródromo
2. Parsea elementos `<Runway>` 
3. Extrae datos reales:
   - Designador de pista (01L, 32R, etc.)
   - Heading magnético
   - Modos operacionales
4. Genera TypeScript AirportRunway[]

### Próximos Pasos para Implementación Completa

#### Paso 1: Localizar URLs de Descarga Exactas
```bash
# Opciones:
# A) Reverse-engineer desde aip.enaire.es/aip/DatosDigitales-es.html
# B) Contactar ENAIRE para endpoints de API AIXM5
# C) Buscar OGC WFS/WMS endpoints que ENAIRE exponga
```

#### Paso 2: Descargar Archivos AIXM5
```bash
# Patrón probable:
# https://aip.enaire.es/aip/AD_[OACI].xml
# o
# https://datos.enaire.es/aip/AIXM5_[OACI].xml
# o
# Sistema de descargas por AIRAC cycle
```

#### Paso 3: Implementar Parser AIXM5 Completo
```typescript
// Estructura AIXM5 típica para runway:
// <AirportHeliport>
//   <AirportHeliportTimeSlice>
//     <Runway>
//       <Runway_designator>18L</Runway_designator>
//       <nominalLength>3500</nominalLength>
//       <magneticVariation>4.2</magneticVariation>
//       <runwayComposition>CONCRETE</runwayComposition>
//     </Runway>
//   </AirportHeliportTimeSlice>
// </AirportHeliport>
```

#### Paso 4: Integración en TypeScript
```typescript
export async function importRunwaysFromAIXM5(oaciCode: string): Promise<AirportRunway[]> {
  const aixm5Xml = await downloadAIXM5(oaciCode);
  const parsed = parseAIXM5Runways(aixm5Xml);
  return validateAndConvert(parsed);
}
```

---

## Alternativas Secundarias

### Opción 2: OGC WFS (si ENAIRE lo expone)
```
WFS = Web Feature Service (estándar OGC para datos geográficos)
Ventaja: Query directo sin descargar XML completo
URL patrón: https://[enaire]/wfs?service=WFS&request=GetFeature&typename=Runway&...
```

### Opción 3: OpenStreetMap (último recurso)
- Datos abiertos de pistas
- Menos oficial que AIXM5 ENAIRE
- Buena aproximación pero no vinculante para operaciones reales
- OSM tiene runway:ref=XX tags

---

## Requisitos de Validación

Cualquier dato de pistas debe cumplir:
1. ✅ Fuente verificable (ENAIRE, ICAO, etc.)
2. ✅ Designadores válidos (01-36, L/R/C, solo números del 01-36)
3. ✅ Headings magnéticos plausibles (0-360°)
4. ✅ Documentado con ciclo AIRAC actual
5. ✅ No fabricado o inventado

---

## Recomendación

**Implementar fetch automático desde AIXM5 de ENAIRE** cuando se localicen los endpoints exactos.
Mientras tanto, mantener disclaimer claro en UI:
- "Datos en transición desde AIXM5 de ENAIRE"
- "No usar para operaciones críticas hasta validación completa"
- Enlace a fuente oficial

---

## Referencias
- ENAIRE AIP: https://aip.enaire.es/
- AIXM5 Estándar: https://www.eurocontrol.int/AIXM
- ICAO Annex 14: Aerodrome Design and Operations
- Ciclos AIRAC: https://www.notam.faa.gov/calendar.html

**Última actualización**: 22 Abril 2026
**Estado**: En progreso - Completar integración AIXM5 cuando se localicen endpoints exactos
