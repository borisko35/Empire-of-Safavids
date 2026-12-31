// Настоящий персонаж: активы на месте и клипы играют на персонажах.
//
// ЧТО БЫЛО ИЗМЕРЕНО. Пять моделей персонажей и восемнадцать клипов получены из
// папок Characters и Animation конвертацией FBX -> GLB (Blender 5.2, сжатие Draco и
// WebP, текстуры уменьшены до 1024). Пять классов игрока в rig.ts названы ровно так
// же, как пять моделей: совпадение один в один.
//
// ГЛАВНАЯ ОПАСНОСТЬ. three.js связывает дорожку анимации с костью ПО ИМЕНИ. Если в
// клипе есть кость, которой нет в персонаже, движение пропадает молча: клип
// проигрывается, но рука или нога не двигается, и ошибки нет нигде. Проверка ниже
// сверяет множества имен у настоящих файлов, чтобы такое нельзя было закоммитить.
//
// Проверяется:
//   1. все файлы лежат в репозитории по путям, откуда их берет сборка;
//   2. манифест совпадает с диском по байтам (манифест не врет);
//   3. у каждого персонажа есть скин и веса у каждого примитива;
//   4. ни один клип не ссылается на кость, которой нет ни в одном персонаже;
//   5. классу игрока соответствует существующий файл;
//   6. декодер Draco на месте, а модели сжаты;
//   7. запасной путь не потерян: процедурный риг создается первым;
//   8. масштаб берётся из габаритов модели, а не из константы на модель.
//
// Идентификаторы латиницей намеренно: при записи файла кириллица в коде уже
// один раз исказилась, и ошибка выглядела как ошибка компиляции.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..', '..');
const MODELS = join(ROOT, 'client/src/app/public/models');
const DRACO = join(ROOT, 'client/src/app/public/draco');

type Prim = { attributes: Record<string, number> };
type Sampler = { output: number };
type Anim = {
  channels: { target: { node: number; path: string }; sampler: number }[];
  samplers: Sampler[];
};
type GLTF = {
  // translation и scale нужны для размера скелета, scenes — для масштаба корня.
  // children нужен для длины кости: длина измеряется до начала кости-потомка.
  nodes?: { name?: string; translation?: number[]; scale?: number[]; children?: number[] }[];
  meshes?: { primitives?: Prim[] }[];
  accessors?: {
    min?: number[];
    max?: number[];
    componentType?: number;
    type?: string;
    count?: number;
    bufferView?: number;
    byteOffset?: number;
  }[];
  bufferViews?: { byteOffset?: number }[];
  scenes?: { nodes: number[] }[];
  skins?: unknown[];
  animations?: Anim[];
  extensionsUsed?: string[];
};

type ManifestEntry = { file: string; name: string; bytes: number };
type Manifest = {
  characters: (ManifestEntry & { bones: number })[];
  clips: (ManifestEntry & { channels: number })[];
};

function readText(path: string): string {
  return readFileSync(path, 'utf-8');
}

/** GLB: 12 bait zagolovka, potom JSON-chank. Chitaetsya kak est, bez dekodirovaniya. */
function readGLB(file: string): GLTF {
  const buf = readFileSync(join(MODELS, file));
  if (buf.slice(0, 4).toString('ascii') !== 'glTF') {
    throw new Error(`${file} ne GLB`);
  }
  const jsonLength = buf.readUInt32LE(12);
  if (buf.slice(16, 20).toString('ascii') !== 'JSON') {
    throw new Error(`${file}: pervyi chank ne JSON`);
  }
  return JSON.parse(buf.slice(20, 20 + jsonLength).toString('utf-8')) as GLTF;
}

/**
 * Насколько корень уезжает со своего места за клип.
 *
 * Смещение считается от ПОКОЯ кости, а не от нуля: в glTF дорожка перевода заменяет
 * собственный перевод узла целиком, поэтому уехать можно и вместе с покоем.
 */
function rootDrift(file: string): number {
  const buf = readFileSync(join(MODELS, file));
  const jsonLength = buf.readUInt32LE(12);
  const jsonEnd = 20 + jsonLength;
  const gltf = JSON.parse(buf.slice(20, jsonEnd).toString('utf-8')) as GLTF;
  const bin = buf.slice(jsonEnd + 8, jsonEnd + 8 + buf.readUInt32LE(jsonEnd));
  const nodes = gltf.nodes ?? [];
  const hips = nodes.findIndex((n) => n.name === 'mixamorig:Hips');
  if (hips < 0) throw new Error(file + ": net kosti taza");
  const rest = nodes[hips].translation ?? [0, 0, 0];
  let drift = 0;
  for (const anim of gltf.animations ?? []) {
    for (const channel of anim.channels) {
      if (channel.target.node !== hips || channel.target.path !== 'translation') continue;
      const sampler = anim.samplers[channel.sampler];
      const acc = (gltf.accessors ?? [])[sampler ? sampler.output : -1];
      if (!acc || acc.componentType !== 5126 || acc.type !== 'VEC3') continue;
      const view = (gltf.bufferViews ?? [])[acc.bufferView ?? -1];
      if (!view) continue;
      const base = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
      for (let f = 0; f < (acc.count ?? 0); f++) {
        for (let k = 0; k < 3; k++) {
          const value = bin.readFloatLE(base + f * 12 + k * 4);
          drift = Math.max(drift, Math.abs(value - rest[k]));
        }
      }
    }
  }
  return drift;
}
function must(ok: unknown, why: string): void {
  if (!ok) throw new Error(why);
}

const manifest = JSON.parse(readText(join(MODELS, 'manifest.json'))) as Manifest;

const CLASSES = [
  'qizilbash',
  'sufi_mystic',
  'persian_archer',
  'bazaar_merchant',
  'court_diplomat',
];

function shortName(file: string): string {
  return file.replace('models/', '');
}

function boneNames(gltf: GLTF): string[] {
  return (gltf.nodes ?? [])
    .map((n) => n.name ?? '')
    .filter((n) => n.startsWith('mixamorig:'));
}

function realRigSource(): string {
  return readText(join(ROOT, 'client/src/app/game3d/realRig.ts'));
}

function world3dSource(): string {
  return readText(join(ROOT, 'client/src/app/game3d/world3d.ts'));
}

describe('Активы: настоящие модели на месте', () => {
  it('все клипы лежат в репозитории, и персонажей хоть один есть', () => {
    // Раньше здесь стояло требование «столько же моделей, сколько классов». Сейчас
    // доспех один на пять классов, и такая проверка ловила бы не забытый класс, а
    // наоборот - запрещала бы иметь меньше файлов, чем классов. Нужно другое: чтобы
    // каждый класс вёл в файл, который есть и в манифесте, и на диске; это проверяет
    // следующая проверка, здесь остаётся только факт наличия персонажа.
    must(
      manifest.characters.length >= 1,
      'v manifeste net ni odnogo personazha: vse klassy ostanutsya na palochkah',
    );
    // 18 первых + 18 докачанных = 36. Число берётся из манифеста и сверяется с
    // диском: константой оно жить не может, файлы добавляются.
    must(
      manifest.clips.length >= 36,
      `v manifeste ${manifest.clips.length} klipov, a dolzhno byt ne menshe 36: 18 pervых + 18 dokačannyx`,
    );
    for (const entry of [...manifest.characters, ...manifest.clips]) {
      must(
        existsSync(join(ROOT, 'client/src/app/public', entry.file)),
        `net fayla po puti sborki: ${entry.file}. Vite kladet soderzhimoe public v web/game, i bez fayla personazh ostanetsya na palochkah`,
      );
    }
  });

  it('манифест совпадает с диском по байтам', () => {
    for (const entry of [...manifest.characters, ...manifest.clips]) {
      const size = statSync(join(ROOT, 'client/src/app/public', entry.file)).size;
      must(
        size === entry.bytes,
        `${entry.file}: manifeste govorit ${entry.bytes} bait, na diske ${size}. Rashozhdenie znachit, chto fayl zamenili, a manifeste net`,
      );
    }
  });

  it('декодер Draco на месте: без него сжатая геометрия не грузится', () => {
    for (const name of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
      const path = join(DRACO, name);
      must(existsSync(path), `net ${name}: DRACOLoader gruzit dekoder po seti`);
      must(
        statSync(path).size > 1000,
        `${name} pust ili pochti: ${statSync(path).size} bait. Fajl est, a dekodera v nem net, i pervaya zagruzka modeli upastet`,
      );
    }
  });

  it('модели действительно сжаты Draco, и это объявлено в файле', () => {
    for (const person of manifest.characters) {
      const gltf = readGLB(shortName(person.file));
      must(
        (gltf.extensionsUsed ?? []).includes('KHR_draco_mesh_compression'),
        `${person.name}: net KHR_draco_mesh_compression, hotya konvertaciya obeshchala szhatie`,
      );
    }
  });
});

describe('Персонаж: с настоящим скелетом, а не мешем без костей', () => {
  it('у каждого персонажа есть скин', () => {
    for (const person of manifest.characters) {
      const gltf = readGLB(shortName(person.file));
      must(
        (gltf.skins ?? []).length > 0,
        `${person.name}: skinov net, eto statichnaya mesh, i klipy po nej ne poyut`,
      );
    }
  });

  it('веса есть у каждого примитива, а не только у первого', () => {
    for (const person of manifest.characters) {
      const gltf = readGLB(shortName(person.file));
      let total = 0;
      let skinned = 0;
      for (const mesh of gltf.meshes ?? []) {
        for (const prim of mesh.primitives ?? []) {
          total++;
          if (
            prim.attributes.JOINTS_0 !== undefined &&
            prim.attributes.WEIGHTS_0 !== undefined
          ) {
            skinned++;
          }
        }
      }
      must(total > 0, `${person.name}: v fayle net ni odnogo primitiva`);
      must(
        skinned === total,
        `${person.name}: vesa est u ${skinned} primitivov iz ${total}. Chast tela ne budet dvigatsya skeletom, i eto ne vidno po oshibkam`,
      );
    }
  });

  it('число костей совпадает с манифестом и достаточно для гуманоида', () => {
    for (const person of manifest.characters) {
      const bones = boneNames(readGLB(shortName(person.file)));
      must(
        bones.length === person.bones,
        `${person.name}: kostey v fayle ${bones.length}, v manifeste ${person.bones}`,
      );
      must(
        bones.length >= 60,
        `${person.name}: kostey vsego ${bones.length}, a dlya gumanoida nuzhno ne menshe 60`,
      );
    }
  });
});

describe('Клипы играют на персонажах', () => {
  it('ни один клип не ссылается на кость, которой нет ни в одном персонаже', () => {
    const bones = new Set<string>();
    for (const person of manifest.characters) {
      for (const name of boneNames(readGLB(shortName(person.file)))) bones.add(name);
    }
    const lost = new Set<string>();
    for (const clip of manifest.clips) {
      const gltf = readGLB(shortName(clip.file));
      const nodes = gltf.nodes ?? [];
      for (const anim of gltf.animations ?? []) {
        for (const channel of anim.channels) {
          const name = nodes[channel.target.node]?.name ?? '';
          if (name.startsWith('mixamorig:') && !bones.has(name)) {
            lost.add(`${clip.name} -> ${name}`);
          }
        }
      }
    }
    must(
      lost.size === 0,
      `dorozhki vedut v nikuda (${lost.size}): ${[...lost].slice(0, 5).join(', ')}. Takoe dvizhenie propadet v igre`,
    );
  });

  it('в каждом клипе есть дорожки, а не пустой файл', () => {
    for (const clip of manifest.clips) {
      const anims = readGLB(shortName(clip.file)).animations ?? [];
      must(anims.length > 0, `${clip.name}: v fayle net ni odnoi animacii`);
      must(
        anims[0].channels.length > 0,
        `${clip.name}: animaciya est, a dorozhek nol, fayl nichego ne dvigaet`,
      );
    }
  });

  it('число дорожек совпадает с манифестом', () => {
    for (const clip of manifest.clips) {
      const anims = readGLB(shortName(clip.file)).animations ?? [];
      const channels = anims.reduce((sum, a) => sum + a.channels.length, 0);
      must(
        channels === clip.channels,
        `${clip.name}: dorozhek ${channels}, v manifeste ${clip.channels}`,
      );
    }
  });

  it('имена костей не потеряли номер из пространства имён', () => {
    // Tri modeli prishli s imenami vida mixamorig9:LeftArm. Nomer ne chast imeni, i
    // bez snyatiya nomera klipy po kostyam ne nahodyat.
    for (const clip of manifest.clips) {
      for (const name of boneNames(readGLB(shortName(clip.file)))) {
        must(
          !/mixamorig\d+:/.test(name),
          `${clip.name}: kost nazvana ${name}, s nomerom v prostranstve imen. Takoi kosti net ni v odnoi modele posle snyatiya nomera`,
        );
      }
    }
  });
});

describe('Koren ne uvozit personazha s mesta', () => {
  // Porog 8 izmeren na oboikh naborah: bitye davali 10,69-728,75, godnye 0,05-6,18.
  const MAX_DRIFT = 8;

  it('ni odin klip ne dvigaet koren silnee skeleta', () => {
    const bad: string[] = [];
    for (const clip of manifest.clips) {
      const drift = rootDrift(shortName(clip.file));
      if (drift > MAX_DRIFT) bad.push(clip.name + ': ' + drift.toFixed(1));
    }
    must(
      bad.length === 0,
      'klipov s uezdom kornya: ' + bad.length + ' - ' + bad.slice(0, 4).join(', ') +
        '. Skelet vysokoy okolo metra, a koren otkhodit na desyatki edinits: dorozhki i pokoy kosti v raznyh edinitsah, i personazh pod zemley',
    );
  });

  it('u stoящего pokoya koren pochti na meste', () => {
    // Стоящий покой играется всегда, поэтому если уезжает он - не видно персонажа прежде
    // всего. Остальные клипы могут двигаться: присед и падение это делают по делу.
    const idle = manifest.clips.find((c) => c.name === 'standing-idle');
    must(idle !== undefined, 'klipa standing-idle net v manifeste');
    // must не сужает тип, поэтому проверка на undefined повторяется здесь явно.
    if (!idle) return;
    const drift = rootDrift(shortName(idle.file));
    // 0,2 - не с потолка: у годного standing-idle смещение 0,0485, запас вчетверо.
    // Битый файл давал 10,69. Ломка сдвига в 0,3 обязана ломать эту проверку.
    must(
      drift < 0.2,
      'u standing-idle koren otkhodit na ' + drift.toFixed(2) +
        ': personazh budet rezko smeshchatsya, a dolzhen stojat na meste',
    );
  });
});

describe('Масштаб в файле: один, а не два', () => {
  // Blender при обратном импорте файла компенсирует масштаб корня молча, three.js
  // учитывает его честно. Из-за этого файл с корнем 0,01 выглядит правильным при
  // любой проверке в Blender и ломает игру.
  function rootScale(gltf: GLTF): number {
    const rootIndex = (gltf.scenes?.[0]?.nodes ?? [])[0];
    if (rootIndex === undefined) return 1;
    const scale = (gltf.nodes ?? [])[rootIndex]?.scale ?? [1, 1, 1];
    return (Math.abs(scale[0]) + Math.abs(scale[1]) + Math.abs(scale[2])) / 3;
  }

  function meshHeight(gltf: GLTF): number | null {
    let min = Infinity;
    let max = -Infinity;
    for (const mesh of gltf.meshes ?? []) {
      for (const prim of mesh.primitives ?? []) {
        const acc = (gltf.accessors ?? [])[prim.attributes.POSITION];
        if (!acc?.min || !acc.max) continue;
        min = Math.min(min, acc.min[1]);
        max = Math.max(max, acc.max[1]);
      }
    }
    return max > min ? max - min : null;
  }

  it('масштаб корня — метры либо сантиметры, третьего не дано', () => {
    // Blender при обратном импорте файла компенсирует масштаб корня молча, three.js
    // учитывает его честно. Поэтому было требование «корень равен 1».
    //
    // Но модели классов приехали в сантиметрах с корнем 0.01 — это второе
    // соглашение конвертера, а не битый файл: единицы внутри согласованы,
    // мир получается умножением на корень. Разрешён ровно 0.01, а не «маленький»:
    // корень 0.5 или 2 — это уже не сантиметры, а тот самый битый масштаб.
    // Клипы обязаны оставаться метровыми (корень 1): их переводы в метрах,
    // и пересчёт под модель делает код, а не файл.
    const плохие: string[] = [];
    for (const person of manifest.characters) {
      const gltf = readGLB(shortName(person.file));
      const scale = rootScale(gltf);
      const метры = Math.abs(scale - 1) <= 0.0005;
      const сантиметры = Math.abs(scale - 0.01) <= 0.0005;
      if (!метры && !сантиметры) {
        плохие.push(`${person.name}: ${scale.toFixed(4)}`);
      }
    }
    for (const clip of manifest.clips) {
      const gltf = readGLB(shortName(clip.file));
      const scale = rootScale(gltf);
      if (Math.abs(scale - 1) > 0.0005) {
        плохие.push(`${clip.name}: ${scale.toFixed(4)}`);
      }
    }
    must(
      плохие.length === 0,
      `масштаб корня вне соглашений (1 или 0.01) у ${плохие.length} файлов: ${плохие.slice(0, 4).join(', ')}. three.js этот масштаб учитывает, а нормализация по мешу умножит сцену и получится огромная размазанная фигура`,
    );
  });

  it('персонаж приезжает в игру правдоподобного роста', () => {
    // Рост в единицах игрового мира. Спец при 1,78-1,81, страж 3,78: он и в исходнике
    // вдвое больше остальных, и нормализация приводит его к общей высоте.
    for (const person of manifest.characters) {
      const height = meshHeight(readGLB(shortName(person.file)));
      must(height !== null, `${person.name}: нечем измерить рост — у меша нет границ`);
      must(
        (height ?? 0) > 1.5 && (height ?? 0) < 4.0,
        `${person.name}: рост ${height?.toFixed(3)} вне диапазона 1.5-4.0. Модель приедет в игру то гигантом, то точкой`,
      );
    }
  });

  it('нормализация не станет увеличивать сцену в разы', () => {
    // Страховка в клиенте: даже если актив снова окажется битым, персонаж не должен
    // превратиться в фигуру во весь экран молча.
    const src = realRigSource();
    must(/const MAX_SCALE = 5;/.test(src), 'в клиенте нет верхней границы коэффициента');
    must(/const MIN_SCALE = 0.2;/.test(src), 'в клиенте нет нижней границы коэффициента');
    must(
      /if \(k < MIN_SCALE \|\| k > MAX_SCALE\)/.test(src),
      'границы объявлены, но не проверяются: битый актив снова растянет сцену',
    );
    must(
      /не трогаю размер/.test(src),
      'при битом коэффициенте нет сообщения в консоль: непонятно, почему персонаж такой',
    );
  });
});

describe('Поворот персонажа и четыре возможности камеры', () => {
  const src = world3dSource();

  it('персонаж развёрнут по направлению движения, а не лицом к камере', () => {
    // Возвращено по решению владельца. Когда корпус всегда смотрит в камеру, шаг вперёд
    // выглядит шагом назад, а поворот мыши раскручивает персонажа на месте: направление
    // взгляда перестаёт совпадать с направлением шага.
    must(
      /if \(isMe && moving\) \{/.test(src),
      'поворот игрока больше не привязан к движению: стоящий персонаж смотрит по последнему ' +
        'направлению шага, а идящий - в произвольную сторону',
    );
    must(
      !/const want = this\.yaw;/.test(src),
      'поворот игрока снова смотрит в камеру: это и есть то, что владелец отменил. ' +
        'Шаг вперёд при этом выглядит шагом назад, и движение читается неправильно',
    );
  });

  it('корпус смотрит туда же, куда игрок идёт', () => {
    // Формула поворота обязана совпадать с формулой ходьбы. Считаем честно, а не
    // сверяем строки: если формулы разойдутся, персонаж побежит не туда, куда смотрит.
    const поворот = /const want = Math\.atan2\(dx \* cos - dz \* sin, -\(dx \* sin \+ dz \* cos\)\)/.exec(src);
    must(
      поворот !== null,
      'не нашли формулу поворота игрока: персонаж будет смотреть не туда, куда идёт',
    );
    const yaw = 0.83;
    const ix = 0.6;
    const iz = -0.8;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    // Куда сдвигает ходьба: тот же поворот осей камеры, что и в update().
    const кудаИдёт = { x: ix * cos - iz * sin, z: -ix * sin - iz * cos };
    const длина = Math.hypot(кудаИдёт.x, кудаИдёт.z);
    must(длина > 1e-9, 'вход нулевой: направление шага не вычислить');
    // Куда смотрит корпус при довороте на найденный угол.
    const угол = Math.atan2(кудаИдёт.x, кудаИдёт.z);
    const кудаСмотрит = { x: Math.sin(угол), z: Math.cos(угол) };
    const скалярное = (кудаСмотрит.x * кудаИдёт.x + кудаСмотрит.z * кудаИдёт.z) / длина;
    must(
      Math.abs(скалярное - 1) < 1e-9,
      `поворот корпуса и направление шага расходятся (скалярное ${скалярное.toFixed(4)}): ` +
        'игрок побежит не туда, куда смотрит',
    );
  });

  it('камера облетает, приближается и наклоняется', () => {
    // Облет: позиция считается от игрока через yaw, pitch и дистанцию.
    must(
      /const camX = me\.pos\.x \+ Math\.sin\(this\.yaw\) \* Math\.cos\(this\.pitch\) \* this\.dist/.test(src),
      'камера перестала облетать игрока: облёт считается через yaw, pitch и дистанцию',
    );
    // Наклон вверх-вниз с пределом.
    must(
      /this\.pitch = Math\.min\([\d.]+, Math\.max\(-[\d.]+, this\.pitch/.test(src),
      'наклон камеры не ограничен: камера уйдёт под землю или в небо',
    );
    // Приближение и отдаление колесом.
    must(
      /addEventListener\('wheel'/.test(src),
      'колесо мыши не подписано: приблизить и отдалить камеру нечем',
    );
    must(
      /this\.dist = Math\.min\([\d.]+, Math\.max\([\d.]+, this\.dist/.test(src),
      'приближение не ограничено: камера уйдёт внутрь земли или под облака',
    );
  });

  it('крен камеры наклоняет горизонт и не трогает движение', () => {
    // Поворот вокруг собственной оси камеры - это наклон горизонта.
    must(
      /this\.camera\.rotateZ\(this\.roll\)/.test(src),
      'крен не применяется к камере: горизонт не наклоняется',
    );
    // Крен обязан идти ПОСЛЕ наведения. Проверяется сравнением мест в файле, а не
    // соседством строк: между lookAt и rotateZ стоит комментарий, и проверка на
    // соседство ломалась бы на любой правке текста.
    const наведения = src.indexOf('this.camera.lookAt(me.pos.x');
    const крена = src.indexOf('this.camera.rotateZ(this.roll)');
    must(
      наведения >= 0,
      'камера больше не смотрит на игрока: наведения нет',
    );
    must(
      крена > наведения,
      'крен применяется до наведения на игрока: lookAt ставит камеру по горизонтали ' +
        'и стирает наклон. Крен обязан идти ПОСЛЕ lookAt',
    );
    // Крен ограничен.
    const предел = Number(/const ROLL_LIMIT = ([\d.]+);/.exec(src)?.[1]);
    must(
      Number.isFinite(предел),
      'нет предела крена: при наклоне около 90 градусов «вперёд» перестаёт быть «вперёд»',
    );
    must(
      предел > 0.2 && предел <= Math.PI / 2,
      `предел крена ${предел} рад: слишком мал, чтобы заметить, или слишком велик, чтобы управлять`,
    );
    must(
      /Math\.min\(ROLL_LIMIT, Math\.max\(-ROLL_LIMIT, this\.roll\)\)/.test(src),
      'крен не ограничивается при накоплении: удержание клавиши перевернёт экран',
    );

    // Главное: крен не должен попасть в движение. Проверяется в обе стороны: строка, где
    // стоят и roll, и yaw, означает, что крен поехал по движению. Прежняя проверка искала
    // только порядок «сначала yaw, потом roll», и ломка, где порядок обратный, прошла
    // незамеченной.
    for (const строка of src.split('\n')) {
      if (строка.indexOf('this.roll') < 0 || строка.indexOf('this.yaw') < 0) continue;
      must(
        false,
        `крен и поворот в одной строке - крен попал в движение: ${строка.trim().slice(0, 70)}. ` +
          'При наклонённом экране кнопки начнут вести себя неправильно',
      );
    }
    const поворот = /const want = Math\.atan2\(dx \* cos - dz \* sin/.exec(src);
    must(
      поворот !== null && поворот[0].indexOf('roll') < 0,
      'формула поворота корпуса учитывает крен: персонаж повернётся при наклоне камеры, ' +
        'и движение снова станет неправильным',
    );
  });

  it('крен набирается с клавиатуры и не занимает чужую клавишу', () => {
    for (const клавиша of ['KeyX', 'KeyV']) {
      must(
        src.indexOf(`this.keys.has('${клавиша}')`) >= 0,
        `клавиша ${клавиша} не читается: крен нечем набрать`,
      );
    }
    const скорость = Number(/const ROLL_RATE = ([\d.]+);/.exec(src)?.[1]);
    must(
      Number.isFinite(скорость),
      'нет скорости крена: наклон будет мгновенным или его не будет вовсе',
    );
    must(
      скорость > 0 && скорость <= 5,
      `скорость крена ${скорость} рад в секунду: при нуле камера не наклонится`,
    );
    // Z занят показом коллайдеров, Q и E - облётом, WASD - ходьбой, C - приседом.
    // Если крен поселится на чужой клавише, игрок потеряет либо отладку, либо ходьбу.
    for (const занятая of ['KeyZ', 'KeyQ', 'KeyE', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC']) {
      const кренит = new RegExp(`this\\.roll[^\\n]*${занятая}|${занятая}[^\\n]*this\\.roll`).test(src);
      must(
        !кренит,
        `крен повешен на ${занятая}, а она уже занята: игрок потеряет другое действие`,
      );
    }
  });
});

describe('Оттенок доспеха различает классы', () => {
  function tintTable(): { cls: string; hex: string }[] {
    const src = realRigSource();
    const start = src.indexOf('MODEL_TINT');
    if (start < 0) return [];
    const block2 = src.slice(start, src.indexOf('};', start));
    return [...block2.matchAll(/(\w+):\s*0x([0-9a-fA-F]{6})/g)].map((m) => ({
      cls: m[1],
      hex: m[2].toLowerCase(),
    }));
  }

  it('у каждого класса свой оттенок, и все они разные', () => {
    const rows = tintTable();
    must(rows.length === CLASSES.length, `v MODEL_TINT ${rows.length} zapisey, a klassov ${CLASSES.length}`);
    for (const cls of CLASSES) {
      must(
        rows.some((r) => r.cls === cls),
        `klassa ${cls} net v MODEL_TINT: u nego ne budet znaka klassa poverh naryada` +
          '. Ottenok lezhit i na cvet broni s redkostyu',
      );
    }
    const uniq = new Set(rows.map((r) => r.hex));
    must(
      uniq.size === rows.length,
      `otтенков ${uniq.size} na ${rows.length} klassov: znaki klassov odinakvye` +
        '. Ottenok poverh naryada i cveta broni dolzhen razlichatsya',
    );
  });

  it('конструктор берёт оттенок из своего параметра', () => {
    // Без этой проверки оттенок можно было бы тихо отключить в конструкторе: таблица
    // осталась бы полной, домножение на месте, а все классы стали бы одинаковыми.
    const src = realRigSource();
    must(
      /this\.классТинт = оттенок === null/.test(src),
      'konstruktor ne beret oттенок iz svoyеgo parametra: ' +
        'otтенок klassа vsegda budet belym, i vse pyat klassov stanut odinakovymi',
    );
    must(
      /MODEL_TINT\[charClass\]/.test(src),
      'zagruzchik ne peredaet oттенок klassа v konstruktor: ' +
        'tablica est, no nikto ee ne primenяet',
    );
  });
  it('оттенок домножается на цвет брони, а не заменяет его', () => {
    const src = realRigSource();
    must(
      /multiply\(this\.броняТинт\)\.multiply\(this\.классТинт\)/.test(src),
      'cvet dospehа ne umnozhaetsya na otтенок klassa: ' +
        'nadetyi dospeh со svoei redkostyu zatret by otтенok, i klassy stali by odinakovymi',
    );
    must(
      /setHex\(исходный\)/.test(src),
      'cvet schitaetsya ot исходnogo: иначе смена otтенка копилась бы raz za razom ' +
        'и dospeh temnel s kazhdoi smenoi',
    );
  });
});

describe('Подключённые состояния ведут к существующим клипам', () => {
  it('каждый клип, названный в realRig.ts, лежит на диске', () => {
    // Состояние, которому назначен несуществующий клип, выглядит в игре как «персонаж
    // замер», и нигде не падает: загрузчик молча отдаёт null, а хочу() пропускает
    // переключение. Проверка по коду ловит это до игры.
    const src = realRigSource();
    const имена = [...src.matchAll(/'([a-z]+(?:-[a-z0-9]+)+)'/g)].map((m) => m[1]);
    const клипы = new Set(manifest.clips.map((c) => c.name));
    // Из имён берём только те, что похожи на клипы: в файле есть и путь к папке.
    const кандидаты = имена.filter((n) => клипы.has(n) || /^(walk|run|crouch|swim|block|death|dodge|sit|cheer|hurt|knife|jumping|standing|start|stop|sword)-/.test(n));
    const наДиске = [...new Set(кандидаты.filter((n) => !клипы.has(n)))];
    must(
      наДиске.length === 0,
      `realRig.ts ссылается на клипы, которых нет в models: ${наДиске.join(', ')}. Состояние будет замирать на месте`,
    );
  });

  it('смерть, блок, плавание и уклонение подключены, а не заменены заглушкой', () => {
    // Заглушки стояли там, где клипов не было: смерть играла падением, блок держал
    // текущий клип, плавание стояло на месте. Смысл проверки — не дать вернуться туда.
    const src = realRigSource();
    must(/const CLIP_DEATH = 'death-fall-forward'/.test(src), 'смерть не подключена');
    // Блок идёт ПЕРЕД замком одноразового клипа: щит поднимается сразу, даже
    // посреди замаха (§400). Поэтому проверяем не точную строку вызова, а то,
    // что ветка p.block доходит до клипа блока.
    must(/if \(p\.block\) \{[^}]*CLIP_BLOCK\)/.test(src), 'блок не подключён');
    must(
      /p\.moving \? CLIP_SWIM : CLIP_SWIM_IDLE/.test(src),
      'плавание не различает движение и покой',
    );
    must(/triggerDodge\(direction/.test(src), 'уклонение не проигрывается');
  });

  it('смерть и уклонение играются один раз, а не зациклены', () => {
    // Смерть в цикле — это мигающий труп: падение начинается заново каждые несколько
    // секунд. Поэтому одноразовые клипы помечены отдельно.
    const src = realRigSource();
    must(/const ОДИН_РАЗ = new Set<string>\(\[/.test(src), 'нет списка одноразовых клипов');
    must(/CLIP_DEATH,/.test(src), 'смерть не помечена как одноразовая');
    must(/\.\.\.Object\.values\(CLIP_DODGE\)/.test(src), 'перекат не помечен как одноразовый');
    must(/clampWhenFinished = true/.test(src), 'одноразовый клип не замирает на последнем кадре');
    // Проверяем, что играет ИМЕННО клип смерти. Проверка на отсутствие старой строки
    // пропускала подмену на любую другую константу: ломка «смерть -> прыжок» прошла
    // на зелёном.
    must(
      /if \(p\.dead\) \{[^}]*this\.хочу\(CLIP_DEATH\)/.test(src),
      'смерть играет не клип смерти, а что-то другое: персонаж будет падать заново или замирать стоя',
    );
  });

  it('у интерфейса Rig есть необязательный крючок уклонения, и он зовётся', () => {
    // Необязательный, потому что четыре сборки из палочек его не умеют.
    must(
      /triggerDodge\?: \(direction: DodgeDirection\) => void;/.test(readText(join(ROOT, 'client/src/app/game3d/rig.ts'))),
      'в интерфейсе Rig нет triggerDodge: настоящая модель не сможет показать перекат',
    );
    const world = world3dSource();
    must(/rig\.triggerDodge\?\./.test(world), 'уклонение не запускает анимацию');
    must(
      /сторона = ix < 0 \? 'left' : 'right'/.test(world) && /сторона = iz < 0 \? 'back' : 'forward'/.test(world),
      'сторона уклонения не определяется по нажатым клавишам: перекат всегда будет одним и тем же',
    );
  });
});

describe('Класс игрока ведёт к существующей модели', () => {
  it('все пять классов из rig.ts имеют свою модель', () => {
    const src = realRigSource();
    for (const cls of CLASSES) {
      must(
        src.includes(`${cls}: `),
        `klassa ${cls} net v karte modeley realRig.ts: igrok etogo klassa ostanetsya na palochkah`,
      );
    }
    // Только блок PLAYER_MODEL: в файле есть ещё MODEL_TINT с такими же строками
    // "класс: ", и без среза каждая строка считалась бы дважды.
    const blockStart = src.indexOf('PLAYER_MODEL');
    const block = src.slice(blockStart, src.indexOf('};', blockStart));
    const entries = block.split('\n').map((line) => line.trim())
      .filter((line) => CLASSES.some((cls) => line.startsWith(`${cls}: `)));
    must(
      entries.length === CLASSES.length,
      `v karte modeley ${entries.length} zapisey, a klassov ${CLASSES.length}: libo zabyt klass, libo model dostalas nikomu`,
    );
  });

  it('файл каждой модели из карты реально лежит на диске', () => {
    const src = realRigSource();
    const start = src.indexOf('PLAYER_MODEL');
    const block = src.slice(start, src.indexOf('};', start));
    const files = [...block.matchAll(/:\s*'([a-z-]+)',/g)].map((m) => m[1] + '.glb');
    must(files.length === CLASSES.length, `v karte ${files.length} zapisey klassov, a klassov ${CLASSES.length}`);
    // У каждого класса свой наряд из манифеста и с диска. Манифест пишется по
    // диску, карта ведётся руками: их расхождение и есть признак устаревшего манифеста.
    const вМанифесте = new Set(manifest.characters.map((c) => shortName(c.file)));
    for (const file of files) {
      must(
        вМанифесте.has(file),
        `karta ssylaetsya na ${file}, a v manifeste takogo net: klass ostanetsya na palochkach, manifest ustarel`,
      );
      must(
        existsSync(join(MODELS, file)),
        `karta ssylaetsya na ${file}, a takogo fayla net: igrok etogo klassa ostanetsya na palochkah`,
      );
    }
  });
});

/**
 * Мировые позиции костей: перевод узла в glTF задан относительно родителя, поэтому
 * спускаемся по дереву от корня сцены.
 */
function worldPositions(gltf: GLTF): Map<string, number[]> {
  const nodes = gltf.nodes ?? [];
  const parent = new Array<number>(nodes.length).fill(-1);
  for (let i = 0; i < nodes.length; i++) {
    for (const child of nodes[i].children ?? []) parent[child] = i;
  }
  const cache = new Map<number, number[]>();
  function world(i: number): number[] {
    const hit = cache.get(i);
    if (hit) return hit;
    const t = nodes[i].translation ?? [0, 0, 0];
    const p = parent[i];
    const base = p < 0 ? [0, 0, 0] : world(p);
    const out = [base[0] + t[0], base[1] + t[1], base[2] + t[2]];
    cache.set(i, out);
    return out;
  }
  const out = new Map<string, number[]>();
  for (let i = 0; i < nodes.length; i++) {
    const name = nodes[i].name ?? '';
    if (name.startsWith('mixamorig:')) out.set(name, world(i));
  }
  return out;
}

/**
 * Длины костей: от начала кости до начала первой кости-потомка.
 *
 * Именно эта величина, а не head->tail: между началом и концом кости может лежать
 * промежуточная кость, и разница между двумя определениями измерялась в 3,4 %.
 */
function boneChainLengths(gltf: GLTF): Map<string, number> {
  const nodes = gltf.nodes ?? [];
  const world = worldPositions(gltf);
  const out = new Map<string, number>();
  for (let i = 0; i < nodes.length; i++) {
    const name = nodes[i].name ?? '';
    if (!name.startsWith('mixamorig:')) continue;
    const from = world.get(name);
    if (!from) continue;
    for (const child of nodes[i].children ?? []) {
      const childName = nodes[child]?.name ?? '';
      if (childName.includes('End')) continue;
      const to = world.get(childName);
      if (!to) break;
      out.set(name, Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]));
      break;
    }
  }
  return out;
}

describe('Скелет клипа совпадает со скелетом персонажа', () => {
  // Высота, к которой игра приводит любую модель: см. TARGET_HEIGHT в realRig.ts.
  const TARGET = 1.9;
  // Допуск 15 %: модели разного происхождения, и разброс между персонажами сам по
  // себе достигает 8 % (1.042..1.122). Вдвое больше скелета — это 100 %, и такое
  // проверка ловит.

  type Bones = { torso: number; rootScale: number; height: number | null };

  function bones(gltf: GLTF): Bones | null {
    const hips = (gltf.nodes ?? []).find((n) => n.name === 'mixamorig:Hips')?.translation;
    const head = (gltf.nodes ?? []).find((n) => n.name === 'mixamorig:Head')?.translation;
    if (!hips || !head) return null;
    const rootIndex = (gltf.scenes?.[0]?.nodes ?? [])[0];
    const scale = (rootIndex === undefined ? undefined : (gltf.nodes ?? [])[rootIndex ?? -1]?.scale) ?? [1, 1, 1];
    let min = Infinity;
    let max = -Infinity;
    for (const mesh of gltf.meshes ?? []) {
      for (const prim of mesh.primitives ?? []) {
        const acc = (gltf.accessors ?? [])[prim.attributes.POSITION];
        if (!acc?.min || !acc.max) continue;
        min = Math.min(min, acc.min[1]);
        max = Math.max(max, acc.max[1]);
      }
    }
    return {
      torso: Math.hypot(head[0] - hips[0], head[1] - hips[1], head[2] - hips[2]),
      rootScale: (Math.abs(scale[0]) + Math.abs(scale[1]) + Math.abs(scale[2])) / 3,
      height: max > min ? max - min : null,
    };
  }

  function characterNorm(): number[] {
    const out: number[] = [];
    for (const person of manifest.characters) {
      const b = bones(readGLB(shortName(person.file)));
      if (!b || !b.height) continue;
      out.push((b.torso * b.rootScale * TARGET) / b.height);
    }
    return out;
  }

  /** Высота скелета: макушка Head над землёй, тем же сложением, что длины. */
  function skeletonHeight(gltf: GLTF): number | null {
    const h = worldPositions(gltf).get('mixamorig:Head')?.[1];
    return h !== undefined && h > 1e-6 ? h : null;
  }

  /** Ближайшее отношение длин костей клипа к кому-то из персонажей, в долях роста. */
  function clipBoneRatio(clipFile: string, эталоны: { кости: Map<string, number>; рост: number | null }[]): number | null {
    const gltf = readGLB(clipFile);
    const clipHead = skeletonHeight(gltf);
    if (clipHead === null) return null;
    const lengths = boneChainLengths(gltf);
    let лучший: number | null = null;
    for (const { кости, рост } of эталоны) {
      if (рост === null) continue;
      let sum = 0;
      let count = 0;
      for (const [name, length] of lengths) {
        const want = кости.get(name);
        if (!want || want <= 1e-6 || length <= 1e-6) continue;
        // Доли роста с обеих сторон: абсолютные единицы (сантиметры модели
        // против метров клипа) сокращаются, остаётся телосложение.
        sum += length / clipHead / (want / рост);
        count++;
      }
      if (count < 20) continue;
      const отношение = sum / count;
      if (лучший === null || Math.abs(отношение - 1) < Math.abs(лучший - 1)) лучший = отношение;
    }
    return лучший;
  }

  it('у персонажей скелет одного размера после нормализации в игре', () => {
    const norms = characterNorm();
    must(norms.length >= 1, 'v manifeste net personazha: skeleta s chem sravnivat ne s chem');
    const spread = Math.max(...norms) / Math.min(...norms);
    must(
      spread < 1.2,
      `skelety personazhey raznye v ${spread.toFixed(2)} raza posle privedeniya k odnoy vysote: igrok budet menyat rost pri smene klassa`,
    );
  });

  it('скелет клипа равен скелету кого-то из персонажей, а не вдвое больше', () => {
    // Эталон — не первый персонаж, а ближайший из пяти: телосложение у
    // нарядов разное (страж шире мистика), и клип обязан подходить хотя бы
    // одному. Замер показал: каждый клип в 0.06 от кого-то из пяти, а чужой
    // скелет (2x) не подошёл бы ни к кому — именно его проверка и ловит.
    const эталоны = manifest.characters.map((person) => ({
      person,
      кости: boneChainLengths(readGLB(shortName(person.file))),
      рост: skeletonHeight(readGLB(shortName(person.file))),
    }));
    must(
      эталоны.every((э) => э.кости.size >= 20 && э.рост !== null),
      'у персонажа неизмеримо костей или нет макушки: не с чем сравнивать',
    );
    const bad: string[] = [];
    for (const clip of manifest.clips) {
      const ratio = clipBoneRatio(shortName(clip.file), эталоны);
      must(ratio !== null, `klip ${clip.name}: ne s chem sravnivat, kostej net`);
      const value = ratio as number;
      if (Math.abs(value - 1) > 0.06) bad.push(`${clip.name}: x${value.toFixed(2)}`);
    }
    must(
      bad.length === 0,
      `klipov s chuzhim skeletom: ${bad.length} - ${bad.slice(0, 4).join(', ')}. ` +
        'Kost u raznyh personazhey Mixamo nemnogo raznye, i takoe rashozhdenie mozhno, ' +
        'no stolko rasxozhdenie bylo by oshibkoy podgonki',
    );
  });

  it('у клипа нет неучтённого масштаба: он впечатан в кости', () => {
    // Масштаб корня, оставленный на узле, - это вторая система единиц в файле.
    // После впечатывания экспорт опускает поле целиком, поэтому «поля нет» и
    // «масштаб равен единице» - одно и то же состояние.
    const clip = readGLB(shortName(manifest.clips[0].file));
    const rootIndex = (clip.scenes?.[0]?.nodes ?? [])[0];
    must(rootIndex !== undefined, 'u klipa net kornya sceny: masshtab nechego menyat');
    const scale = (clip.nodes ?? [])[rootIndex]?.scale;
    const value = scale
      ? (Math.abs(scale[0]) + Math.abs(scale[1]) + Math.abs(scale[2])) / 3
      : 1;
    must(
      Math.abs(value - 1) <= 0.0005,
      `u klipa masshtab kornya ${value}: on ne vpechatan v kosti, i fайл derzhit dve sistemy edinits. three.js etot masshtab uchityvaet`,
    );
  });
});

describe('Запасной путь не потерян', () => {
  it('процедурный риг создаётся первым, а настоящая модель приходит позже', () => {
    // Обратный порядок означал бы пустоту на месте игрока всё время загрузки.
    const src = world3dSource();
    const made = src.indexOf('buildPlayerRig(p.charClass)');
    // Ищем именно ВЫЗОВ подмены, а не любое упоминание имени: объявление метода
    // стоит выше по файлу, и сравнение по нему выходило бы неверным.
    const call = src.indexOf('this.upgradeToRealModel(');
    const def = src.indexOf('private upgradeToRealModel(');
    must(made > 0, 'procedurny rig igroka bolshe ne cozdaetsya');
    must(def > 0, 'metoda podmeny net: model zagruzitsya, no nikogda ne podstanetsya');
    must(call > 0, 'podmena nigde ne vzyvaetsya');
    must(
      call > made,
      'podmena zaprashivaetsya ranshe, chem cozdan procedurny rig: igrok budet pustym, poka fayl gruzitsya',
    );
    must(
      /this\.scene\.add\(b\.rig\.group\)/.test(src),
      'procedurny rig ne dobavlyaetsya v scenu do podmeny',
    );
  });

  it('подмена сохраняет позицию, поворот и надетое снаряжение', () => {
    const src = world3dSource();
    must(
      /real\.group\.position\.copy/.test(src),
      'poziciya pri podmene ne perenitsya: personazh okazhetsya v nachale koordinat',
    );
    must(
      /real\.group\.rotation\.copy/.test(src),
      'povorot pri podmene ne perenitsya: personazh budet smotret ne tuda',
    );
    must(
      /real\.equipWeapon/.test(src) && /real\.equipShield/.test(src),
      'snaryazhenie ne perenitsya na nastoyashchuyu model: igrok na sekundu ostanetsya bez oruzhiya',
    );
    must(
      /прежний\.dispose\(\)/.test(src),
      'staryi rig ne osvobozhdaetsya pri podmene: ego geometriya ostanetsya v pamyati navsegda',
    );
  });

  it('масштаб берётся из габаритов модели, а не из константы на модель', () => {
    // Modeli raznogo proiskhozhdeniya: u chetyrykh vysota 1.76-1.78, u
    // guard-qizilbash 3.78. Konstanta na kazhduyu model razezhalas by pri pervoy
    // zamene fayla.
    const src = realRigSource();
    must(
      /new THREE\.Box3\(\)\.setFromObject/.test(src),
      'gabarity modeli ne izmeryayutsya: rost personazha pridetsya ugadyvat',
    );
    must(
      /TARGET_HEIGHT \/ высота/.test(src),
      'model ne privoditsya k obshche vysote: strazh okazhetsya vdvoe vyshe ostalnyh',
    );
  });

  it('отказ загрузки не ломает игру, а оставляет палочки', () => {
    const src = realRigSource();
    must(
      /if \(!сцена \|\| !idle\) return null;/.test(src),
      'podmena proiskhodit dazhe bez pokoya skeleta: igrok uvidit model s rasstavlennymi rukami',
    );
    must(
      (src.match(/\(\) => (готово|ответить)\(null\)/g) ?? []).length >= 2,
      'obrabotchik oshibki est ne u oboih zagruzchikov: odin iz nih obryvaet igru pri nedostupnom fayle. Soderzhashchego nyaledo dva — u sceny i u klipov',
    );
    must(
      /if \(cur && !real\) cur\.realModelTried = false;/.test(world3dSource()),
      'posle neudachnoi popytki flag ne sbrosaetsya: povtornaya popytka ne proizoydet',
    );
  });
});


describe('Модели классов: смотрят вперёд, в метрах, у каждого своя', () => {
  // У каждого класса свой наряд вместо одного доспеха на всех. Три свойства,
  // без которых замена ломает игру молча: модель смотрит туда же, куда шла
  // (иначе персонаж идёт боком или спиной), модель в метрах (иначе подогнать
  // откажет в нормализации и по миру пойдут гиганты), классы ведут в разные
  // файлы (иначе возврат к одному доспеху).
  type Вектор = { m: number[][]; t: number[] };
  function умножитьМатрицы(a: number[][], b: number[][]): number[][] {
    return [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]));
  }
  function кватернионВМатрицу([x, y, z, w]: number[]): number[][] {
    return [
      [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
      [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
      [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ];
  }
  function мировыеПозиции(gltf: GLTF): Map<string, number[]> {
    // Полный compose с поворотами и масштабами предков: суммы переносов без
    // них врут, если в цепочке есть поворот (проверено на страже: без
    // масштаба корня рост вышел 333 вместо 3.34).
    const узлы = gltf.nodes ?? [];
    const родитель = new Array<number>(узлы.length).fill(-1);
    for (let i = 0; i < узлы.length; i++) {
      for (const потомок of узлы[i].children ?? []) родитель[потомок] = i;
    }
    const кэш = new Map<number, Вектор>();
    function мат(i: number): Вектор {
      const готов = кэш.get(i);
      if (готов) return готов;
      const узел = узлы[i];
      const пов = кватернионВМатрицу((узел as { rotation?: number[] }).rotation ?? [0, 0, 0, 1]);
      const масш = узел.scale ?? [1, 1, 1];
      const местная = пов.map((строка) => строка.map((v, ст) => v * масш[ст]));
      const перенос = узел.translation ?? [0, 0, 0];
      const р = родитель[i];
      let итог: Вектор;
      if (р < 0) {
        итог = { m: местная, t: перенос.slice() };
      } else {
        const П = мат(р);
        const сдвиг = [0, 1, 2].map(
          (с) => П.t[с] + П.m[с][0] * перенос[0] + П.m[с][1] * перенос[1] + П.m[с][2] * перенос[2],
        );
        итог = { m: умножитьМатрицы(П.m, местная), t: сдвиг };
      }
      кэш.set(i, итог);
      return итог;
    }
    const позы = new Map<string, number[]>();
    for (let i = 0; i < узлы.length; i++) {
      const имя = узлы[i].name ?? '';
      if (имя.startsWith('mixamorig:')) позы.set(имя, мат(i).t);
    }
    return позы;
  }

  it('модели смотрят в +Z: носок дальше пятки', () => {
    // Как было измерено по ступням паладина (+0.169): модель идёт туда, куда
    // развёрнута. Развёрнутая задом модель ходила бы спиной вперёд, и это не
    // падает нигде — только видно глазами.
    for (const person of manifest.characters) {
      const позы = мировыеПозиции(readGLB(shortName(person.file)));
      const пятка = позы.get('mixamorig:LeftFoot');
      const носок = позы.get('mixamorig:LeftToeBase');
      must(
        пятка !== undefined && носок !== undefined,
        `${person.name}: нет костей стопы — направление модели не проверить`,
      );
      must(
        (носок as number[])[2] > (пятка as number[])[2],
        `${person.name}: носок не дальше пятки по +Z — модель смотрит не туда, куда пойдёт`,
      );
    }
  });

  it('модели в метрах: подогнать примет, а не откажет', () => {
    // Подогнать нормализует к 1.9, но отказывает вне 0.2..5 — и тогда модель
    // остаётся как есть. Сантиметровая модель без пересчёта дала бы гиганта
    // в полтораста метров. Макушка Head — прокси габарита: ноги на нуле.
    for (const person of manifest.characters) {
      const позы = мировыеПозиции(readGLB(shortName(person.file)));
      const макушка = позы.get('mixamorig:Head');
      must(макушка !== undefined, `${person.name}: нет кости Head — рост не проверить`);
      const рост = (макушка as number[])[1];
      must(
        рост >= 1.0 && рост <= 3.6,
        `${person.name}: макушка на ${рост.toFixed(2)} — не метры: подогнать откажет и оставит гиганта`,
      );
    }
  });

  it('классы ведут в разные файлы, а не все в один', () => {
    // Возврат к одному доспеху на всех — это ровно то, что отменяли.
    // Существующие проверки сверяют карту с манифестом и диском, но пять
    // одинаковых записей их прошли бы: одинаковость никто не ловит.
    const src = realRigSource();
    const blockStart = src.indexOf('PLAYER_MODEL');
    must(blockStart >= 0, 'нет PLAYER_MODEL: карта моделей потеряна');
    const block = src.slice(blockStart, src.indexOf('};', blockStart));
    const файлы = [...block.matchAll(/:\s*'([a-z-]+)',/g)].map((m) => m[1]);
    must(
      файлы.length === CLASSES.length,
      `в карте ${файлы.length} записей, а классов ${CLASSES.length}`
    );
    must(
      new Set(файлы).size === файлы.length,
      `классы ведут в один файл (${[...new Set(файлы)].join(', ')}): наряды снова одинаковые`
    );
  });

  it('дорожки переводов масштабируются под единицы модели', () => {
    // Клипы записаны в метрах, а сантиметровая модель несёт корень 0.01.
    // Дорожка перевода заменяет покой целиком: без пересчёта переводы в сто
    // раз меньше покоя, и при первом же движении персонаж схлопывается.
    // Повороты безразмерны — масштабируются только переводы.
    const src = realRigSource();
    must(
      /корневойМасштаб\(сцена\) < 0\.5 \? 100 : 1/.test(src),
      'фактор пересчёта не выводится из корня сцены: сантиметровая модель получит метровые переводы'
    );
    must(
      /endsWith\('\.position'\)/.test(src),
      'пересчёт применяется не к дорожкам переводов: повернутся и масштабы, или ничего'
    );
    must(
      /\*= воСколько;/.test(src),
      'значения дорожек не умножаются на фактор: пересчёт объявлен, но не применяется'
    );
    const вызовы = (src.match(/this\.проситьКлип\(/g) || []).length;
    must(
      вызовы === 5,
      `пересчитанный клип просят ${вызовы} места из 5 (хочу, рывок, атака, флинч, клич): где-то играет сырой`
    );
    must(
      /клипыМасштаб\.get\(ключ\)/.test(src) && /\$\{имя\}@\$\{this\.масштабКлипа\}/.test(src),
      'пересчёт не кешируется по паре имя-масштаб: один файл играет по-разному на разных моделях'
    );
  });
});
