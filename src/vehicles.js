// Cars-only roster aligned to the current fleet index.
// Torque, grip, stats, and any unverified dimensions are gameplay tuning only.
// The current meshes are procedural placeholders; attach a licensed GLB via `model` when available.
function preset({
  blueprintRef, heroRef, id, name, cls, kind = 'suv', color,
  mass, massSource = 'cars-only fleet index', dimensions = null,
  wheelbase, wheelbaseSource = 'cars-only fleet index', drivetrain,
  torque, grip, stats, radius = 0.42, track, lift = 0.14,
  camScale = 1, cgH, steer = 1
}) {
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
    model: null,
    assetStatus: 'procedural-placeholder',
    axles: [
      { z: wheelbase / 2, track: wheelTrack, r: radius, steer: true },
      { z: -wheelbase / 2, track: wheelTrack, r: radius, steer: false }
    ],
    stats
  };
}

// Garage order follows the authoritative 11-vehicle passenger roster.
export const VEHICLES = [
  preset({
    blueprintRef: 43, heroRef: 1, id: 'swift', name: 'Chery Tiggo 2 Pro',
    cls: 'Compact crossover', color: 0xe54535, kind: 'suv',
    mass: 1290, dimensions: { length: 4.20, width: 1.76, height: 1.57 },
    wheelbase: 2.555, drivetrain: 'FWD', torque: 295, grip: 1.07,
    radius: 0.36, lift: 0.14, stats: { speed: 6, accel: 6, handling: 9 }
  }),
  preset({
    blueprintRef: 44, heroRef: 2, id: 'ridge', name: 'Chery Tiggo 7 Pro Max',
    cls: 'Mid-size SUV', color: 0x2055bd, kind: 'suv',
    mass: 1540, dimensions: { length: 4.50, width: 1.84, height: 1.70 },
    wheelbase: 2.670, drivetrain: 'FWD / AWD', torque: 395, grip: 1.09,
    lift: 0.18, stats: { speed: 7, accel: 7, handling: 9 }
  }),
  preset({
    blueprintRef: 25, heroRef: 3, id: 'cape', name: 'Chery Tiggo 8 Pro',
    cls: '7-seater mid-size SUV', color: 0xf1eee6, kind: 'suv',
    mass: 1680, dimensions: { length: 4.72, width: 1.86, height: 1.74 },
    wheelbase: 2.710, drivetrain: 'FWD / AWD', torque: 475, grip: 1.04,
    lift: 0.18, stats: { speed: 7, accel: 7, handling: 7 }
  }),
  preset({
    blueprintRef: 45, heroRef: 4, id: 'crown', name: 'Chery Tiggo 9',
    cls: 'Flagship luxury SUV', color: 0x262834, kind: 'suv',
    mass: 1850, dimensions: { length: 4.82, width: 1.93, height: 1.70 },
    wheelbase: 2.820, drivetrain: 'AWD', torque: 620, grip: 1.06,
    lift: 0.18, stats: { speed: 8, accel: 8, handling: 7 }
  }),
  preset({
    blueprintRef: 46, heroRef: 5, id: 'pulse', name: 'iCAUR 03 EV',
    cls: 'Electric boxy 4x4', color: 0x88cdd1, kind: 'suv',
    mass: 1790, dimensions: { length: 4.41, width: 1.91, height: 1.71 },
    wheelbase: 2.715, drivetrain: 'iWD (dual AWD)', torque: 670, grip: 1.10,
    lift: 0.24, stats: { speed: 8, accel: 9, handling: 8 }
  }),
  preset({
    blueprintRef: 47, heroRef: 6, id: 'spark', name: 'iCAUR V23 EV',
    cls: 'Retro-modern electric 4x4', color: 0xe1b24c, kind: 'suv',
    mass: 1720, dimensions: { length: 4.22, width: 1.91, height: 1.84 },
    wheelbase: 2.735, drivetrain: 'AWD', torque: 560, grip: 1.02,
    lift: 0.24, stats: { speed: 7, accel: 8, handling: 7 }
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
    blueprintRef: 42, heroRef: 41, id: 'summit', name: 'GWM Tank 700 Hi4-T',
    cls: 'Flagship luxury hybrid 4x4', color: 0x254347, kind: 'suv',
    // The index says to verify the dealership spec sheet; these are legacy sim values only.
    mass: 2550, massSource: 'gameplay estimate; verify dealership spec sheet',
    dimensions: null, wheelbase: 2.750,
    wheelbaseSource: 'gameplay estimate; verify dealership spec sheet',
    drivetrain: 'Intelligent 4WD hybrid', torque: 900, grip: 1.08,
    lift: 0.25, camScale: 1.16,
    stats: { speed: 9, accel: 9, handling: 7 }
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
  })
];
