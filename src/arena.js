import * as T from 'three';
const blue = 0x25334c,
  cream = 0xfff4e1,
  tan = 0xf4ba86,
  slate = 0x657d9a;
function courtTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1536;
  const c = canvas.getContext('2d');
  c.scale(96, 96);
  c.translate(8, 2);
  let seed = 41;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 0; i < 100; i++) {
    for (let z = -5 + rnd() * 2; z < 14;) {
      const h = 1.3 + rnd() * 2;
      c.fillStyle = 'hsl(' + (31 + rnd() * 5) + ' 57% ' + (63 + rnd() * 12) + '%)';
      c.fillRect(-8 + i * 0.16, z, 0.164, h + 0.01);
      c.fillStyle = '#6e442c28';
      c.fillRect(-8 + i * 0.16, z, 0.01, h);
      z += h;
    }
  }
  c.fillStyle = '#243451';
  c.fillRect(-2.42, -1.35, 4.84, 5.6);
  for (const [v, color, w] of [
    [0, '#283950', 1.9],
    [1, '#5b7189', 0.25],
    [1.4, '#ffe2b6', 0.33],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(-9, 6 + v);
    c.bezierCurveTo(-3, 14 + v, 4, 5 + v, 9, 11 + v);
    c.stroke();
  }
  c.strokeStyle = '#fff3df';
  c.lineWidth = 0.055;
  c.strokeRect(-7.45, -1.35, 14.9, 14.8);
  c.strokeRect(-2.42, -1.35, 4.84, 5.6);
  for (const [z, r, a] of [
    [0, 6.75, Math.PI],
    [4.25, 1.8, 2 * Math.PI],
    [0, 1.25, Math.PI],
    [13.4, 1.8, 2 * Math.PI],
  ]) {
    c.beginPath();
    c.arc(0, z, r, 0, a);
    c.stroke();
  }
  for (let x of [-6.75, 6.75]) {
    c.beginPath();
    c.moveTo(x, -1.35);
    c.lineTo(x, 0);
    c.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
export function arena(scene) {
  const cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 18, 14),
    skins = new Map();
  function mesh(parent, geometry, color, x, y, z, a = 1, b = 1, c = 1) {
    if (!skins.has(color)) skins.set(color, new T.MeshStandardMaterial({ color, roughness: 0.85 }));
    const o = new T.Mesh(geometry, skins.get(color));
    o.position.set(x, y, z);
    o.scale.set(a, b, c);
    parent.add(o);
    return o;
  }
  const box = (...v) => mesh(v[0], cube, ...v.slice(1));
  const oval = (...v) => mesh(v[0], sphere, ...v.slice(1));
  function group(p, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    p.add(g);
    g.position.set(x, y, z);
    return g;
  }
  scene.background = new T.Color(0x121b2a);
  scene.fog = new T.Fog(0x192131, 12, 29);
  scene.add(new T.HemisphereLight(0xfff4e6, 0xaeb7ce, 1.72));
  const key = new T.DirectionalLight(0xffedd9, 1.8);
  key.position.set(5, 9, 4);
  scene.add(key);
  const floor = box(scene, 0xffffff, 0, -0.05, 6, 16, 0.1, 16);
  floor.material.map = courtTexture();
  box(scene, blue, 0, -0.21, 5, 34, 0.3, 36);
  // Banks of seats use a single instanced draw for heads and one for bodies.
  const crowd = (geo) => {
    const o = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), 1800);
    scene.add(o);
    return o;
  };
  const heads = crowd(new T.IcosahedronGeometry(0.135, 0)),
    bodies = crowd(new T.CylinderGeometry(0.17, 0.23, 0.41, 6));
  const dummy = new T.Object3D();
  let n = 0;
  for (let row = 0; row < 10; row++) {
    const y = row * 0.53 + 0.04;
    for (const side of [-1, 0, 1]) {
      const depth = side ? 8.7 + row * 0.78 : -3.7 - row * 0.78;
      box(
        scene,
        blue,
        side * depth,
        y - 0.27,
        side ? 5 : depth,
        side ? 0.9 : 34,
        0.55,
        side ? 17 : 1,
      );
      for (let i = 0; i < (side ? 30 : 56); i++) {
        const d = (i - (side ? 15 : 28)) * 0.55 + (row % 2) * 0.22;
        dummy.position.set(
          side * depth + (side ? 0 : d),
          y + 0.42 + Math.sin(i * 71 + row * 34) * 0.05,
          side ? d + 5 : depth,
        );
        dummy.updateMatrix();
        bodies.setMatrixAt(n, dummy.matrix);
        bodies.setColorAt(
          n,
          new T.Color(
            [cream, slate, blue, tan, 0x798aaa, 0x374059][(i * 31 + row * 17 + i * row) % 6],
          ),
        );
        dummy.position.y += 0.29;
        dummy.updateMatrix();
        heads.setMatrixAt(n, dummy.matrix);
        heads.setColorAt(
          n,
          new T.Color([0x774036, 0xe7ae89, 0x9e644d, 0xf1c099][(i + row * 3) % 4]),
        );
        n++;
      }
    }
  }
  heads.count = bodies.count = n;
  box(scene, blue, 0, 1.68, -2.05, 0.45, 3.36, 0.45);
  box(scene, slate, 0, 3.45, -1.27, 0.22, 0.2, 1.6);
  const board = box(scene, 0xabcae2, 0, 3.46, -0.45, 1.87, 1.13, 0.06);
  board.material.transparent = true;
  board.material.opacity = 0.38;
  for (const [width, height, cy, t] of [
    [1.88, 1.14, 3.46, 0.056],
    [0.61, 0.45, 3.29, 0.038],
  ]) {
    for (const sign of [-1, 1]) {
      box(scene, cream, (sign * width) / 2, cy, -0.395, t, height, t);
      box(scene, cream, 0, cy + (sign * height) / 2, -0.395, width + t, t, t);
    }
  }
  box(scene, 0xe84823, 0, 3.05, -0.32, 0.14, 0.045, 0.18);
  const rim = mesh(scene, new T.TorusGeometry(0.258, 0.024, 10, 40), 0xe84823, 0, 3.05, 0);
  rim.rotation.x = Math.PI / 2;
  const net = group(scene, 0, 3.05, 0);
  const strands = [];
  for (let i = 0; i < 14; i++)
    for (let s of [-1, 1])
      for (let j = 0; j < 4; j++) {
        for (let k of [j, j + 1]) {
          let a = ((i + s * k * 0.5) * Math.PI) / 7,
            r = 0.25 - k * 0.022;
          strands.push(Math.cos(a) * r, -0.105 * k, Math.sin(a) * r);
        }
      }
  net.add(
    new T.LineSegments(
      new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(strands, 3)),
      new T.LineBasicMaterial({ color: cream }),
    ),
  );
  const player = group(scene),
    body = group(player);
  const skin = 0xc88961;
  oval(body, skin, 0, 1.61, 0, 0.32, 0.335, 0.31);
  oval(body, 0x493326, 0, 1.79, 0.025, 0.342, 0.235, 0.335);
  for (let i = -2; i <= 2; i++) oval(body, 0x503429, i * 0.097, 1.93, -0.035, 0.12, 0.1, 0.125);
  oval(body, cream, 0, 1.715, 0, 0.342, 0.069, 0.33);
  mesh(body, new T.CylinderGeometry(0.25, 0.234, 0.59, 16), blue, 0, 1.08, 0);
  for (const [color, y, h] of [
    [tan, 1.13, 0.075],
    [slate, 1.01, 0.032],
  ]) {
    const band = mesh(body, new T.CylinderGeometry(0.255, 0.255, h, 24), color, 0, y, 0);
    band.rotation.z = 0.26;
  }
  const arms = [],
    legs = [];
  for (const s of [-1, 1]) {
    oval(body, skin, 0.312 * s, 1.59, 0, 0.048, 0.075, 0.059);
    oval(body, 0x332421, 0.105 * s, 1.61, -0.29, 0.027, 0.04, 0.017);
    const arm = group(body, s * 0.259, 1.28, 0);
    oval(arm, s < 0 ? cream : skin, 0, -0.216, 0, 0.087, 0.27, 0.088);
    oval(arm, skin, 0, -0.5, 0, 0.084, 0.11, 0.088);
    oval(arm, cream, 0, -0.412, 0, 0.089, 0.06, 0.09);
    arms.push(arm);
    const leg = group(body, s * 0.129, 0.82, 0);
    legs.push(leg);
    oval(leg, skin, 0, -0.35, 0, 0.089, 0.345, 0.09);
    box(leg, blue, 0, -0.11, 0, 0.248, 0.32, 0.33);
    box(leg, tan, 0, -0.257, 0, 0.25, 0.029, 0.335);
    oval(leg, cream, 0, -0.56, 0, 0.096, 0.18, 0.1);
    oval(leg, blue, 0, -0.706, -0.059, 0.115, 0.092, 0.193);
    oval(leg, cream, 0, -0.766, -0.059, 0.116, 0.041, 0.194);
  }
  const ball = group(scene);
  oval(ball, 0xf17129, 0, 0, 0, 0.129, 0.129, 0.129);
  for (let k = 0; k < 3; k++) {
    const stripe = mesh(ball, new T.TorusGeometry(0.129, 0.004, 5, 28), 0x301e18, 0, 0, 0);
    stripe.rotation.set(k === 1 ? Math.PI / 2 : 0, k === 2 ? Math.PI / 2 : 0, 0);
  }
  function shadow(size) {
    const o = new T.Mesh(
      new T.CircleGeometry(size, 30),
      new T.MeshBasicMaterial({
        color: 0x251809,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    );
    o.rotation.x = -Math.PI / 2;
    scene.add(o);
    return o;
  }
  const feet = shadow(0.41),
    spot = shadow(0.127);
  return { player, body, arms, legs, ball, net, feet, spot };
}
