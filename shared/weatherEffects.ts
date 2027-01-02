// ============================================================
// Погодные эффекты — Empire of Safavids
// ============================================================
// Модификаторы видимости, скорости, опыта и спавна монстров
// в зависимости от погоды и времени суток.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правильа обязана быть одинаковой на сервере
// и клиенте: эффекты берутся из одного справочника WEATHER_EFFECTS.

import { Weather, WEATHER_EFFECTS, Season } from '../server/src/systems/WorldTimeSystem';

export interface WeatherEffects {
  visibilityMod: number;
  speedMod: number;
  expMod: number;
  spawnMod: number;
  specialMobs: string[];
  nameRu: string;
}

export function getWeatherEffects(weather: Weather): WeatherEffects {
  const data = WEATHER_EFFECTS[weather];
  if (!data) throw new Error(`Unknown weather: ${weather}`);
  return {
    visibilityMod: data.visibilityMod,
    speedMod: data.speedMod,
    expMod: data.expMod,
    spawnMod: data.spawnMod,
    specialMobs: data.specialMobs,
    nameRu: data.nameRu,
  };
}

export function getSeasonEffects(_season: Season) {
  // Сезонные бонусы (например, опыт, золото) можно добавить здесь.
  // Пока возвращаем единицы, чтобы файл компилировался.
  return {
    expMod: 1,
    spawnMod: 1,
  };
}

export function weatherList(): Weather[] {
  return Object.keys(WEATHER_EFFECTS) as Weather[];
}

export function seasonList(): Season[] {
  return ['spring', 'summer', 'autumn', 'winter'];
}
