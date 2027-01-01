# ZonderTech Racing, Blood port

Phase 1 of the Blood port: the 24-vehicle garage data and the driving model, with tests.
The window and rendering come next (phase 2).

| File | What it is |
|---|---|
| `src/fleet.blood` | Garage types (`Spec`, `Axle`) and the fleet tests (mirror `tests/fleet.test.mjs`) |
| `src/fleet_data.blood` | Generated from `src/vehicles.js` by `tools/blood/gen-fleet.mjs`. Do not edit by hand |
| `src/vehicle.blood` | Driving model, ported from `src/vehicle.js`, plus the handling tests (mirror `tests/handling.test.mjs`) |
| `src/parity.blood` | Dev driver that prints a scripted trace. `tools/blood/parity.mjs` prints the JS trace, and `tools/blood/parity-compare.py` compares them |

## Build and test

Install the toolchain with `tools/blood/setup.sh <blood-binary>`, then:

```sh
export PATH=/tmp/blood-toolchain/cc:/tmp/blood-toolchain/bin:$PATH
export BLOOD_CC=/tmp/blood-toolchain/cc/clang BLOOD_STD_STORE=/tmp/blood-toolchain/std-store
cd blood
blood check
blood test
```

Regenerate the garage after changing `src/vehicles.js`:

```sh
node tools/blood/gen-fleet.mjs > blood/src/fleet_data.blood
```
