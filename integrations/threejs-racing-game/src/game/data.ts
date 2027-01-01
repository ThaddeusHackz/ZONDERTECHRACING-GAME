export type Kind = 'suv' | 'boxy' | 'pickup' | 'tipper' | 'tractor' | 'bus';

export interface Vehicle {
  id: string; name: string; cls: string; kind: Kind; color: string;
  L: number; W: number; H: number; r: number;
  speed: number; accel: number; handling: number;
}

const v = (id: string, name: string, cls: string, kind: Kind, color: string, L: number, W: number, H: number, r: number, speed: number, accel: number, handling: number): Vehicle =>
  ({ id, name, cls, kind, color, L, W, H, r, speed, accel, handling });

export const VEHICLES: Vehicle[] = [
  v('tiggo2', 'Chery Tiggo 2 Pro', 'Compact crossover', 'suv', '#e76b24', 4.2, 1.86, 1.57, .38, 7, 7, 9),
  v('tiggo8', 'Chery Tiggo 8 Pro', '7-seat mid-size SUV', 'suv', '#e9eef4', 4.72, 1.95, 1.72, .42, 8, 7, 7),
  v('tiggo9', 'Chery Tiggo 9', 'Flagship luxury SUV', 'suv', '#1b2b55', 4.82, 2.0, 1.7, .43, 9, 8, 7),
  v('icaur03', 'iCAUR 03 EV', 'Electric boxy 4x4', 'boxy', '#24c7a4', 4.41, 1.98, 1.71, .43, 8, 10, 8),
  v('v23', 'iCAUR V23 EV', 'Retro electric 4x4', 'boxy', '#e2b44c', 4.22, 1.98, 1.82, .44, 7, 9, 8),
  v('jolion', 'Haval Jolion', 'Urban SUV', 'suv', '#b0122f', 4.47, 1.9, 1.62, .4, 8, 7, 10),
  v('tank', 'GWM Tank 300', 'Off-road 4x4', 'boxy', '#5d6b3f', 4.76, 2.02, 1.9, .48, 8, 8, 8),
  v('poer', 'GWM Poer Pickup', 'Double-cab pickup', 'pickup', '#c9ced6', 5.41, 1.98, 1.86, .46, 8, 7, 6),
  v('howo-tractor', 'Sinotruk HOWO Tractor', '6x4 tractor head', 'tractor', '#b91f16', 6.9, 2.5, 3.5, .56, 7, 5, 5),
  v('howo-tipper', 'Sinotruk HOWO Tipper', '8x4 heavy tipper', 'tipper', '#f2b60d', 8.6, 2.5, 3.4, .56, 6, 5, 4),
  v('yutong', 'Yutong Coach', 'Intercity luxury coach', 'bus', '#1565d8', 11, 2.55, 3.5, .52, 7, 5, 5),
];

export type RouteId = 'motorway' | 'tema' | 'coastal';
export const ROUTES: { id: RouteId; name: string; sub: string; signs: string[] }[] = [
  { id: 'motorway', name: 'Accra–Tema Motorway', sub: 'N1 · fast sweepers', signs: ['N1   TEMA  ↑', 'COMMUNITY 18  ↗', 'ACCRA  ↑', 'SPINTEX  ↗', 'TETTEH QUARSHIE  ↑'] },
  { id: 'tema', name: 'Tema Harbour', sub: 'Cranes & containers', signs: ['TEMA PORT · GATE 01', 'COMMUNITY 1  ↗', 'ACCRA / N1  ↑', 'TEMA QUAYSIDE', 'FISHING HARBOUR  ↗'] },
  { id: 'coastal', name: 'Coastal Trial', sub: 'Ocean road · tight', signs: ['LABADI BEACH  ↗', 'OSU  ↑', 'NUNGUA  ↑', 'TESHIE  ↗', 'SAKUMONO LAGOON'] },
];

export type SkyId = 'sunset' | 'night' | 'day' | 'storm';
export const SKIES: { id: SkyId; name: string; icon: string }[] = [
  { id: 'sunset', name: 'Golden Hour', icon: '🌇' },
  { id: 'night', name: 'Neon Night', icon: '🌃' },
  { id: 'day', name: 'High Noon', icon: '☀️' },
  { id: 'storm', name: 'Monsoon', icon: '⛈️' },
];

export interface Settings {
  vehicle: string; paint: string; route: RouteId; sky: SkyId; pace: number; laps: number; low: boolean;
}
