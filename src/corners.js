// Finds bends on a closed list of samples. outer is the lane sign on the outside of the bend.
export function corners(samples, reach = 7, threshold = .13) {
  const n = samples.length - 1, at = i => samples[(i % n + n) % n], out = [];
  const heading = i => Math.atan2(at(i + 1).x - at(i).x, at(i + 1).z - at(i).z);
  for (let i = 0; i < n; i++) {
    let d = heading(i + reach) - heading(i - reach); d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > threshold) out.push({ i, a: heading(i), outer: -Math.sign(d), bend: Math.abs(d) });
  }
  return out;
}
