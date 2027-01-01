//! ZonderTech Racing — vehicle kernel, Rust mirror of native/vehicle_core.cpp.
//! Same C ABI so src/core/kernel.js can load either build:
//!
//!   rustc --target wasm32-unknown-unknown --crate-type cdylib -O \
//!         native/vehicle_core.rs -o public/vehicle_core.wasm
//!
//! (or `cargo build --target wasm32-unknown-unknown --release` with a
//!  `[lib] crate-type = ["cdylib"]` manifest; see docs/COASTAL.md)
#![no_std]

fn atan(x: f64) -> f64 {
    let ax = if x < 0.0 { -x } else { x };
    if ax > 1.0 {
        let r = core::f64::consts::FRAC_PI_2 - atan(1.0 / ax);
        return if x < 0.0 { -r } else { r };
    }
    let x2 = x * x;
    x * (0.999_999_332_9
        + x2 * (-0.333_298_560_5
            + x2 * (0.199_465_359_9
                + x2 * (-0.139_085_335_1
                    + x2 * (0.096_420_044_1 + x2 * (-0.055_908_614_1 + x2 * 0.021_861_228_8))))))
}

fn sin(mut x: f64) -> f64 {
    let pi = core::f64::consts::PI;
    let tau = core::f64::consts::TAU;
    let k = (x / tau + if x < 0.0 { -0.5 } else { 0.5 }) as i64;
    x -= k as f64 * tau;
    if x > core::f64::consts::FRAC_PI_2 {
        x = pi - x;
    } else if x < -core::f64::consts::FRAC_PI_2 {
        x = -pi - x;
    }
    let x2 = x * x;
    x * (1.0 - x2 / 6.0 * (1.0 - x2 / 20.0 * (1.0 - x2 / 42.0 * (1.0 - x2 / 72.0))))
}

/// Pacejka-lite magic formula, identical to tyre() in src/vehicle.js.
#[no_mangle]
pub extern "C" fn zt_tyre(slip: f64, peak: f64) -> f64 {
    let peak = if peak < 0.05 { 0.05 } else { peak };
    let (b, c, e) = (10.0 / peak, 1.5, 0.95);
    let bx = b * slip;
    sin(c * atan(bx - e * (bx - atan(bx))))
}

#[no_mangle]
pub extern "C" fn zt_suspension(compression: f64, velocity: f64, k: f64, c: f64) -> f64 {
    compression * k + velocity * c
}

#[no_mangle]
pub extern "C" fn zt_downforce(speed: f64, coefficient: f64) -> f64 {
    0.5 * 1.225 * coefficient * speed * speed
}

#[no_mangle]
pub extern "C" fn zt_version() -> i32 {
    1
}
