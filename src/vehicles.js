// Reference numbers correspond to the cars-only blueprint index.
// Fictional garage names and gameplay tuning, not manufacturer data.
function preset(ref,id,name,cls,color,mass,torque,grip,speed,accel,handling) {
  const pickup = cls === 'PICKUP';
  const front = pickup ? 1.7 : 1.4;
  const rear = pickup ? -1.5 : -1.35;
  const r = cls === 'CROSSOVER' ? 0.36 : 0.42;
  return {
    ref,id,name,cls,color,mass,torque,grip,
    kind: pickup ? 'pickup' : 'rally',
    camScale: pickup ? 1.2 : 1,
    lift: pickup ? 0 : r === 0.36 ? 0.14 : 0.25,
    wheelbase: front - rear,
    axles: [{z:front,track:1,r,steer:true},{z:rear,track:1,r}],
    stats: {speed,accel,handling}
  };
}

export const VEHICLES = [
  {...preset(300,'tank300','GWM Tank 300','SUV',0xe76b24,2150,710,1.11,8,8,8),camScale:1.17,cgH:.62,steer:.92},
  preset(41,'summit','Summit 700','FLAGSHIP',0x254347,2550,900,1.08,9,9,7),
  preset(1,'swift','Coast 2','CROSSOVER',0xe54535,1280,295,1.07,6,6,9),
  preset(2,'ridge','Ridge 7','CROSSOVER',0x2055bd,1490,395,1.09,7,7,9),
  preset(3,'cape','Cape 8','SUV',0xf1eee6,1700,475,1.04,7,7,7),
  preset(4,'crown','Crown 9','SUV',0x262834,1950,620,1.06,8,8,7),
  preset(5,'pulse','Pulse 03','EV CONCEPT',0x88cdd1,1860,670,1.1,8,9,8),
  preset(6,'spark','Spark V23','EV CONCEPT',0xe1b24c,1720,560,1.02,7,8,7),
  preset(7,'vista','Vista','CROSSOVER',0x99354b,1420,360,1.12,7,7,10),
  preset(8,'dune','Dune Rally SUV','OFF-ROAD',0x2fa84f,1650,470,1.05,6,7,8),
  preset(9,'hauler','Hauler Dual Cab','PICKUP',0xeeeeee,2100,520,0.92,6,5,6),
  preset(10,'delta','Delta 6','PICKUP',0xe97321,1930,495,0.98,6,6,7)
];
