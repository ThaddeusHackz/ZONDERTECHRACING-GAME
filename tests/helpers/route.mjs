// The stage route builder lives beside the renderer kit, which imports textures; mirror only the curve here.
import * as T from 'three';
export function createRoute(points) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), true, 'centripetal');
  curve.arcLengthDivisions = 4000; curve.elevated = true;
  const pts = curve.getSpacedPoints(Math.round(curve.getLength() / 2)); pts.pop();
  return { curve, pts };
}
