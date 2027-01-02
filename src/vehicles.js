// 24-vehicle fleet from the ZonderTech build specification.
// Entries 01-10 are passenger vehicles; 11-24 are trucks, a coach bus and construction machinery.
// Masses are the specification's estimates. Torque, grip, gears, drag, redline and stats are gameplay tuning only.
// Every vehicle uses a procedural placeholder until a licensed GLB is supplied through `model`.
const ROAD_GEARS = [-3.2, 0, 5.2, 3.4, 2.4, 1.7, 1.3, 1.0, 0.8, 0.65];
const MACHINE_GEARS = [-3.0, 0, 4.2, 2.6, 1.8, 1.3];

function preset({
  blueprintRef, heroRef, id, name, cls, kind = 'suv', color,
  mass, massSource = 'ZonderTech fleet build spec', dimensions = null,
  wheelbase, wheelbaseSource = 'ZonderTech fleet build spec', drivetrain,
  torque, grip, stats, radius = 0.42, track, lift = 0.14,
  camScale = 1, cgH, steer = 1, axleZ = null, steerAxles = 1, dualFrom = null,
  tracked = false, gears, final, redline, drag
}) {
  const zs = axleZ ?? [wheelbase / 2, -wheelbase / 2];
  const wheelTrack = track ?? (dimensions ? Math.max(0.78, dimensions.width / 2 - 0.12) : 1);
  return {
    // `ref` remains the blueprint file number for compatibility with earlier tooling.
    ref: blueprintRef,
    heroRef,
    blueprintRef,
    id,
    name,
    cls,
    kind,
    color,
    mass,
    massSource,
    dimensions,
    wheelbase,
    wheelbaseSource,
    drivetrain,
    torque,
    grip,
    camScale,
    lift,
    cgH,
    steer,
    tracked,
    gears,
    final,
    redline,
    drag,
    model: null,
    assetStatus: 'procedural-placeholder',
    axles: zs.map((z, i) => ({
      z,
      track: wheelTrack,
      r: radius,
      steer: i < steerAxles,
      dual: dualFrom !== null && i >= dualFrom
    })),
    stats
  };
}

// Garage order: the ten passenger vehicles first (rival meshes use indexes 2-4), then the heavy fleet.
export const VEHICLES = [
  preset({
    blueprintRef: 43, heroRef: 1, id: 'swift', name: 'Chery Tiggo 2 Pro',
    cls: 'Compact crossover', color: 0xdedad1, kind: 'suv',
    mass: 1290, dimensions: { length: 4.20, width: 1.76, height: 1.57 },
    wheelbase: 2.555, drivetrain: 'FWD', torque: 295, grip: 1.07,
    radius: 0.335, lift: 0.14, stats: { speed: 6, accel: 6, handling: 9 }
  }),
  preset({
    blueprintRef: 44, heroRef: 2, id: 'ridge', name: 'Chery Tiggo 7 Pro Max',
    cls: 'Mid-size SUV', color: 0xdedad1, kind: 'suv',
    mass: 1540, dimensions: { length: 4.50, width: 1.84, height: 1.70 },
    wheelbase: 2.670, drivetrain: 'FWD / AWD', torque: 395, grip: 1.09,
    radius: 0.355, lift: 0.18, stats: { speed: 7, accel: 7, handling: 9 }
  }),
  preset({
    blueprintRef: 25, heroRef: 3, id: 'cape', name: 'Chery Tiggo 8 Pro',
    cls: '7-seater mid-size SUV', color: 0x0b0c0f, kind: 'suv',
    mass: 1680, dimensions: { length: 4.72, width: 1.86, height: 1.74 },
    wheelbase: 2.710, drivetrain: 'FWD / AWD', torque: 475, grip: 1.04,
    lift: 0.18, stats: { speed: 7, accel: 7, handling: 7 }
  }),
  preset({
    blueprintRef: 45, heroRef: 4, id: 'crown', name: 'Chery Tiggo 9',
    cls: 'Flagship luxury SUV', color: 0xdedad1, kind: 'suv',
    mass: 1850, dimensions: { length: 4.82, width: 1.93, height: 1.70 },
    wheelbase: 2.820, drivetrain: 'AWD', torque: 620, grip: 1.06,
    radius: 0.355, lift: 0.18, stats: { speed: 8, accel: 8, handling: 7 }
  }),
  preset({
    blueprintRef: 46, heroRef: 5, id: 'pulse', name: 'iCAUR 03 EV',
    cls: 'Electric boxy 4x4', color: 0xdedad1, kind: 'suv',
    mass: 1790, dimensions: { length: 4.41, width: 1.91, height: 1.71 },
    wheelbase: 2.715, drivetrain: 'iWD (dual AWD)', torque: 670, grip: 1.10,
    radius: 0.37, lift: 0.24, stats: { speed: 8, accel: 9, handling: 8 }
  }),
  preset({
    blueprintRef: 47, heroRef: 6, id: 'spark', name: 'iCAUR V23 EV',
    cls: 'Retro-modern electric 4x4', color: 0xdedad1, kind: 'suv',
    mass: 1720, dimensions: { length: 4.22, width: 1.91, height: 1.84 },
    wheelbase: 2.735, drivetrain: 'AWD', torque: 560, grip: 1.02,
    radius: 0.37, lift: 0.24, stats: { speed: 7, accel: 8, handling: 7 }
  }),
  preset({
    blueprintRef: 48, heroRef: 7, id: 'vista', name: 'Haval Jolion',
    cls: 'Compact urban SUV', color: 0x99354b, kind: 'suv',
    mass: 1450, dimensions: { length: 4.47, width: 1.84, height: 1.62 },
    wheelbase: 2.700, drivetrain: 'FWD', torque: 360, grip: 1.12,
    lift: 0.16, stats: { speed: 7, accel: 7, handling: 10 }
  }),
  preset({
    blueprintRef: 26, heroRef: 8, id: 'tank300', name: 'GWM Tank 300',
    cls: 'Heavy off-road 4x4', color: 0xe76b24, kind: 'suv',
    mass: 2150, dimensions: { length: 4.76, width: 1.93, height: 1.90 },
    wheelbase: 2.750, drivetrain: 'Part-time 4WD', torque: 710, grip: 1.11,
    radius: 0.42, lift: 0.25, camScale: 1.17, cgH: 0.62, steer: 0.92,
    stats: { speed: 8, accel: 8, handling: 8 }
  }),
  preset({
    blueprintRef: 50, heroRef: 25, id: 'summit', name: 'GWM Tank 700',
    cls: 'Flagship off-road 4x4', color: 0xdedad1, kind: 'suv',
    mass: 2640, dimensions: { length: 5.09, width: 2.06, height: 1.97 },
    wheelbase: 3.000, drivetrain: '4WD hybrid', torque: 830, grip: 1.08,
    radius: 0.43, lift: 0.28, camScale: 1.2, cgH: 0.62, steer: 0.94,
    stats: { speed: 9, accel: 8, handling: 7 }
  }),
  preset({
    blueprintRef: 27, heroRef: 9, id: 'hauler', name: 'GWM Poer Pickup',
    cls: 'Double-cab 4x4 pickup', color: 0xeeeeee, kind: 'pickup',
    mass: 2080, dimensions: { length: 5.41, width: 1.93, height: 1.88 },
    wheelbase: 3.230, drivetrain: '4WD', torque: 520, grip: 0.92,
    radius: 0.42, lift: 0, camScale: 1.20,
    stats: { speed: 6, accel: 5, handling: 6 }
  }),
  preset({
    blueprintRef: 49, heroRef: 10, id: 'delta', name: 'Dongfeng Rich 6',
    cls: 'Double-cab utility pickup', color: 0xe97321, kind: 'pickup',
    mass: 1920, dimensions: { length: 5.31, width: 1.85, height: 1.81 },
    wheelbase: 3.150, drivetrain: '4WD', torque: 495, grip: 0.98,
    radius: 0.42, lift: 0, camScale: 1.20,
    stats: { speed: 6, accel: 6, handling: 7 }
  }),

  // Heavy fleet. Axle spacing for multi-axle trucks is taken from the spec's axle-to-axle figures.
  preset({
    blueprintRef: 28, heroRef: 11, id: 'howo-tx', name: 'Sinotruk HOWO TX 8x4 Tipper',
    cls: '8x4 heavy tipper', kind: 'tipper', color: 0xf8fafc,
    mass: 16500, dimensions: { length: 10.60, width: 2.55, height: 3.55 },
    wheelbase: 7.45, wheelbaseSource: 'spec axle spacing 1.95 + 4.10 + 1.40 m',
    drivetrain: '8x4 (12 wheels)', torque: 2400, grip: 0.95,
    radius: 0.55, lift: 0.5, camScale: 1.6, cgH: 0.95, steer: 0.5,
    axleZ: [3.725, 1.775, -2.325, -3.725], steerAxles: 2, dualFrom: 2,
    gears: ROAD_GEARS, final: 3.1, redline: 2600, drag: 0.9,
    stats: { speed: 4, accel: 3, handling: 3 }
  }),
  preset({
    blueprintRef: 28, heroRef: 12, id: 'howo-tractor', name: 'Sinotruk HOWO 6x4 Tractor Head',
    cls: '6x4 long-haul tractor', kind: 'tractor', color: 0xb91c1c,
    mass: 9200, dimensions: { length: 6.98, width: 2.55, height: 3.65 },
    wheelbase: 4.57, wheelbaseSource: 'spec axle spacing 3.22 + 1.35 m',
    drivetrain: '6x4 (10 wheels)', torque: 2300, grip: 0.95,
    radius: 0.55, lift: 0.45, camScale: 1.5, cgH: 0.9, steer: 0.5,
    axleZ: [2.285, -0.935, -2.285], dualFrom: 1,
    gears: ROAD_GEARS, final: 3.1, redline: 2600, drag: 0.8,
    stats: { speed: 6, accel: 4, handling: 4 }
  }),
  preset({
    blueprintRef: 28, heroRef: 13, id: 'howo-mixer', name: 'Sinotruk HOWO Concrete Mixer',
    cls: '6x4 concrete mixer', kind: 'mixer', color: 0xf8fafc,
    mass: 14800, dimensions: { length: 9.85, width: 2.55, height: 3.95 },
    wheelbase: 5.17, wheelbaseSource: 'spec axle spacing 3.82 + 1.35 m',
    drivetrain: '6x4 (10 wheels)', torque: 2300, grip: 0.95,
    radius: 0.55, lift: 0.45, camScale: 1.6, cgH: 1.0, steer: 0.5,
    axleZ: [2.585, -1.235, -2.585], dualFrom: 1,
    gears: ROAD_GEARS, final: 3.1, redline: 2600, drag: 0.9,
    stats: { speed: 4, accel: 3, handling: 3 }
  }),
  preset({
    blueprintRef: 28, heroRef: 14, id: 'howo-tanker', name: 'Sinotruk HOWO Fuel Tanker',
    cls: '6x4 fuel tanker', kind: 'tanker', color: 0xc0c6cc,
    mass: 13600, dimensions: { length: 10.20, width: 2.55, height: 3.45 },
    wheelbase: 5.67, wheelbaseSource: 'spec axle spacing 4.32 + 1.35 m',
    drivetrain: '6x4 (10 wheels)', torque: 2300, grip: 0.95,
    radius: 0.55, lift: 0.45, camScale: 1.6, cgH: 0.95, steer: 0.5,
    axleZ: [2.835, -1.485, -2.835], dualFrom: 1,
    gears: ROAD_GEARS, final: 3.1, redline: 2600, drag: 0.9,
    stats: { speed: 4, accel: 3, handling: 3 }
  }),
  preset({
    blueprintRef: 28, heroRef: 15, id: 'howo-t3m', name: 'Sinotruk HOWO T3M Light Box Truck',
    cls: 'Urban light box truck', kind: 'box', color: 0xffffff,
    mass: 3450, dimensions: { length: 5.99, width: 2.15, height: 2.95 },
    wheelbase: 3.36, drivetrain: '4x2 (6 wheels)', torque: 900, grip: 1.0,
    radius: 0.45, lift: 0.3, camScale: 1.35, cgH: 0.7, steer: 0.9,
    dualFrom: 1, gears: ROAD_GEARS, final: 3.6, redline: 3400, drag: 0.6,
    stats: { speed: 6, accel: 6, handling: 6 }
  }),
  preset({
    blueprintRef: 28, heroRef: 16, id: 'foton-tipper', name: 'Foton Medium Tipper Truck',
    cls: 'Medium construction tipper', kind: 'tipper', color: 0x1e40af,
    mass: 6800, dimensions: { length: 7.45, width: 2.45, height: 2.95 },
    wheelbase: 3.90, drivetrain: '4x2 (6 wheels)', torque: 1500, grip: 0.98,
    radius: 0.5, lift: 0.35, camScale: 1.45, cgH: 0.8, steer: 0.7,
    dualFrom: 1, gears: ROAD_GEARS, final: 3.4, redline: 2900, drag: 0.75,
    stats: { speed: 5, accel: 4, handling: 5 }
  }),
  preset({
    blueprintRef: 28, heroRef: 17, id: 'forland-l5', name: 'Forland L5 Light Cargo Truck',
    cls: 'Light flatbed cargo', kind: 'box', color: 0xf8fafc,
    mass: 2850, dimensions: { length: 5.95, width: 2.08, height: 2.35 },
    wheelbase: 3.36, drivetrain: '4x2 (6 wheels)', torque: 700, grip: 1.02,
    radius: 0.45, lift: 0.3, camScale: 1.35, cgH: 0.7, steer: 0.95,
    dualFrom: 1, gears: ROAD_GEARS, final: 3.6, redline: 3400, drag: 0.6,
    stats: { speed: 6, accel: 6, handling: 7 }
  }),
  preset({
    blueprintRef: 29, heroRef: 18, id: 'yutong-bus', name: 'Yutong Passenger Coach Bus',
    cls: 'Intercity luxury coach', kind: 'bus', color: 0xf1f5f9,
    mass: 13200, dimensions: { length: 12.00, width: 2.55, height: 3.78 },
    wheelbase: 6.05, drivetrain: '4x2 (6 wheels)', torque: 1800, grip: 0.97,
    radius: 0.5, lift: 0.4, camScale: 1.7, cgH: 1.1, steer: 0.6,
    dualFrom: 1, gears: ROAD_GEARS, final: 3.3, redline: 2600, drag: 0.8,
    stats: { speed: 5, accel: 3, handling: 4 }
  }),
  preset({
    blueprintRef: 30, heroRef: 19, id: 'liugong-925e', name: 'LiuGong 925E Excavator',
    cls: 'Tracked crawler excavator', kind: 'excavator', color: 0xeab308,
    mass: 25200, dimensions: { length: 10.15, width: 3.19, height: 3.16 },
    wheelbase: 3.84, wheelbaseSource: 'track span', drivetrain: 'Tracked 360°',
    torque: 1800, grip: 0.9, radius: 0.4, lift: 0.6, camScale: 1.9, cgH: 1.2, steer: 0.4,
    tracked: true, gears: MACHINE_GEARS, final: 4.0, redline: 2400, drag: 1.3,
    stats: { speed: 2, accel: 3, handling: 3 }
  }),
  preset({
    blueprintRef: 30, heroRef: 20, id: 'shantui-sd22', name: 'Shantui SD22 Bulldozer',
    cls: 'Heavy tracked bulldozer', kind: 'dozer', color: 0xf59e0b,
    mass: 23450, dimensions: { length: 5.75, width: 3.72, height: 3.39 },
    wheelbase: 2.73, wheelbaseSource: 'track span', drivetrain: 'Tracked',
    torque: 1800, grip: 0.9, radius: 0.4, lift: 0.6, camScale: 1.9, cgH: 1.2, steer: 0.4,
    tracked: true, gears: MACHINE_GEARS, final: 4.0, redline: 2400, drag: 1.3,
    stats: { speed: 2, accel: 3, handling: 3 }
  }),
  preset({
    blueprintRef: 30, heroRef: 21, id: 'liugong-856h', name: 'LiuGong 856H Wheel Loader',
    cls: 'Articulated wheel loader', kind: 'loader', color: 0xeab308,
    mass: 17100, dimensions: { length: 8.45, width: 3.01, height: 3.45 },
    wheelbase: 3.32, drivetrain: '4WD articulated', torque: 1600, grip: 0.98,
    radius: 0.6, lift: 0.45, camScale: 1.7, cgH: 1.1, steer: 0.7,
    dualFrom: null, gears: MACHINE_GEARS, final: 4.0, redline: 2400, drag: 1.2,
    stats: { speed: 3, accel: 3, handling: 4 }
  }),
  preset({
    blueprintRef: 30, heroRef: 22, id: 'shantui-sg21', name: 'Shantui SG21 Motor Grader',
    cls: 'Tandem motor grader', kind: 'grader', color: 0xf59e0b,
    mass: 17000, dimensions: { length: 9.25, width: 2.62, height: 3.42 },
    wheelbase: 6.26, wheelbaseSource: 'spec axle spacing 6.26 m', drivetrain: '6x4 tandem',
    torque: 1500, grip: 1.0, radius: 0.6, lift: 0.45, camScale: 1.8, cgH: 1.0, steer: 0.6,
    dualFrom: 1, gears: MACHINE_GEARS, final: 4.0, redline: 2400, drag: 1.1,
    stats: { speed: 3, accel: 2, handling: 4 }
  }),
  preset({
    blueprintRef: 30, heroRef: 23, id: 'shantui-sr20', name: 'Shantui SR20 Road Roller',
    cls: 'Vibratory compactor', kind: 'roller', color: 0xf59e0b,
    mass: 20000, dimensions: { length: 6.28, width: 2.28, height: 3.18 },
    wheelbase: 3.15, drivetrain: 'AWD drum + rear', torque: 1500, grip: 0.95,
    radius: 0.55, lift: 0.45, camScale: 1.7, cgH: 1.1, steer: 0.6,
    gears: MACHINE_GEARS, final: 4.0, redline: 2400, drag: 1.2,
    stats: { speed: 3, accel: 2, handling: 3 }
  }),
  preset({
    blueprintRef: 30, heroRef: 24, id: 'liugong-777a', name: 'LiuGong 777A Backhoe Loader',
    cls: 'Backhoe loader', kind: 'backhoe', color: 0xeab308,
    mass: 8400, dimensions: { length: 5.91, width: 2.35, height: 3.75 },
    wheelbase: 2.18, drivetrain: '4WD', torque: 1000, grip: 1.0,
    radius: 0.5, lift: 0.4, camScale: 1.6, cgH: 0.95, steer: 0.8,
    gears: MACHINE_GEARS, final: 4.0, redline: 2400, drag: 1.0,
    stats: { speed: 3, accel: 4, handling: 5 }
  })
];
