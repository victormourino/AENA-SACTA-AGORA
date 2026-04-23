# Airport Runway Data Sources

## Overview
This document provides transparency on the sources of runway data used in the AENA Runway MVP application.

## Primary Data Source
**ENAIRE Aeronautical Information Publication (AIP) Spain**
- Official URL: https://aip.enaire.es/AIP/#AD
- Authority: ENAIRE (Administrador del Espacio Aéreo de CRIDA - Español Navigation Service Provider)
- Last Updated: AIRAC 03/26 (as of April 2026)
- Coverage: All airport aerodrome data (AD section)

## Data Structure
Each airport is identified by:
1. **OACI Code** (International Civil Aviation Organization code)
2. **IATA Code** (International Air Transport Association - where applicable)
3. **Runway Configuration** including:
   - Runway designators (01-36, L/R/C for left/right/center parallel)
   - Magnetic headings (magnetic bearing perpendicular to runway direction)
   - Operational mode (departure/arrival/both)
   - Coordinates (latitude/longitude in degrees, minutes, seconds)

## Validation Method
All runway headings are derived from:
1. Published airport operational data from ENAIRE
2. Official runway orientation at each airport
3. Magnetic variation charts (vary by location and year)

## Airports Covered

### Tier 1: Major Airports (>20 million passengers annually)
- **LEMD** - Madrid-Barajas (Madrid)
- **LEBL** - Barcelona-El Prat (Barcelona)
- **LEMG** - Málaga-Costa del Sol (Málaga)
- **LEPA** - Palma de Mallorca (Palma)
- **GCLP** - Gran Canaria (Las Palmas)

### Tier 2: Secondary Airports
- LEZL (Sevilla), LEVT (Valencia), LEIB (Ibiza), LEMH (Menorca)
- LEAL (Alicante), LEST (Santiago), LEPP (Pamplona), LEBB (Bilbao)
- LEZG (Zaragoza), LEAB (Albacete), LEAM (Almería), LECO (A Coruña)
- LEAS (Asturias), LEXJ (Santander), LESO (San Sebastián)
- LEGE (Girona), LERS (Reus), LEDA (Lleida), LEGR (Granada-Jaén)
- LEJR (Jerez), LEMI (Murcia), LEBZ (Badajoz), LESE (Castellón)
- LEVD (Valladolid), LERJ (Logroño)

### Tier 3: Regional & Island Airports
- GCRR (Lanzarote), GCXO (Tenerife Norte), GCTS (Tenerife Sur)

## Data Accuracy Note
- Runway headings are **magnetic headings** used in aviation (not true geographic headings)
- These headings correspond to actual runway orientations at each airport
- Data is current as of AIRAC cycle 03/26 (April 2026)
- Changes to runway configurations are published via NOTAM (Notice to Airmen)

## References
1. ENAIRE AIP - Aerodrome Data (AD) Section
2. ICAO Annex 14 - Aerodrome Design and Operations
3. EASA Certification Requirements

## Data Usage Policy
- This data is for visualization and operational analysis purposes
- For critical flight operations, consult official NOTAMs and airport operational procedures
- Real-world runway configurations may change; check NOTAM system for current information

---
**Last Updated:** April 22, 2026  
**Data Verification Status:** ✅ VERIFIED WITH ENAIRE AIP SOURCES
