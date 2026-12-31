// Замер мирового bbox GLB: узлы с их translation, меши с их accessor min/max.
// Нужен, чтобы спорить о посадке модели числами, а не на глаз.
// Запуск: node tools/_measure_glb.mjs <файлы.glb...>
import { readFileSync } from 'node:fs';

function readGlb(path) {
  const b = readFileSync(path);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${path}: не GLB`);
  const jsonLen = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jsonLen).toString('utf8'));
  return json;
}

// Мировая матрица узла: parent * T * R * S (glTF порядок).
function mul(a, b) {
  const o = new Array(16);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      o[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

function nodeMatrix(node) {
  const t = node.translation ?? [0, 0, 0];
  const s = node.scale ?? [1, 1, 1];
  const r = node.rotation ?? [0, 0, 0, 1]; // x,y,z,w
  const [x, y, z, w] = r;
  const rot = [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0,
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0,
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0,
    0, 0, 0, 1,
  ];
  const scale = [
    s[0], 0, 0, 0,
    0, s[1], 0, 0,
    0, 0, s[2], 0,
    0, 0, 0, 1,
  ];
  const trans = [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    t[0], t[1], t[2], 1,
  ];
  return mul(mul(trans, rot), scale);
}

function measure(path) {
  const json = readGlb(path);
  const nodes = json.nodes ?? [];
  const children = new Map();
  let roots = [];
  nodes.forEach((n, i) => {
    if (n.children) for (const c of n.children) children.set(c, i);
    else if (!children.has(i)) roots.push(i);
  });
  // корни = те, на кого никто не ссылается
  roots = nodes.map((_, i) => i).filter((i) => !children.has(i));

  const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };
  const apply = (m, x, y, z) => [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
  const walk = (idx, parent) => {
    const node = nodes[idx];
    const m = mul(parent, nodeMatrix(node));
    if (node.mesh !== undefined) {
      for (const prim of json.meshes[node.mesh].primitives) {
        const acc = json.accessors[prim.attributes.POSITION];
        if (!acc?.min) continue;
        const [x0, y0, z0] = acc.min;
        const [x1, y1, z1] = acc.max;
        for (const [x, y, z] of [
          [x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0],
          [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1],
        ]) {
          const [wx, wy, wz] = apply(m, x, y, z);
          box.minX = Math.min(box.minX, wx); box.maxX = Math.max(box.maxX, wx);
          box.minY = Math.min(box.minY, wy); box.maxY = Math.max(box.maxY, wy);
          box.minZ = Math.min(box.minZ, wz); box.maxZ = Math.max(box.maxZ, wz);
        }
      }
    }
    for (const c of node.children ?? []) walk(c, m);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of roots) walk(r, I);
  return box;
}

for (const p of process.argv.slice(2)) {
  const b = measure(p);
  console.log(p);
  console.log(
    `  minY=${b.minY.toFixed(3)} maxY=${b.maxY.toFixed(3)} ` +
    `x=${b.minX.toFixed(2)}..${b.maxX.toFixed(2)} z=${b.minZ.toFixed(2)}..${b.maxZ.toFixed(2)} ` +
    `size=${(b.maxX - b.minX).toFixed(2)}x${(b.maxY - b.minY).toFixed(2)}x${(b.maxZ - b.minZ).toFixed(2)}`,
  );
}
