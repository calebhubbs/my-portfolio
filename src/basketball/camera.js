import { Vector3 } from 'three';
import { HX, RIM_Y } from './court.js';

// Compose in camera space. The near sideline can be much closer to the lens
// than the basket, so fitting a world-space rectangle alone clips corner shots.
export function broadcast(camera, reduce) {
  const center = new Vector3(),
    target = new Vector3(),
    v = new Vector3();
  let zoom = 0,
    drive = 0;
  return (p, game, dt) => {
    const b = game.balls[0],
      aspect = camera.aspect;
    const portrait = aspect < 1;
    const ease = 1 - Math.exp(-dt * 6);
    const close = game.state === 'dunk' ? 1 : game.state === 'layup' ? 0.48 : 0;
    drive += ((reduce ? 0 : close) - drive) * ease;
    const x0 = Math.min(-HX - 0.4, p.x - 0.5, b.x - 0.2),
      x1 = Math.max(-HX + 0.4, p.x + 0.5, b.x + 0.2);
    const height = Math.max(3.42, p.y + 2.34, b.y + 0.22);
    target.set(
      (x0 + x1) * 0.5,
      height * 0.48 + drive * Math.max(0, Math.min(p.y, b.y) * 0.42),
      (Math.max(0, b.z, p.z) + Math.min(0, b.z, p.z)) * 0.5,
    );
    if (!zoom) center.copy(target);
    center.lerp(target, ease);
    const distance = 14;
    const yaw = 0.21 + 0.12 * drive,
      pitch = 0.148 - drive * 0.195;
    camera.rotation.set(-pitch, yaw, 0, 'YXZ');
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(center);
    camera.updateMatrixWorld();
    let required = (portrait ? 2.85 : 2.36) - drive * 0.65;
    function fit(x, y, z, pad) {
      v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      const span = Math.max(
        (Math.abs(v.x) + pad) / (0.88 * aspect),
        (Math.abs(v.y) + pad) / (portrait ? 0.66 : 0.82),
      );
      required = Math.max(required, (span * distance) / Math.max(1, -v.z - pad));
    }
    fit(-HX, RIM_Y, 0, 0.27);

    fit(p.x, p.y, p.z, 0.19);
    fit(p.x, p.y + 1.96, p.z, 0.38);
    fit(b.x, b.y, b.z, 0.16);
    zoom = Math.max(required, zoom + (required - zoom) * ease);
    camera.fov = (2 * Math.atan(zoom / distance) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  };
}
