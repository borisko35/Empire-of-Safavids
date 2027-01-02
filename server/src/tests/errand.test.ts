// Личное поручение (§367): наблюдение превращается в предложение.
//
// ЗА ЧТО БОРЕТСЯ. Слой наблюдений (§365) отвечал на вопрос «что игрок
// делает чаще», но не предлагал ничего — инфраструктура без потребителя,
// та самая ловушка карты. Поручение — первый настоящий потребитель: НПС,
// привязанный к верхнему делу, просит работу, и прогресс считается тем же
// счётчиком наблюдений.
//
// ГЛАВНАЯ ГАРАНТИЯ — ЛЕНИВЫЙ ПРОГРЕСС. Поручение хранит базовую линию на
// момент принятия, прогресс = текущий счётчик минус база. Никакого кэша
// прогресса в строке: он разошёлся бы с наблюдением при первом же тике.
// И никакой второй точки записи: наблюдение уже считает всё в едином месте.
//
// ВТОРАЯ ГАРАНТИЯ — НАГРАДА ПО ПРАВИЛАМ. Золото через addGoldReward
// (сезонный множитель — правило проекта: прямая награда запрещена), опыт
// через addExperience. Сдача не по цели отказывает ДО выдачи и ДО удаления
// строки: не бывает «забрал и потерял».
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ERRAND_TEMPLATES } from '../systems/PersonalErrands';
import { npcReputationReaction } from '../services/ReputationService';
import { NPC_DIALOGUES } from '../data/npcDialogues';
import { RACES, raceCheckpoints, RACE_RADIUS } from '../systems/TournamentService';
import { WELCOME_DAYS, WELCOME_DAYS_COUNT, WELCOME_INTERVAL_MS } from '../systems/WelcomeRewards';
import { ITEMS_DATABASE } from '../data/items';
import { PETS_DATABASE } from '../services/PetService';
import { MOUNTS } from '../systems/MountSystem';
import { SIEGE_MONSTER_ID, SIEGE_TOTAL, SIEGE_QUEST_ID, SIEGE_REWARD_GOLD, SIEGE_REWARD_EXP } from '../systems/SiegeOnboarding';
import { MONSTERS_DATABASE } from '../data/monsters';
import { HISTORICAL_EVENTS } from '../data/historicalEvents';
import { FACTIONS } from '../services/ReputationService';
import { ARCHERY_TARGET_ID, ARCHERY_TARGETS, ARCHERY_MIN_RANGE, archeryTargetPositions, archeryCenter, ARCHERY_ID } from '../systems/ArcheryContest';
import { ADVENTURES } from '../data/adventures';
import { NPC_GIFT_COST, NPC_GIFT_INTERVAL_MS } from '../services/NpcMemoryService';
import { NPC_DYNAMIC_PROFILES } from '../data/npcDynamicProfiles';
import { LEGACY_TITLE_RU, LEGACY_GOLD, LEGACY_EXP, LEGACY_REQUIRED_CONSEQUENCES } from '../systems/StoryLegacy';
import { promoCodeFor, normalizePromoCode, PROMO_NEWCOMER_MAX_LEVEL, PROMO_INVITER_GOLD, PROMO_REDEEMER_GOLD } from '../systems/PromoReferrals';
import { LOGIN_STREAK_MAX, LOGIN_REWARDS, loginRewardFor } from '../systems/DailyLogin';
import { BESTIARY_FIRST_KILL_EXP, BESTIARY_MILESTONES } from '../systems/Bestiary';

const корень = join(__dirname, '..', '..', '..');
const читать = (p: string): string => readFileSync(join(корень, p), 'utf-8');

function must(условие: unknown, причина: string): asserts условие {
  if (!условие) throw new Error(причина);
}

const сервис = читать('server/src/systems/PersonalErrands.ts');
const маршруты = читать('server/src/routes/game.ts');
const клиент = читать('client/src/app/panels.ts');
const api = читать('client/src/app/api.ts');
const миграция = читать('database/migrations/083_personal_errands.sql');

describe('Шаблоны: покрыты все шесть дел наблюдений', () => {
  it('по шаблону на каждый kind, числа в рамках задач дня', () => {
    const kinds = new Set(ERRAND_TEMPLATES.map((t) => t.kind));
    for (const k of ['monsterKill', 'dungeonClear', 'questDone', 'pvpWin', 'auctionSale', 'tradeDone']) {
      must(kinds.has(k as never), `шаблона для ${k} нет: наблюдение этого дела не превращается в предложение`);
    }
    for (const t of ERRAND_TEMPLATES) {
      must(t.target > 0 && t.target <= 25, `цель шаблона ${t.id} (${t.target}) вне рамок задач дня`);
      must(t.rewardGold >= 150 && t.rewardGold <= 1000, `награда ${t.id} (${t.rewardGold}) не калибрована по задачам дня`);
      must(t.rewardExp > 0, `у шаблона ${t.id} нет опыта`);
      must(t.npcRu.length > 0 && t.titleRu.length > 0, `у шаблона ${t.id} нет имени НПС или названия`);
    }
  });
});

describe('Хранение: одна строка, ленивый прогресс', () => {
  it('миграция с персонажем-ключом', () => {
    must(/CREATE TABLE IF NOT EXISTS personal_errands \(/.test(миграция), 'миграции поручений нет');
    must(/character_id UUID PRIMARY KEY/.test(миграция),
      'ключ не по персонажу: активных поручений больше одного');
  });

  it('прогресс считается разницей с базой, не кэшем', () => {
    must(/профиль\.counts\[строка\.kind\] \?\? 0\) - строка\.base_count/.test(сервис),
      'прогресс не из разницы с базой: он разойдётся с наблюдением');
    must(!/progress\s*INTEGER/.test(миграция), 'в строке лежит кэш прогресса: второй источник истины');
  });

  it('устаревший шаблон снимается, а не висит вечно', () => {
    // §379: после снятия показывается предложение нового поручения, а при
    // пустом профиле - честное 'none'. Инвариант прежний: строка удалена.
    must(/DELETE FROM personal_errands WHERE character_id = \$1', \[characterId\]\);\s*\n\s*return \(await this\.предложение\(characterId\)\)/.test(сервис),
      'поручение с исчезнувшим шаблоном висит вечно: персонаж заперт');
  });
});

describe('Приём и сдача: правила доступа к награде', () => {
  it('приём требует профиля и не проходит поверх активного', () => {
    must(/if \(!профиль\.top\) return \{ ok: false, code: 'errand_no_profile' \};/.test(сервис),
      'поручение даётся без наблюдений: персональности нет — это меню');
    must(/if \(active\.state === 'active' \|\| active\.state === 'done'\) return \{ ok: false, code: 'errand_already_active' \};/.test(сервис),
      'второе поручение принимается поверх активного');
    must(/профиль\.counts\[шаблонP\.kind\] \?\? 0\]/.test(сервис),
      'база не зафиксирована на момент принятия: прежние заслуги идут в прогресс');
  });

  it('сдача отказывает до выдачи и до удаления', () => {
    const claim = сервис.slice(сервис.indexOf('async claim'));
    must(/errand_not_done/.test(claim), 'недоведённое поручение сдаётся: награда без работы');
    const выдача = claim.indexOf('addGoldReward');
    const удаление = claim.indexOf('DELETE FROM personal_errands');
    must(выдача > 0 && удаление > выдача, 'строка удаляется до выдачи награды: сбой = потерянное поручение');
  });

  it('награда по правилам проекта', () => {
    must(/addGoldReward\(characterId, шаблонP\.rewardGold\)/.test(сервис),
      'золото поручения идёт мимо addGoldReward: сезонный множитель обойдён');
    must(/addExperience\(characterId, шаблонP\.rewardExp\)/.test(сервис), 'опыт не начисляется');
  });
});

describe('Маршруты и клиент', () => {
  it('три маршрута проверяют владение', () => {
    for (const путь of ["'/errand'", "'/errand/accept'", "'/errand/claim'"]) {
      must(маршруты.includes(путь), `маршрута ${путь} нет`);
    }
    must((маршруты.match(/свой\.userId !== req\.userId/) ?? []).length >= 1 &&
      /requireCharacterOwnership\(\),\s*\n\s*asyncHandler\(async \(req: Request, res: Response\) => \{\s*\n\s*const result = await поручения\.accept/.test(маршруты),
      'приём поручения не проверяет владение персонажем');
  });

  it('клиент показывает предложение, прогресс и награду', () => {
    must(/api\.errand\(charId\)/.test(клиент), 'панель задач не зовёт поручение');
    must(/api\.errandAccept\(charId\)/.test(клиент),
      'кнопка приёма не подключена: §367 не доходит до игрока');
    must(/e\.state === 'offer'/.test(клиент),
      'состояние предложения не рисуется - игрок не видит, что НПС предлагает');
    must(/t\('errand\.accept'\)/.test(клиент), 'кнопка приёма без словаря');
    must(/api\.errandClaim\(charId\)/.test(клиент), 'кнопка награды не подключена');
    must(/errand\.in_progress/.test(клиент), 'активное поручение рисует выдуманный текст кнопки');
    must(/en2 \? e\.template\.npc : e\.template\.npcRu/.test(клиент),
      'имя НПС всегда по-русски: en-игрок читает чужой язык');
    must(/JSON\.stringify\(\{ characterId \}\)/.test(api), 'accept/claim не шлют персонажа');
  });

  it('каждый шаблон называет существующего НПС', () => {
    // §410: «Наставник Тени» не существовал в мире — поручение за pvpWin
    // не мог предложить ни один НПС.
    for (const t of ERRAND_TEMPLATES) {
      must(NPC_DIALOGUES.some((d) => d.nameRu === t.npcRu),
        `НПС «${t.npcRu}» из шаблона ${t.id} нет в мире: поручение некому предложить`);
    }
  });

  it('диалог показывает реакцию на репутацию и личное поручение (§410)', () => {
    const маршрутНпс = читать('server/src/routes/npc.ts');
    const диалог = читать('client/src/app/dialogue.ts');
    must(/npcReputationReaction\(dialogue\.role, rows\)/.test(маршрутНпс),
      'НПС не спрашивает репутацию перед разговором');
    must(/reaction: реакция, errand: личное/.test(маршрутНпс),
      'ответ диалога не отдаёт реакцию и поручение');
    must(/поручение\.template\.npcRu === dialogue\.nameRu/.test(маршрутНпс),
      'поручение предлагает не тот НПС, который за него отвечает');
    must(/reaction\?\.textRu/.test(диалог),
      'клиент не рисует реакцию на репутацию');
    must(/renderErrand\(data\.errand\)/.test(диалог),
      'клиент не рисует поручение в диалоге');
  });

  it('предложение выводится из профиля, пока поручения нет (§379)', () => {
    // Состояние 'offer' обязано считаться ТЕМ ЖЕ выведением, что и accept:
    // разъехались бы - игрок принял бы не то, что ему показывали.
    must(/state: 'none' \| 'offer' \| 'active' \| 'done'/.test(сервис),
      'состояние предложения не объявлено в типе');
    const выведение = сервис.slice(сервис.indexOf('private async предложение'));
    must(выведение.includes('наблюдения.profile') && выведение.includes('шаблон(профиль.top)'),
      'предложение выводится не из профиля наблюдений');
    // Обе ветки «поручения нет» (новичок и снятый устаревший шаблон) зовут его.
    must(сервис.split('await this.предложение(characterId)').length - 1 === 2,
      'не обе ветки пустого статуса показывают предложение');
  });
});

describe('Награды за коллекцию бестиария (§427)', () => {
  it('ступени растут, награда одна на ступень', () => {
    expect(BESTIARY_MILESTONES.length).toBeGreaterThan(0);
    for (let i = 1; i < BESTIARY_MILESTONES.length; i++) {
      expect(BESTIARY_MILESTONES[i].count).toBeGreaterThan(BESTIARY_MILESTONES[i - 1].count);
      expect(BESTIARY_MILESTONES[i].gold).toBeGreaterThan(BESTIARY_MILESTONES[i - 1].gold);
    }
    const src = читать('server/src/systems/Bestiary.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    const migration = читать('database/migrations/096_bestiary_milestones.sql');
    must(/ON CONFLICT \(character_id, milestone\) DO NOTHING/.test(src), 'ступень можно забрать дважды');
    must(/if \(list\.discovered < def\.count\) return \{ ok: false, code: 'not_reached' \}/.test(src), 'ступень открывается раньше срока');
    must(/addGoldReward\(characterId, def\.gold\)/.test(src), 'золото мимо addGoldReward');
    must(/addExperience\(characterId, def\.exp\)/.test(src), 'опыт мимо addExperience');
    must(/gameRouter\.get\('\/bestiary\/milestones'/.test(routes), 'нет маршрута ступеней');
    must(/gameRouter\.post\('\/bestiary\/milestones\/claim'/.test(routes), 'нет получения ступени');
    must(/api\.bestiaryMilestoneClaim\(characterId, m\.count\)/.test(panel), 'кнопка ступени не подключена');
    must(/bestiaryMilestoneClaim: \(characterId: string/.test(apiSrc), 'клиент не зовёт получение ступени');
    must(/CREATE TABLE IF NOT EXISTS bestiary_milestones/.test(migration), 'нет таблицы ступеней');
  });
});

describe('Календарь мира (§426)', () => {
  it('маршрут отдаёт дату, сезон, погоду и праздник', () => {
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    must(/gameRouter\.get\('\/world-calendar'/.test(routes), 'нет маршрута календаря');
    must(/worldTimeAt\(now\)/.test(routes), 'календарь не берёт мировое время');
    must(/seasonalEvent\.getActive\(now\)/.test(routes), 'календарь не берёт праздник');
    must(/api\.worldCalendar\(characterId\)/.test(panel), 'раздел не читает календарь');
    must(/renderWorldCalendar\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/worldCalendar: \(characterId: string/.test(apiSrc), 'клиент не зовёт календарь');
  });
});

describe('Бестиарий — журнал охотника (§425)', () => {
  it('первое убийство вида даёт опыт, вид есть в мире', () => {
    expect(BESTIARY_FIRST_KILL_EXP).toBeGreaterThan(0);
    const src = читать('server/src/systems/Bestiary.ts');
    const socket = читать('server/src/socket/GameSocketHandler.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    const migration = читать('database/migrations/095_bestiary.sql');
    must(/if \(!MONSTERS_DATABASE\[monsterId\]\) return false/.test(src), 'журнал принимает вид не из мира');
    must(/ON CONFLICT \(character_id, monster_id\) DO UPDATE/.test(src), 'повторное убийство не копит счётчик');
    must(/addExperience\(characterId, BESTIARY_FIRST_KILL_EXP\)/.test(src), 'опыт за первый вид не выдаётся');
    must(/бестиарий\.recordKill\(attacker\.id, def\.id\)/.test(socket), 'убийство не пишется в журнал');
    must(/gameRouter\.get\('\/bestiary'/.test(routes), 'нет маршрута журнала');
    must(/api\.bestiary\(characterId\)/.test(panel), 'раздел не читает журнал');
    must(/renderBestiary\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/bestiary: \(characterId: string/.test(apiSrc), 'клиент не зовёт журнал');
    must(/CREATE TABLE IF NOT EXISTS bestiary_kills/.test(migration), 'нет таблицы журнала');
    expect(Object.keys(MONSTERS_DATABASE).length).toBeGreaterThan(0);
  });
});

describe('Ежедневный вход и серия дней (§424)', () => {
  it('награда растёт по дням серии и ограничена седьмым днём', () => {
    expect(LOGIN_STREAK_MAX).toBe(7);
    expect(LOGIN_REWARDS.length).toBe(LOGIN_STREAK_MAX);
    for (let i = 1; i < LOGIN_REWARDS.length; i++) {
      expect(LOGIN_REWARDS[i].gold).toBeGreaterThan(LOGIN_REWARDS[i - 1].gold);
      expect(LOGIN_REWARDS[i].exp).toBeGreaterThan(LOGIN_REWARDS[i - 1].exp);
    }
    expect(loginRewardFor(0).day).toBe(1);
    expect(loginRewardFor(99).day).toBe(LOGIN_STREAK_MAX);
    expect(loginRewardFor(3).gold).toBe(LOGIN_REWARDS[2].gold);
  });

  it('награда одна в день, пропуск сбрасывает серию', () => {
    const src = читать('server/src/systems/DailyLogin.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    const migration = читать('database/migrations/094_login_streak.sql');
    must(/WHERE character_id = \$1 AND last_claim_date < CURRENT_DATE/.test(src), 'нет защиты от второй награды в день');
    must(/ON CONFLICT \(character_id\) DO NOTHING/.test(src), 'нет защиты от двойной вставки');
    must(/WHEN last_claim_date = CURRENT_DATE - 1/.test(src), 'серия не продолжается со вчерашнего дня');
    must(/addGoldReward\(characterId, reward\.gold\)/.test(src), 'золото мимо addGoldReward');
    must(/addExperience\(characterId, reward\.exp\)/.test(src), 'опыт мимо addExperience');
    must(/gameRouter\.get\('\/daily-login'/.test(routes), 'нет маршрута входа');
    must(/gameRouter\.post\('\/daily-login\/claim'/.test(routes), 'нет получения награды');
    must(/api\.dailyLoginClaim\(characterId\)/.test(panel), 'кнопка входа не подключена');
    must(/renderLoginStreak\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/dailyLoginClaim: \(characterId: string/.test(apiSrc), 'клиент не зовёт награду входа');
    must(/CREATE TABLE IF NOT EXISTS login_streaks/.test(migration), 'нет таблицы серий');
  });
});

describe('Приглашение друга по промо-коду (§423)', () => {
  it('код строится из id персонажа и разбирается обратно', () => {
    const id = '12345678-90ab-cdef-1111-222233334444';
    const code = promoCodeFor(id);
    expect(code).toBe('EOS-1234567890AB');
    expect(normalizePromoCode(code)).toBe('1234567890AB');
    expect(normalizePromoCode('eos 1234-5678 90ab')).toBe('1234567890AB');
    expect(normalizePromoCode('zzz')).toHaveLength(0);
    expect(PROMO_NEWCOMER_MAX_LEVEL).toBeGreaterThanOrEqual(1);
    expect(PROMO_INVITER_GOLD).toBeGreaterThan(0);
    expect(PROMO_REDEEMER_GOLD).toBeGreaterThan(0);
  });

  it('код нельзя применить дважды, себе и после новичкового уровня', () => {
    const src = читать('server/src/systems/PromoReferrals.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    const migration = читать('database/migrations/093_promo_referrals.sql');
    must(/ON CONFLICT \(redeemer_id\) DO NOTHING/.test(src), 'нет защиты от повторного применения');
    must(/character\.level > PROMO_NEWCOMER_MAX_LEVEL/.test(src), 'нет ограничения по уровню новичка');
    must(/inviter\.id === characterId \|\| inviter\.user_id === character\.userId/.test(src), 'можно пригласить самого себя');
    must(/addGoldReward\(characterId, PROMO_REDEEMER_GOLD\)/.test(src), 'награда приглашённому мимо addGoldReward');
    must(/addGoldReward\(inviter\.id, PROMO_INVITER_GOLD\)/.test(src), 'награда пригласившему мимо addGoldReward');
    must(/DELETE FROM promo_redemptions/.test(src), 'сбой награды не откатывает запись');
    must(/gameRouter\.get\('\/referral'/.test(routes), 'нет маршрута кода');
    must(/gameRouter\.post\('\/referral\/redeem'/.test(routes), 'нет применения кода');
    must(/api\.referralRedeem\(characterId, value\)/.test(panel), 'кнопка применения не подключена');
    must(/renderPromo\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/referralRedeem: \(characterId: string/.test(apiSrc), 'клиент не зовёт применение кода');
    must(/CREATE TABLE IF NOT EXISTS promo_redemptions/.test(migration), 'нет таблицы применений');
  });
});

describe('Наследие героя — последствия сюжета (§422)', () => {
  it('наследие требует двух последствий и даёт награду', () => {
    expect(LEGACY_REQUIRED_CONSEQUENCES).toBe(2);
    expect(LEGACY_GOLD).toBeGreaterThan(0);
    expect(LEGACY_EXP).toBeGreaterThan(0);
    expect(LEGACY_TITLE_RU.length).toBeGreaterThan(3);
  });

  it('выдаётся один раз, с откатом при сбое награды', () => {
    const src = читать('server/src/systems/StoryLegacy.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    const migration = читать('database/migrations/092_character_legacy.sql');
    must(/ON CONFLICT \(character_id\) DO NOTHING/.test(src), 'нет защиты от повторной выдачи');
    must(/addGoldReward\(characterId, LEGACY_GOLD\)/.test(src), 'золото мимо addGoldReward');
    must(/addExperience\(characterId, LEGACY_EXP\)/.test(src), 'опыт мимо addExperience');
    must(/DELETE FROM character_legacy/.test(src), 'сбой награды не откатывает наследие');
    must(/character_quests WHERE character_id = \$1 AND status = 'completed'/.test(src), 'главы не читаются из квестов');
    must(/character_history WHERE character_id = \$1/.test(src), 'выборы не читаются из истории');
    must(/gameRouter\.get\('\/legacy'/.test(routes), 'нет маршрута наследия');
    must(/gameRouter\.post\('\/legacy\/claim'/.test(routes), 'нет получения наследия');
    must(/api\.legacyClaim\(characterId\)/.test(panel), 'кнопка наследия не подключена');
    must(/renderLegacy\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/legacyClaim: \(characterId: string/.test(apiSrc), 'клиент не зовёт наследие');
    must(/CREATE TABLE IF NOT EXISTS character_legacy/.test(migration), 'нет таблицы наследия');
  });
});

describe('Память и дружба с жителями (§421)', () => {
  it('у жителей есть профили, подарок стоит золото и имеет срок', () => {
    expect(NPC_DYNAMIC_PROFILES.length).toBeGreaterThanOrEqual(20);
    expect(NPC_GIFT_COST).toBeGreaterThan(0);
    expect(NPC_GIFT_INTERVAL_MS).toBeGreaterThanOrEqual(20 * 60 * 60 * 1000);
    const ids = new Set(NPC_DYNAMIC_PROFILES.map((p) => p.npcId));
    expect(ids.size).toBe(NPC_DYNAMIC_PROFILES.length);
  });

  it('подарок списывает золото через spendGold, память не общая между NPC', () => {
    const src = читать('server/src/services/NpcMemoryService.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    must(/characters\.spendGold\(characterId, cost\)/.test(src), 'подарок не списывает золото');
    must(/Date\.now\(\) - last < NPC_GIFT_INTERVAL_MS/.test(src), 'нет паузы между подарками');
    must(/growFriendship\(npcId, characterId, 1\)/.test(src), 'подарок не растит дружбу');
    must(/givenQuests: \[\], completedQuests: \[\], playerNotes: \[\]/.test(src), 'память NPC делит массивы с DEFAULT_MEMORY');
    must(/interactionCount = \(memory\.interactionCount \?\? 0\) \+ 1/.test(src), 'счётчик взаимодействий не растёт');
    must(/gameRouter\.get\('\/npc\/relationships'/.test(routes), 'нет списка отношений');
    must(/gameRouter\.post\('\/npc\/gift'/.test(routes), 'нет маршрута подарка');
    must(/api\.npcGift\(characterId, r\.npcId\)/.test(panel), 'кнопка подарка не подключена');
    must(/renderNpcRelations\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/npcGift: \(characterId: string/.test(apiSrc), 'клиент не зовёт подарок');
  });
});

describe('Кинематографические приключения (§420)', () => {
  it('три истории с репликами на трёх языках и наградой', () => {
    expect(ADVENTURES.length).toBeGreaterThanOrEqual(3);
    const ids = new Set<string>();
    for (const a of ADVENTURES) {
      expect(ids.has(a.id)).toBe(false);
      ids.add(a.id);
      expect({ id: a.id, ru: !!a.titleRu, en: !!a.title, az: !!a.titleAz }).toEqual({ id: a.id, ru: true, en: true, az: true });
      expect({ id: a.id, ru: !!a.descRu, en: !!a.desc, az: !!a.descAz }).toEqual({ id: a.id, ru: true, en: true, az: true });
      expect(a.minLevel).toBeGreaterThanOrEqual(1);
      expect(a.rewardGold).toBeGreaterThan(0);
      expect(a.rewardExp).toBeGreaterThan(0);
      expect(a.lines.length).toBeGreaterThanOrEqual(3);
      for (const l of a.lines) {
        expect({ line: l.speaker, ru: !!l.textRu, en: !!l.text, az: !!l.textAz }).toEqual({ line: l.speaker, ru: true, en: true, az: true });
        expect({ line: l.speaker, ru: !!l.speakerNameRu, en: !!l.speakerName, az: !!l.speakerNameAz }).toEqual({ line: l.speaker, ru: true, en: true, az: true });
      }
    }
  });

  it('награда только за первое прохождение, сцена открывается сервером', () => {
    const svc = читать('server/src/systems/AdventureService.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    const cutscene = читать('client/src/app/cutscene.ts');
    const migration = читать('database/migrations/091_adventures.sql');
    must(/ON CONFLICT \(character_id, adventure_id\) DO NOTHING/.test(svc), 'нет защиты от повторной награды');
    must(/addGoldReward\(characterId, def\.rewardGold\)/.test(svc), 'золото мимо addGoldReward');
    must(/addExperience\(characterId, def\.rewardExp\)/.test(svc), 'опыт мимо addExperience');
    must(/DELETE FROM character_adventures/.test(svc), 'сбой награды не откатывает запись');
    must(/gameRouter\.get\('\/adventures'/.test(routes), 'нет списка приключений');
    must(/gameRouter\.post\('\/adventures\/scene'/.test(routes), 'нет выдачи сцены');
    must(/gameRouter\.post\('\/adventures\/complete'/.test(routes), 'нет завершения приключения');
    must(/api\.adventureScene\(characterId, a\.id\)/.test(panel), 'кнопка не открывает сцену');
    must(/playCutscene\(cutscene/.test(panel), 'сцена не показывается оверлеем');
    must(/renderAdventures\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/adventureComplete: \(characterId: string/.test(apiSrc), 'клиент не завершает приключение');
    must(/textAz/.test(cutscene), 'оверлей не знает азербайджанский текст');
    must(/CREATE TABLE IF NOT EXISTS character_adventures/.test(migration), 'нет таблицы приключений');
  });
});

describe('Стрельбище Исфахана (§418)', () => {
  it('мишени стоят в ряд, цель — лук', () => {
    expect(ARCHERY_TARGETS).toBe(5);
    expect(MONSTERS_DATABASE[ARCHERY_TARGET_ID]).toBeDefined();
    expect(MONSTERS_DATABASE[ARCHERY_TARGET_ID].aggroRange).toBe(0);
    expect(ARCHERY_MIN_RANGE).toBeGreaterThan(2.5);
    const pts = archeryTargetPositions();
    expect(pts.length).toBe(ARCHERY_TARGETS);
    const c = archeryCenter();
    expect(Number.isFinite(c.x) && Number.isFinite(c.z)).toBe(true);
    expect(new Set(pts.map(p => p.x)).size).toBe(ARCHERY_TARGETS);
    expect(ARCHERY_ID).toBe('archery_isfahan');
  });

  it('стрельба проверяется сервером: лук, место и подсчёт мишеней', () => {
    const src = читать('server/src/systems/ArcheryContest.ts');
    const socket = читать('server/src/socket/GameSocketHandler.ts');
    const loop = читать('server/src/systems/GameLoop.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    must(/range < ARCHERY_MIN_RANGE/.test(src), 'стрелять можно без лука');
    must(/spawnMonster\(monster, p, character\.serverId/.test(src), 'мишени не появляются');
    must(/onTargetDefeated/.test(src), 'нет подсчёта мишеней');
    must(/addGoldReward\(owner, ARCHERY_REWARD_GOLD\)/.test(src), 'награда мимо addGoldReward');
    must(/стрельбище\.attachAI\(/.test(loop), 'стрельбище не подключено к ИИ');
    must(/стрельбище\.isArcheryInstance\(monsterCtx\.instanceId\)/.test(socket), 'убийство мишени не засчитывается');
    must(/gameRouter\.get\('\/archery'/.test(routes), 'нет маршрута стрельбища');
    must(/gameRouter\.post\('\/archery\/start'/.test(routes), 'нет старта стрельбы');
    must(/api\.archeryStart\(characterId\)/.test(panel), 'кнопка старта не подключена');
    must(/renderArchery\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/archeryStart: \(characterId: string\)/.test(apiSrc), 'клиент не зовёт старт стрельбы');
  });
});

describe('Живая история Сефевидов (§417)', () => {
  it('у событий есть ветви, фракции и тексты на трёх языках', () => {
    expect(HISTORICAL_EVENTS.length).toBeGreaterThanOrEqual(3);
    const factions = FACTIONS.map(f => f.id);
    const ids = new Set<string>();
    for (const ev of HISTORICAL_EVENTS) {
      expect(ids.has(ev.id)).toBe(false);
      ids.add(ev.id);
      expect(ev.choices.length).toBeGreaterThanOrEqual(2);
      expect({ id: ev.id, ru: !!ev.titleRu, en: !!ev.title, az: !!ev.titleAz }).toEqual({ id: ev.id, ru: true, en: true, az: true });
      expect({ id: ev.id, ru: !!ev.descRu, en: !!ev.desc, az: !!ev.descAz }).toEqual({ id: ev.id, ru: true, en: true, az: true });
      for (const c of ev.choices) {
        expect({ ev: ev.id, faction: factions.includes(c.faction) }).toEqual({ ev: ev.id, faction: true });
        expect(c.rep).toBeGreaterThan(0);
        expect({ c: c.id, ru: !!c.labelRu, en: !!c.label, az: !!c.labelAz }).toEqual({ c: c.id, ru: true, en: true, az: true });
        expect({ c: c.id, ru: !!c.outcomeRu, en: !!c.outcome, az: !!c.outcomeAz }).toEqual({ c: c.id, ru: true, en: true, az: true });
      }
      // Варианты одного события ведут в разные ветви
      expect(new Set(ev.choices.map(c => c.branch)).size).toBe(ev.choices.length);
    }
  });

  it('выбор сохраняется один раз и меняет репутацию через сервис', () => {
    const src = читать('server/src/systems/LivingHistory.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    must(/ON CONFLICT \(character_id, event_id\) DO NOTHING/.test(src), 'нет защиты от повторного выбора');
    must(/addReputation\(characterId, choice\.faction, choice\.rep\)/.test(src), 'репутация не меняется');
    must(/character_titles/.test(src), 'титул не выдаётся');
    must(/addGoldReward\(characterId, choice\.gold\)/.test(src), 'золото мимо addGoldReward');
    must(/DELETE FROM character_history/.test(src), 'неудачная выдача не откатывает выбор');
    must(/gameRouter\.get\('\/history'/.test(routes), 'нет маршрута истории');
    must(/gameRouter\.post\('\/history\/choose'/.test(routes), 'нет маршрута выбора');
    must(/api\.historyChoose\(characterId, ev\.id, c\.id\)/.test(panel), 'кнопка выбора не подключена');
    must(/renderHistory\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/historyChoose: \(characterId: string/.test(apiSrc), 'клиент не зовёт выбор');
  });
});

describe('Осада Исфахана (§416, §428)', () => {
  it('враг осады и награда заданы верно', () => {
    expect(SIEGE_TOTAL).toBe(5);
    expect(MONSTERS_DATABASE[SIEGE_MONSTER_ID]).toBeDefined();
    expect(MONSTERS_DATABASE[SIEGE_MONSTER_ID].level).toBeLessThanOrEqual(3);
    expect(SIEGE_QUEST_ID).toBe('main_001_awakening');
    expect(SIEGE_REWARD_GOLD).toBeGreaterThan(0);
    expect(SIEGE_REWARD_EXP).toBeGreaterThan(0);
  });

  it('первый вход не уводит из Исфахана, а победа открывает сюжет', () => {
    const src = читать('server/src/systems/SiegeOnboarding.ts');
    const socket = читать('server/src/socket/GameSocketHandler.ts');
    const loop = читать('server/src/systems/GameLoop.ts');
    const routes = читать('server/src/routes/game.ts');
    const client = читать('client/src/app/siege.ts');
    const world = читать('client/src/app/world.ts');
    const apiSrc = читать('client/src/app/api.ts');
    must(!/UPDATE characters/.test(src), 'осада снова переносит персонажа из его точки спавна');
    must(/character\.region !== Region\.ISFAHAN/.test(src), 'осада должна идти только в столице');
    must(/Осада Исфахана/.test(src), 'осада снова называется осадой Тебриза');
    must(/spawnMonster\(monster, pos, shardId\)/.test(src), 'враги осады не появляются');
    must(/addGoldReward\(characterId, SIEGE_REWARD_GOLD\)/.test(src), 'золото мимо addGoldReward');
    must(/quests\.accept\(characterId, SIEGE_QUEST_ID\)/.test(src), 'сюжетная линия не открывается');
    must(/осада\.attachAI\(/.test(loop), 'осада не подключена к ИИ');
    must(/осада\.ensureStarted\(character/.test(socket), 'вход не запускает осаду');
    must(/осада\.isSiegeInstance\(monsterCtx\.instanceId\)/.test(socket), 'убийство врага осады не засчитывается');
    must(/gameRouter\.get\('\/siege'/.test(routes), 'нет маршрута состояния осады');
    must(/initSiegeOnboarding\(me\.id\)/.test(world), 'клиент не запускает осаду');
    must(/stopSiegeOnboarding\(\)/.test(world), 'опрос осады не останавливается при выходе');
    must(/api\.siege\(characterId\)/.test(client), 'клиент не опрашивает осаду');
    must(/siege: \(characterId: string\)/.test(apiSrc), 'нет метода API осады');
  });
});

describe('7 дней героя Империи (§415)', () => {
  it('семь дней и семь разных наград, все цели существуют', () => {
    expect(WELCOME_DAYS.length).toBe(WELCOME_DAYS_COUNT);
    expect(WELCOME_INTERVAL_MS).toBe(20 * 60 * 60 * 1000);
    expect(WELCOME_DAYS.map(d => d.day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const kinds = new Set<string>();
    for (const d of WELCOME_DAYS) {
      const rw = d.reward;
      kinds.add(rw.kind);
      if (rw.kind === 'item' && rw.itemId !== 'weapon_upgrade') {
        expect({ day: d.day, exists: Boolean(ITEMS_DATABASE[rw.itemId]) }).toEqual({ day: d.day, exists: true });
      }
      if (rw.kind === 'pet') {
        expect({ day: d.day, exists: PETS_DATABASE.some(p => p.id === rw.petId) }).toEqual({ day: d.day, exists: true });
      }
      if (rw.kind === 'mount') {
        expect({ day: d.day, exists: Boolean(MOUNTS[rw.mountId]) }).toEqual({ day: d.day, exists: true });
      }
    }
    expect({ kinds: [...kinds].sort() }).toEqual({ kinds: ['gold', 'item', 'mount', 'pet', 'title'] });
  });

  it('выдача защищена от двойного нажатия и идёт через общие награды', () => {
    const src = читать('server/src/systems/WelcomeRewards.ts');
    const routes = читать('server/src/routes/game.ts');
    const panel = читать('client/src/app/panels.ts');
    const apiSrc = читать('client/src/app/api.ts');
    must(/RETURNING days_claimed/.test(src), 'нет атомарного захвата дня');
    must(/last_claim_at <= NOW\(\) - \(\$2 \|\| ' milliseconds'\)::interval/.test(src), 'нет 20-часовой паузы');
    must(/addGoldReward\(characterId, reward\.amount\)/.test(src), 'золото мимо addGoldReward');
    must(/INSERT INTO character_titles/.test(src), 'титул не выдаётся');
    must(/mounts\.addMount\(characterId, reward\.mountId\)/.test(src), 'скакун не выдаётся');
    must(/pets\.acquirePet\(characterId, reward\.petId\)/.test(src), 'питомец не выдаётся');
    must(/gameRouter\.get\('\/welcome'/.test(routes), 'нет маршрута прогресса');
    must(/gameRouter\.post\('\/welcome\/claim'/.test(routes), 'нет маршрута выдачи');
    must(/api\.welcomeClaim\(characterId\)/.test(panel), 'кнопка выдачи не подключена');
    must(/renderWelcome\(box, charId\)/.test(panel), 'раздел не вызван в панели задач');
    must(/welcomeClaim: \(characterId: string\)/.test(apiSrc), 'клиент не зовёт выдачу');
  });
});

describe('Конные турниры и фестивали (§414)', () => {
  it('трассы ведут по контрольным точкам своего региона', () => {
    expect(RACES.length).toBeGreaterThanOrEqual(3);
    for (const race of RACES) {
      const points = raceCheckpoints(race);
      expect(points.length).toBe(race.offsets.length);
      expect(points.length).toBeGreaterThanOrEqual(2);
      expect(RACE_RADIUS).toBeGreaterThan(0);
      expect(race.timeLimitMs).toBeGreaterThan(0);
      expect(race.rewardGold).toBeGreaterThan(0);
      expect(race.rewardExp).toBeGreaterThan(0);
      for (const p of points) expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
    }
  });

  it('скачки проверяются сервером, а не клиентом', () => {
    const турнир = читать('server/src/systems/TournamentService.ts');
    const маршруты = читать('server/src/routes/game.ts');
    const сокет = читать('server/src/socket/GameSocketHandler.ts');
    const клиент = читать('client/src/app/panels.ts');
    const api = читать('client/src/app/api.ts');
    must(/await this\.mounts\.getActiveMount\(characterId\)/.test(турнир),
      'скачки стартуют без скакуна');
    must(/Math\.hypot\(position\.x - target\.x, position\.z - target\.z\) > RACE_RADIUS/.test(турнир),
      'ворота не на расстоянии: скачку можно зачесть издалека');
    must(/addGoldReward\(characterId, def\.rewardGold\)/.test(турнир), 'награда мимо addGoldReward');
    must(/gameRouter\.get\('\/tournament'/.test(маршруты), 'нет маршрута турниров');
    must(/gameRouter\.post\('\/tournament\/start'/.test(маршруты), 'нет старта скачек');
    must(/турниры\.onMove\(characterId/.test(сокет), 'движение не двигает скачку');
    must(/api\.tournamentStart\(characterId, race\.id\)/.test(клиент), 'кнопка старта не подключена');
    must(/tournament: \(characterId: string\)/.test(api), 'клиент не зовёт турниры');
  });
});

describe('Реакция НПС на репутацию (§410)', () => {
  it('роль смотрит на свою фракцию, порог 100', () => {
    const rows = [
      { faction: 'qizilbash', reputation: 300 },
      { faction: 'sufi', reputation: -150 },
      { faction: 'merchants', reputation: 0 },
      { faction: 'assassins', reputation: 0 },
    ];
    const guard = npcReputationReaction('guard', rows);
    must(guard?.faction === 'qizilbash' && !guard.hostile, 'страж не видит заслуг перед кызылбашами');
    must(/Воин/.test(guard!.textRu), 'реакция не называет ранг игрока');
    const sufi = npcReputationReaction('mystic', rows);
    must(sufi?.faction === 'sufi' && sufi.hostile, 'мистик не враждебен при дурной репутации');
    must(/руки при себе/.test(sufi!.textRu), 'враждебная реплика без предупреждения');
  });

  it('без заметной репутации реакции нет', () => {
    must(npcReputationReaction('guard', [{ faction: 'qizilbash', reputation: 99 }]) === null,
      'реакция раньше первого ранга: НПС говорит о том, чего не знает');
    must(npcReputationReaction('merchant', []) === null, 'пустая репутация даёт реакцию');
  });
});
