// ============================================================
// Погодные триггеры событий — Empire of Safavids
// ============================================================
// Погода запускает события: гроза → Див Бури, песчаная буря → Див Песка.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на сервере
// и клиенте: триггеры зависят только от погоды.

export type WeatherTriggerEvent =
  | 'storm_djinn'
  | 'sand_div'
  | 'fog_assassin'
  | 'rain_spirit'
  | 'none';

export interface WeatherTrigger {
  weather: string;
  event: WeatherTriggerEvent;
  spawnChance: number; // 0-1
  descRu: string;
}

export const WEATHER_TRIGGERS: WeatherTrigger[] = [
  { weather: 'storm', event: 'storm_djinn', spawnChance: 0.3, descRu: 'Гроза: появляется Див Бури' },
  { weather: 'sandstorm', event: 'sand_div', spawnChance: 0.4, descRu: 'Песчаная буря: появляется Див Песка' },
  { weather: 'fog', event: 'fog_assassin', spawnChance: 0.25, descRu: 'Туман: появляется Туманный Убийца' },
  { weather: 'rain', event: 'rain_spirit', spawnChance: 0.2, descRu: 'Дождь: появляется Дух Дождя' },
  { weather: 'clear', event: 'none', spawnChance: 0, descRu: 'Ясно: без триггера' },
  { weather: 'cloudy', event: 'none', spawnChance: 0, descRu: 'Облачно: без триггера' },
  { weather: 'snow', event: 'none', spawnChance: 0, descRu: 'Снег: без триггера' },
  { weather: 'wind', event: 'none', spawnChance: 0, descRu: 'Ветер: без триггера' },
];

export function triggerForWeather(weather: string): WeatherTrigger {
  return WEATHER_TRIGGERS.find(t => t.weather === weather) ?? WEATHER_TRIGGERS[0];
}

export function spawnChanceForWeather(weather: string): number {
  return triggerForWeather(weather).spawnChance;
}

export function weatherTriggerList(): WeatherTrigger[] {
  return WEATHER_TRIGGERS;
}

export function hasTrigger(weather: string): boolean {
  return triggerForWeather(weather).event !== 'none';
}
