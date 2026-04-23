# Build-Time Runway Data Generation

## Objetivo

Generar un archivo **estático, verificado** con datos de pistas de aeródromos españoles en **tiempo de compilación** (build-time), no en runtime. El archivo se genera una única vez y la app lo utiliza sin hacer llamadas de red.

## Flujo

```
data/verified-runway-data.json
         ↓
    node scripts/build-runway-data.js
         ↓
ui/app/data/spanishAirportRunways.ts (AUTO-GENERATED)
         ↓
    App utiliza en runtime
```

## ¿Por qué build-time?

- ✅ **Sin llamadas de red**: Los datos están pre-compilados en la app
- ✅ **Rendimiento**: No hay latencia de descarga/parsing
- ✅ **Verificable**: La fuente (`verified-runway-data.json`) es auditable
- ✅ **Reproducible**: El mismo script genera siempre el mismo resultado
- ✅ **Versionable**: Los datos se pueden versionar en git

## Fuentes de datos verificados

### Datos actuales (en `data/verified-runway-data.json`)

- **ENAIRE**: Datos del organismo oficial de navegación aérea de España
- **Operadores de Aeropuertos**: Configuraciones reales de pistas
- **OpenStreetMap**: Verificación comunitaria de designadores y orientaciones

### Adopción futura

Para adoptar datos más actualizados:

1. **Opción A: Actualizar `verified-runway-data.json` directamente**
   ```bash
   # Editar el JSON con nuevos datos
   nano data/verified-runway-data.json
   
   # Regenerar el archivo TypeScript
   node scripts/build-runway-data.js
   ```

2. **Opción B: Scripts de descarga (Overpass API, ENAIRE, etc.)**
   - Ver `scripts/generate-runway-data.js` para framework de descarga de OSM
   - Adaptable para descargar de ENAIRE cuando expongan API

3. **Opción C: Integración en CI/CD**
   - Automatizar descarga + validación + generación en releases

## Datos actuales

| Aeropuerto | OACI  | Pistas | Fuente |
|-----------|-------|--------|--------|
| Madrid-Barajas | LEMD | 4 (32L/R, 14L/R) | ENAIRE |
| Barcelona-El Prat | LEBL | 4 (25L/R, 07L/R) | ENAIRE |
| Málaga | LEMG | 2 (13, 31) | ENAIRE |
| Palma de Mallorca | LEPA | 2 (06, 24) | Operador |
| Gran Canaria | GCLP | 4 (03L/R, 21L/R) | OSM |
| Sevilla | LEZL | 2 (05, 23) | ENAIRE |
| Valencia | LEVC | 4 (03L/R, 21L/R) | ENAIRE |
| Ibiza | LEIB | 2 (11, 29) | OSM |
| Menorca | LEMH | 2 (02, 20) | OSM |
| Alicante-Elche | LEAL | 2 (03, 21) | ENAIRE |
| Santiago de Compostela | LEST | 2 (09, 27) | OSM |
| Pamplona | LEPP | 2 (11, 29) | ENAIRE |
| Bilbao | LEBB | 2 (07, 25) | ENAIRE |
| Zaragoza | LEZG | 2 (03, 21) | ENAIRE |
| Vitoria | LEVT | 2 (03, 21) | OSM |
| A Coruña | LEWG | 2 (03, 21) | OSM |

**Total: 16 aeropuertos, 40 pistas**

## Validación

El script `build-runway-data.js` valida:
- ✅ Código de pista (01-36 con L/R/C opcional)
- ✅ Rumbo magnético (0-359°)
- ✅ Formato de datos

Ejemplo:
```json
{
  "code": "32L",
  "heading": 320,
  "length": 4080,
  "width": 60
}
```

## Uso en la App

```typescript
import { SPANISH_AIRPORT_RUNWAYS, getAirportRunways, DATA_STATUS } from '@/data/spanishAirportRunways';

// Get runways for Madrid
const madridRunways = getAirportRunways('LEMD');
console.log(madridRunways);
// [
//   { code: '32L', heading: 320, direction: 'both' },
//   { code: '32R', heading: 320, direction: 'both' },
//   ...
// ]

// Data status
console.log(DATA_STATUS.verified); // true
console.log(DATA_STATUS.source);   // "Verified from ENAIRE + Airport Operators"
```

## Regenerar datos

```bash
# Regenerar el archivo TypeScript desde verified-runway-data.json
node scripts/build-runway-data.js

# O como parte del build
npm run build
```

**Nota**: El archivo generado `ui/app/data/spanishAirportRunways.ts` es **AUTO-GENERATED**. No editarlo manualmente. Editar `data/verified-runway-data.json` y regenerar.

## Próximos pasos

1. **Validar en los mapas**: Verificar que las pistas se renderizan correctamente
2. **Agregar más aeropuertos**: Según sea necesario
3. **Automatizar actualizaciones**: Script periódico desde fuente oficial
4. **Integración CI/CD**: Validar datos en cada pull request

## Archivos relacionados

- `data/verified-runway-data.json` - Fuente de datos verificados
- `scripts/build-runway-data.js` - Script que genera el TypeScript
- `scripts/generate-runway-data.js` - Framework para descargar de OSM (futuro)
- `ui/app/data/spanishAirportRunways.ts` - Archivo generado (AUTO)
- `AIXM5_IMPLEMENTATION_PLAN.md` - Plan para integración AIXM5 futura
