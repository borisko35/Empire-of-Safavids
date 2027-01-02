// ============================================================
// Диалоги NPC — Empire of Safavids
// ============================================================
// Диалоги по профессии и полу. Сервер выдаёт текст, клиент показывает.
// Все тексты на русском для простоты локализации позже.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: строки берутся из одного места.

import { NpcCharacter } from './npcPopulation';

export type DialogueLine = {
  /** Имя персонажа, говорящего */
  speaker: string;
  /** Сам текст */
  textRu: string;
  /** Возможный выбор игрока (опционально) */
  choices?: { labelRu: string; next: string }[];
};

export function merchantDialogue(hour: number): DialogueLine {
  if (hour >= 6 && hour < 12) {
    return {
      speaker: 'merchant',
      textRu: 'Доброе утро! У меня хорошие товары для вас.',
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      speaker: 'merchant',
      textRu: 'Привет! Посмотрите, что у меня есть — всё свежее.',
    };
  }
  if (hour >= 18 && hour < 22) {
    return {
      speaker: 'merchant',
      textRu: 'Вечер! Выбирайте, пока не закрылово.',
    };
  }
  return {
    speaker: 'merchant',
    textRu: 'Добрый вечер.',
  };
}

function guardDialogue(hour: number): DialogueLine {
  if (hour >= 6 && hour < 12) {
    return {
      speaker: 'guard',
      textRu: 'Доброе утро. Куда идёте?',
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      speaker: 'guard',
      textRu: 'Га! Пройдёте через ворота? Плата.',
    };
  }
  if (hour >= 18 && hour < 22) {
    return {
      speaker: 'guard',
      textRu: 'Вечер. Стража на месте.',
    };
  }
  return {
    speaker: 'guard',
    textRu: 'Ночь.',
  };
}

export function scholarDialogue(hour: number): DialogueLine {
  if (hour >= 8 && hour < 13) {
    return {
      speaker: 'scholar',
      textRu: 'Здравствуйте. Есть вопросы по науке?',
    };
  }
  return {
    speaker: 'scholar',
    textRu: 'Отдыхаю. Приходите позже.',
  };
}

export function healerDialogue(hour: number): DialogueLine {
  if (hour >= 8 && hour < 18) {
    return {
      speaker: 'healer',
      textRu: 'Здравствуйте. Что болит?',
    };
  }
  return {
    speaker: 'healer',
    textRu: 'Спасибо, отдыхаю.',
  };
}

export function defaultDialogue(occupation: NpcCharacter['occupation']): DialogueLine {
  switch (occupation) {
    case 'merchant':
      return merchantDialogue(12); // default noon
    case 'guard':
      return guardDialogue(12);
    case 'scholar':
      return scholarDialogue(12);
    case 'healer':
      return healerDialogue(12);
    default:
      return {
        speaker: 'npc',
        textRu: 'Привет.',
      };
  }
}

export function dialogueList(): string[] {
  return ['merchant', 'guard', 'scholar', 'healer'];
}
