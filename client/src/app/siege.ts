// ============================================================
// «Осада Исфахана» — первый бой новичка (§416, §428)
// ============================================================
// Сервер при первом входе оставляет нового героя в столице и порождает
// отряд врагов. Клиент показывает короткую сцену с тревогой,
// включает боевую музыку и следит за счётом побед. После пятой победы
// сообщает о награде и возвращает спокойную музыку.
import { api } from './api';
import { session } from './state';
import { t } from './i18n';
import { toast } from './hud';
import { audio } from './audio';
import { playCutscene, type CutsceneData } from './cutscene';

let timer: number | null = null;
let pollingFor: string | null = null;

/** Короткая сцена тревоги перед первым боем. */
const SIEGE_SCENE: CutsceneData = {
  id: 'cut_siege_isfahan',
  title: 'The Siege of Isfahan',
  titleRu: 'Осада Исфахана',
  backdrop: 'isfahan_gate',
  lines: [
    {
      speaker: 'narrator', speakerName: 'Рассказчик',
      text: 'Alarm bells ring over Isfahan. Enemy squads are coming to the city gates.',
      textRu: 'Над Исфаханом бьют колокола тревоги. Вражеские отряды идут к городским воротам.',
    },
    {
      speaker: 'npc_guard_captain', speakerName: 'Командир стражи Исфахана',
      text: 'You there! The townsfolk are still inside. Help me hold the gate!',
      textRu: 'Эй, ты! Жители ещё в городе. Помоги удержать ворота!',
      delay: 400,
    },
    {
      speaker: 'npc_guard_captain', speakerName: 'Командир стражи Исфахана',
      text: 'Five raiders. Strike them down, and the city will remember your name.',
      textRu: 'Пятеро налётчиков. Побей их — и город запомнит твоё имя.',
    },
  ],
} as CutsceneData;

export function stopSiegeOnboarding(): void {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
  pollingFor = null;
}

export async function initSiegeOnboarding(characterId: string): Promise<void> {
  try {
    const status = await api.siege(characterId);
    if (status.completed || !status.active) return;

    const startBattle = (): void => {
      audio.pokeCombat(60);
      toast(t('siege.started'), 'error');
    };
    playCutscene(SIEGE_SCENE, startBattle);

    if (pollingFor === characterId) return;
    stopSiegeOnboarding();
    pollingFor = characterId;
    let lastKills = status.kills;
    timer = window.setInterval(async () => {
      if (session.character?.id !== characterId) { stopSiegeOnboarding(); return; }
      try {
        const st = await api.siege(characterId);
        if (st.completed) {
          stopSiegeOnboarding();
          audio.setMusicMood('explore');
          toast(t('siege.completed'), 'success');
          return;
        }
        if (!st.active) { stopSiegeOnboarding(); return; }
        if (st.kills !== lastKills) {
          lastKills = st.kills;
          toast(t('siege.progress').replace('{kills}', String(st.kills)).replace('{total}', String(st.total)), 'info');
        }
      } catch {
        /* сеть пропала — попробуем на следующем шаге */
      }
    }, 2000);
  } catch {
    /* осада не должна мешать входу в мир */
  }
}
