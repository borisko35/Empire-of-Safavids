// Пылинки в воздухе (§408).
//
// ЧТО БЫЛО. Воздух в мире был пуст: между игроком и руинами — только туман.
// Пыль стояла над дорогой и в песчаном вихре, но в самом воздухе не было
// ничего, и древние места выглядели декорацией без времени.
//
// ЧТО ТЕПЕРЬ. Вокруг игрока вьются редкие пылинки: они ловят солнечный свет,
// медленно плывут вверх и по ветру и гаснут ночью, в дождь, снег и бурю.
// У руин, рухнувшего моста и сторожевой башни их почти вдвое больше —
// «пыль веков» в лучах.
//
// ПОЧЕМУ ТОЧКИ, А НЕ СПРАЙТЫ. Сто пятьдесят точек — один вызов отрисовки и
// один буфер; спрайты дали бы столько же вызовов, сколько пылинок.
import * as THREE from 'three';

/** Число пылинок. */
const КОЛИЧЕСТВО = 150;
/** Полуширина поля вокруг игрока, метры. */
const ПОЛЕ = 26;
/** Высота слоя над ногами игрока, метры. */
const ВЫСОТА = 9;
/** Цвет пылинки — тёплый, как пыль на солнце. */
const ЦВЕТ = 0xffe9c4;

export interface AirMotesHandle {
  /** px/py/pz — позиция игрока; сила 0..1 — насколько пылинки сейчас видны. */
  update(dt: number, now: number, px: number, py: number, pz: number, сила: number): void;
  dispose(): void;
}

function текстураПылинки(): THREE.CanvasTexture {
  const канва = document.createElement('canvas');
  канва.width = 32;
  канва.height = 32;
  const g = канва.getContext('2d')!;
  const градиент = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  градиент.addColorStop(0, 'rgba(255,255,255,1)');
  градиент.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  градиент.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = градиент;
  g.fillRect(0, 0, 32, 32);
  const текстура = new THREE.CanvasTexture(канва);
  текстура.colorSpace = THREE.SRGBColorSpace;
  return текстура;
}

export function createAirMotes(scene: THREE.Scene): AirMotesHandle {
  const текстура = текстураПылинки();
  const материал = new THREE.PointsMaterial({
    map: текстура,
    color: ЦВЕТ,
    size: 0.11,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const позиции = new Float32Array(КОЛИЧЕСТВО * 3);
  const фазы = new Float32Array(КОЛИЧЕСТВО);
  const скорости = new Float32Array(КОЛИЧЕСТВО);
  for (let i = 0; i < КОЛИЧЕСТВО; i += 1) {
    позиции[i * 3] = (Math.random() * 2 - 1) * ПОЛЕ;
    позиции[i * 3 + 1] = Math.random() * ВЫСОТА;
    позиции[i * 3 + 2] = (Math.random() * 2 - 1) * ПОЛЕ;
    фазы[i] = Math.random() * Math.PI * 2;
    скорости[i] = 0.5 + Math.random() * 0.9;
  }
  const геометрия = new THREE.BufferGeometry();
  геометрия.setAttribute('position', new THREE.BufferAttribute(позиции, 3));
  const точки = new THREE.Points(геометрия, материал);
  // Поле едет за игроком: границы буфера — не границы мира, отсечение не нужно.
  точки.frustumCulled = false;
  точки.renderOrder = 2;
  scene.add(точки);

  // Мягкий заворот координаты в поле вокруг центра: пылинка уходит за край и
  // появляется с другой стороны, а не улетает бесконечно за игроком.
  function вПоле(v: number, центр: number, пол: number): number {
    const d = v - центр;
    if (d < -пол) return v + 2 * пол;
    if (d > пол) return v - 2 * пол;
    return v;
  }

  function update(dt: number, now: number, px: number, py: number, pz: number, сила: number): void {
    const цель = Math.max(0, Math.min(1, сила)) * 0.55;
    материал.opacity += (цель - материал.opacity) * Math.min(1, dt * 2.5);
    точки.visible = материал.opacity > 0.01;
    if (!точки.visible) return;
    const шаг = Math.min(dt, 0.05);
    for (let i = 0; i < КОЛИЧЕСТВО; i += 1) {
      const k = i * 3;
      const фаза = фазы[i];
      // Медленный подъём и вихрь: пылинка не летит по прямой.
      позиции[k] += (Math.sin(now * 0.0004 + фаза) * 0.22 + 0.05) * шаг;
      позиции[k + 1] += (скорости[i] * 0.09 + Math.cos(now * 0.0006 + фаза * 1.7) * 0.06) * шаг;
      позиции[k + 2] += Math.cos(now * 0.0005 + фаза * 2.1) * 0.22 * шаг;
      позиции[k] = вПоле(позиции[k], px, ПОЛЕ);
      позиции[k + 2] = вПоле(позиции[k + 2], pz, ПОЛЕ);
      позиции[k + 1] = вПоле(позиции[k + 1], py + ВЫСОТА / 2, ВЫСОТА / 2);
      // Слой держится над землёй, а не под ней: на склоне нижние пылинки
      // иначе оказались бы в грунте.
      if (позиции[k + 1] < py + 0.3) позиции[k + 1] = py + 0.3 + (i % 5) * 0.4;
    }
    геометрия.attributes.position.needsUpdate = true;
  }

  function dispose(): void {
    scene.remove(точки);
    геометрия.dispose();
    материал.dispose();
    текстура.dispose();
  }

  return { update, dispose };
}
