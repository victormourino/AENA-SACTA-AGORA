export interface AirportCoordinate {
  oaci: string;
  name: string;
  latitude: number;
  longitude: number;
}

const AIRPORT_COORDINATES: AirportCoordinate[] = [
  { oaci: "LEMD", name: "Madrid-Barajas", latitude: 40.4722, longitude: -3.5608 },
  { oaci: "LEBL", name: "Barcelona-El Prat", latitude: 41.2971, longitude: 2.0785 },
  { oaci: "LEPA", name: "Palma de Mallorca", latitude: 39.5517, longitude: 2.7388 },
  { oaci: "LEIB", name: "Ibiza", latitude: 38.8729, longitude: 1.3731 },
  { oaci: "LEMH", name: "Menorca", latitude: 39.8626, longitude: 4.2186 },
  { oaci: "LEVC", name: "Valencia", latitude: 39.4893, longitude: -0.4816 },
  { oaci: "LEAL", name: "Alicante-Elche", latitude: 38.2822, longitude: -0.5582 },
  { oaci: "LEMG", name: "Malaga-Costa del Sol", latitude: 36.6749, longitude: -4.4991 },
  { oaci: "LEGR", name: "Granada", latitude: 37.1887, longitude: -3.7774 },
  { oaci: "LEJR", name: "Jerez", latitude: 36.7446, longitude: -6.06 },
  { oaci: "LEZL", name: "Sevilla", latitude: 37.4179, longitude: -5.8931 },
  { oaci: "LECO", name: "A Coruna", latitude: 43.3021, longitude: -8.3773 },
  { oaci: "LEST", name: "Santiago-Rosalía de Castro", latitude: 42.8963, longitude: -8.4151 },
  { oaci: "LEVX", name: "Vigo", latitude: 42.2318, longitude: -8.6268 },
  { oaci: "LEAS", name: "Asturias", latitude: 43.5636, longitude: -6.0346 },
  { oaci: "LEBB", name: "Bilbao", latitude: 43.3011, longitude: -2.9106 },
  { oaci: "LESO", name: "San Sebastian", latitude: 43.3565, longitude: -1.7906 },
  { oaci: "LEVT", name: "Vitoria", latitude: 42.8828, longitude: -2.7245 },
  { oaci: "LEPP", name: "Pamplona", latitude: 42.7700, longitude: -1.6463 },
  { oaci: "LEZG", name: "Zaragoza", latitude: 41.6662, longitude: -1.0416 },
  { oaci: "LEVD", name: "Valladolid", latitude: 41.7061, longitude: -4.8519 },
  { oaci: "LEBZ", name: "Badajoz", latitude: 38.8913, longitude: -6.8213 },
  { oaci: "LELN", name: "Leon", latitude: 42.5890, longitude: -5.6556 },
  { oaci: "LESA", name: "Salamanca", latitude: 40.9521, longitude: -5.5019 },
  { oaci: "LEAB", name: "Albacete", latitude: 38.9485, longitude: -1.8635 },
  { oaci: "LEHC", name: "Huesca-Pirineos", latitude: 42.0761, longitude: -0.3167 },
  { oaci: "LERJ", name: "Logrono-Agoncillo", latitude: 42.4542, longitude: -2.3208 },
  { oaci: "LECH", name: "Castellon", latitude: 40.2139, longitude: 0.0733 },
  { oaci: "LEGE", name: "Girona-Costa Brava", latitude: 41.9010, longitude: 2.7605 },
  { oaci: "LERS", name: "Reus", latitude: 41.1474, longitude: 1.1672 },
  { oaci: "LEDA", name: "Lleida-Alguaire", latitude: 41.7282, longitude: 0.5350 },
  { oaci: "LEMI", name: "Region de Murcia", latitude: 37.8030, longitude: -1.1256 },
  { oaci: "GCLP", name: "Gran Canaria", latitude: 27.9319, longitude: -15.3866 },
  { oaci: "GCTS", name: "Tenerife Sur", latitude: 28.0445, longitude: -16.5725 },
  { oaci: "GCXO", name: "Tenerife Norte", latitude: 28.4827, longitude: -16.3415 },
  { oaci: "GCFV", name: "Fuerteventura", latitude: 28.4527, longitude: -13.8638 },
  { oaci: "GCRR", name: "Lanzarote", latitude: 28.9455, longitude: -13.6052 },
  { oaci: "GCLA", name: "La Palma", latitude: 28.6265, longitude: -17.7556 },
  { oaci: "GCHI", name: "El Hierro", latitude: 27.8148, longitude: -17.8871 },
  { oaci: "GCGM", name: "La Gomera", latitude: 28.0296, longitude: -17.2146 },
  { oaci: "GECE", name: "Ceuta Heliport", latitude: 35.8921, longitude: -5.3068 },
  { oaci: "GEML", name: "Melilla", latitude: 35.2798, longitude: -2.9563 },
];

export const SPANISH_AIRPORT_COORDINATES_BY_OACI = new Map(
  AIRPORT_COORDINATES.map((airport) => [airport.oaci, airport] as const),
);
