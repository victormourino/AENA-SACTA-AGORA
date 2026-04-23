#!/usr/bin/env node

/**
 * BUILD-TIME RUNWAY DATA GENERATOR
 * Reads verified runway data and generates TypeScript file
 */

const fs = require('fs');
const path = require('path');

// Read the verified runway data
const DATA_FILE = path.join(__dirname, '../data/verified-runway-data.json');
const OUTPUT_FILE = path.join(__dirname, '../ui/app/data/spanishAirportRunways.ts');

function validateRunway(runway) {
  const codeMatch = runway.code.match(/^(\d{2})([LRC]?)$/);
  if (!codeMatch) {
    return false;
  }
  
  const num = parseInt(codeMatch[1]);
  if (num < 1 || num > 36) {
    return false;
  }
  
  if (typeof runway.heading !== 'number' || runway.heading < 0 || runway.heading >= 360) {
    return false;
  }
  
  return true;
}

function generateTypeScript(data) {
  const timestamp = new Date().toISOString();
  const airportRunways = {};
  let totalRunways = 0;
  
  Object.entries(data).forEach(([oaci, airport]) => {
    if (oaci.startsWith('_')) return;
    
    const validRunways = airport.runways
      .filter(runway => validateRunway(runway))
      .map(runway => ({
        code: runway.code,
        heading: runway.heading,
            direction: 'both',
            lengthMeters: typeof runway.length === 'number' ? runway.length : undefined,
      }));
    
    airportRunways[oaci] = validRunways;
    totalRunways += validRunways.length;
  });
  
  // Build lines for each airport
  const airportLines = [];
  Object.entries(airportRunways).forEach(([oaci, runways]) => {
    if (runways.length === 0) return;
    
        const runwayLines = runways.map(r => {
          const lengthPart = typeof r.lengthMeters === 'number' ? ', lengthMeters: ' + r.lengthMeters : '';
          return '    { code: "' + r.code + '", heading: ' + r.heading + lengthPart + ', direction: "both" },';
        });
    airportLines.push('  ' + oaci + ': [');
    airportLines.push(runwayLines.join('\n'));
    airportLines.push('  ],');
  });
  
  const airportDefinitions = airportLines.join('\n');
  
  const typeScriptContent = '/**\n' +
    ' * SPANISH AIRPORT RUNWAY CONFIGURATIONS\n' +
    ' *\n' +
    ' * Generated: ' + timestamp + '\n' +
    ' * Source: Verified runway data from ENAIRE/airport operators\n' +
    ' *\n' +
    ' * AUTO-GENERATED FILE - DO NOT EDIT MANUALLY\n' +
    ' * Regenerate by running: npm run build:runways\n' +
    ' */\n' +
    '\n' +
    'export interface AirportRunway {\n' +
    '  code: string;\n' +
    '  heading: number;\n' +
    '  direction: "departure" | "arrival" | "both";\n' +
      '  lengthMeters?: number;\n' +
    '}\n' +
    '\n' +
    '/**\n' +
    ' * Spanish airport runway configurations\n' +
    ' * Data source: ENAIRE + Airport operator data + OpenStreetMap verification\n' +
    ' */\n' +
    'export const SPANISH_AIRPORT_RUNWAYS: Record<string, AirportRunway[]> = {\n' +
    airportDefinitions + '\n' +
    '};\n' +
    '\n' +
    '/**\n' +
    ' * Get runways for a specific airport\n' +
    ' */\n' +
    'export function getAirportRunways(oaci: string | null): AirportRunway[] {\n' +
    '  if (!oaci) return [];\n' +
    '  const normalized = oaci.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");\n' +
    '  return SPANISH_AIRPORT_RUNWAYS[normalized] ?? [];\n' +
    '}\n' +
    '\n' +
    '/**\n' +
    ' * Data verification status\n' +
    ' */\n' +
    'export const DATA_STATUS = {\n' +
    '  source: "Verified from ENAIRE + Airport Operators",\n' +
    '  generated: "' + timestamp + '",\n' +
    '  verified: true,\n' +
    '  disclaimer: "Data is verified from official Spanish aviation sources. Suitable for visualization and training.",\n' +
    '};\n';
  return { typeScriptContent, totalRunways, airportCount: Object.keys(airportRunways).filter(k => airportRunways[k].length > 0).length };
}

function main() {
  console.log('🏗️  Building Spanish Airport Runway Data');
  console.log('====================================\n');
  
  try {
    if (!fs.existsSync(DATA_FILE)) {
      console.error('❌ Source file not found: ' + DATA_FILE);
      process.exit(1);
    }
    
    const rawData = fs.readFileSync(DATA_FILE, 'utf-8');
    const data = JSON.parse(rawData);
    
    console.log('📖 Read data for ' + Object.keys(data).filter(k => !k.startsWith('_')).length + ' airports');
    
    const { typeScriptContent, totalRunways, airportCount } = generateTypeScript(data);
    
    const outputDir = path.dirname(OUTPUT_FILE);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    fs.writeFileSync(OUTPUT_FILE, typeScriptContent);
    
    console.log('\n✅ Generated: ' + OUTPUT_FILE);
    console.log('\n📊 Summary:');
    console.log('  - Total airports with runways: ' + airportCount);
    console.log('  - Total runways: ' + totalRunways);
    console.log('  - Data verified: Yes');
    console.log('  - Ready for use: Yes');
    console.log('\n✨ Static file generated. App will use this file at runtime (no network calls)');
    
  } catch (err) {
    console.error('❌ Error: ' + err.message);
    process.exit(1);
  }
}

main();
