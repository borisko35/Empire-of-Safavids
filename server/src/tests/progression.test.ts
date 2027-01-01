// Прогрессия персонажа: опыт идёт одной дверью, уровень честный (§405).
//
// ЗА ЧТО БОРЕТСЯ. Пункт владельца «прогрессия персонажа». Ядро было:
// LevelingSystem (кривая level² × 100, статы за уровень, навыки, титулы,
// пробуждение). Три дыры вокруг него:
//
//   1. ЧЕТЫРЕ источника опыта писали опыт НАПРЯМУЮ SQL-UPDATE мимо
//      CharacterService.addExperience: достижения, задания дня, башня
//      (EndGame), стихи Хафиза. Прямой UPDATE не поднимал уровень, не
//      применял множители (бафф, сезон, гильдия, погода) и не начислял
//      статы - награда «500 опыта» оставалась просто числом в базе.
//   2. Панель персонажа считала опыт СВОЕЙ кривой 100 × level^1.6 с
//      вызовом на level + 1: строка «Опыт X / Y» расходилась и с HUD
//      (hud.ts: level² × 100), и с сервером. Две правды об одном числе.
//   3. Строка навыка в панели рисовала ВЕ полосы: настоящую из
//      skillProgress и вторую выдуманную (ширина = level × 10%).
//
// Проверки гоняют НАСТОЯЩИЙ LevelingSystem на моке базы (часть «уровень»)
// и читают исходники (части «дверь» и «панель»): поведение и запреты
// возврата к прямым UPDATE.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { stripComments } from './helpers/stripCode';

const repoRoot = join(__dirname, '..', '..', '..');
const read = (p: string): string => readFileSync(join(repoRoot, p), 'utf-8');

// ── Мок базы: проверяем настоящий LevelingSystem ──────────────────────
const db = {
  query: jest.fn().mockResolvedValue([]),
  queryOne: jest.fn().mockResolvedValue(null),
  transaction: jest.fn(async (fn: (client: { query: jest.Mock }) => Promise<unknown>) =>
    fn({ query: jest.fn().mockResolvedValue([]) })),
};
jest.mock('../services/DatabaseService', () => ({
  DatabaseService: { getInstance: () => db },
}));
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
// Level-up пересчитывает max_hp через гильдейский множитель и
// CharacterService.recalcMaxHp - оба уводим в мок, иначе уронят в базу.
jest.mock('../services/GuildService', () => ({
  GuildService: jest.fn().mockImplementation(() => ({
    hpMultiplierFor: jest.fn().mockResolvedValue(1),
  })),
}));
jest.mock('../services/CharacterService', () => ({
  CharacterService: jest.fn().mockImplementation(() => ({
    recalcMaxHp: jest.fn().mockResolvedValue(undefined),
  })),
}));

import { LevelingSystem } from '../systems/LevelingSystem';
import { CharacterClass, type Character } from '../types/game.types';

function герой(level: number, experience: number): Character {
  return {
    id: 'char-1', name: 'Проверка', class: CharacterClass.QIZILBASH,
    level, experience,
    stats: { strength: 10, agility: 5, intelligence: 0, endurance: 8, charisma: 0 },
  } as unknown as Character;
}

describe('Уровень: статы, навыки и титул начисляются при реальном росте', () => {
  it('рост 1 → 2 даёт статы класса, а не просто новый номер', () => {
    // Кызылбаш: 3 силы, 1 ловкости, 2 выносливости за уровень. Без этого
    // уровень был бы косметикой - одна цифра в HUD.
    const leveling = new LevelingSystem();
    return leveling.addExperience(герой(1, 0), 150, 'test').then((r) => {
      expect({
        рост: r.leveledUp, уровень: r.newLevel,
        сила: r.statGains.strength, ловкость: r.statGains.agility,
        выносливость: r.statGains.endurance,
      }).toEqual({ рост: true, уровень: 2, сила: 3, ловкость: 1, выносливость: 2 });
    });
  });

  it('без роста уровня статы не трогаются', () => {
    // 2000 опыта - это пятый уровень (4² × 100 = 1600, 5² × 100 = 2500).
    // Сто опыта выше порога не делают шестым - статы должны остаться нулями.
    const leveling = new LevelingSystem();
    return leveling.addExperience(герой(5, 2000), 100, 'test').then((r) => {
      expect({ рост: r.leveledUp, статы: r.statGains, навыки: r.unlockedSkills })
        .toEqual({ рост: false, статы: {}, навыки: [] });
    });
  });

  it('достижение 10-го уровня разблокирует навык и титул', () => {
    // 8100 опыта = 9² × 100 - ровно десятый уровень. Навык (qiz_shield_bash)
    // и титул («Новобранец Империи») живут в LevelingSystem, но не были
    // покрыты НИ ОДНОЙ проверкой: их существование держалось на чтении.
    const leveling = new LevelingSystem();
    return leveling.addExperience(герой(9, 8000), 100, 'test').then((r) => {
      expect({
        уровень: r.newLevel, навыки: r.unlockedSkills, титул: r.newTitle,
      }).toEqual({
        уровень: 10, навыки: ['qiz_shield_bash'], титул: 'Новобранец Империи',
      });
    });
  });

  it('пробуждение на 60-м уровне даёт бонус ко всем характеристикам', () => {
    // GDD п.10: на шестидесятом - новая сила, +5 ко всем. Пробуждение
    // считается в LevelingSystem с самого начала и ничем не проверялось.
    const leveling = new LevelingSystem();
    return leveling.addExperience(герой(59, 348000), 100, 'test').then((r) => {
      expect({
        уровень: r.newLevel,
        сила: r.statGains.strength, ловкость: r.statGains.agility,
        интеллект: r.statGains.intelligence, харизма: r.statGains.charisma,
      }).toEqual({
        уровень: 60,
        сила: 8, ловкость: 6, интеллект: 5, харизма: 5,
      });
    });
  });
});

describe('Опыт идёт через одну дверь - addExperience, а не прямой UPDATE', () => {
  const источники: Record<string, string> = {
    достижения: 'server/src/services/AchievementService.ts',
    задания_дня: 'server/src/services/DailyTaskService.ts',
    башня_эндгейм: 'server/src/services/EndGameService.ts',
    поэзия_хафиз: 'server/src/routes/poetry.ts',
  };

  for (const [название, путь] of Object.entries(источники)) {
    it(`${название}: опыт через addExperience, прямого UPDATE нет`, () => {
      const код = stripComments(read(путь));
      expect({
        дверь_есть: /addExperience\(/.test(код),
        прямого_UPDATE_нет: !/experience\s*=\s*experience\s*\+/.test(код),
      }).toEqual({ дверь_есть: true, прямого_UPDATE_нет: true });
    });
  }

  it('сам LevelingSystem остаётся владельцем записи опыта', () => {
    // Единственный законный UPDATE characters SET experience - внутри
    // LevelingSystem: там же level, stats и транзакция.
    const код = stripComments(read('server/src/systems/LevelingSystem.ts'));
    expect(/UPDATE characters SET\s+experience = \$1, level = \$2/.test(код)).toEqual(true);
  });
});

describe('Клиент считает опыт по серверной кривой', () => {
  const панели = read('client/src/app/panels.ts');
  const hud = read('client/src/app/hud.ts');

  it('панель персонажа использует общую expRequiredForLevel, а не свою 1.6', () => {
    // СВОЯ кривая 100 × level^1.6 с вызовом на level + 1 врала дважды:
    // и формула другая, и порог брался через уровень. Теперь обе панели
    // читают одно место - shared/constants.
    expect({
      общая_функция: /expRequiredForLevel\(ch\.level\)/.test(панели),
      своя_кривая_нет: !/Math\.pow\(level, 1\.6\)/.test(панели),
      своя_функция_нет: !/function expForLevel/.test(панели),
    }).toEqual({ общая_функция: true, своя_кривая_нет: true, своя_функция_нет: true });
  });

  it('HUD и панель рисуют один и тот же порог level² × 100', () => {
    // Две правды об одном числе - ровно то, из-за чего строка «Опыт»
    // в панели расходилась с полосой в HUD.
    expect({
      hud_формула: /s\.level \* s\.level \* 100/.test(hud),
      общий_импорт: /expRequiredForLevel/.test(панели),
    }).toEqual({ hud_формула: true, общий_импорт: true });
  });

  it('в строке навыка одна полоса - настоящая, выдуманная убрана', () => {
    // Вторая полоса (ширина = level × 10%) к опыту навыка отношения не
    // имела: игрок видел две разные шкалы прогресса рядом.
    expect({
      выдуманной_нет: !/Math\.min\(s\.level \* 10, 100\)/.test(панели),
      настоящая_осталась: /\$\{bar\}/.test(панели),
    }).toEqual({ выдуманной_нет: true, настоящая_осталась: true });
  });
});
