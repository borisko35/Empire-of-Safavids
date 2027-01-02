// ============================================================
// Биомы и влияние среды — Empire of Safavids
// ============================================================
// Биом меняет видимость, скорость движения, расход выносливости,
// шанс засады, плотность NPC и урожайность ресурсов.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер применяет эффекты, клиент рисует подсказки.

export type Biome =
  | 'city'
  | 'forest'
  | 'desert'
  | 'mountain'
  | 'swamp'
  | 'steppe'
  | 'river'
  | 'ruins';

export interface BiomeEffects {
  /** Биом */
  biome: Biome;
  /** Множитель видимости (меньше = хуже видно) */
  visibilityMultiplier: number;
  /** Множитель скорости движения */
  movementSpeedMultiplier: number;
  /** Множитель расхода выносливости */
  staminaDrainMultiplier: number;
  /** Базовый шанс засады (0-1) */
  ambushChance: number;
  /** Плотность NPC (относительно города = 1) */
  npcDensity: number;
  /** Множитель урожайности ресурсов */
  resourceYieldMultiplier: number;
  /** Описание для UI */
  descriptionRu: string;
}

export const BIOME_EFFECTS: Readonly<Record<Biome, BiomeEffects>> = {
  city: {
    biome: 'city',
    visibilityMultiplier: 1.0,
    movementSpeedMultiplier: 1.0,
    staminaDrainMultiplier: 1.0,
    ambushChance: 0.02,
    npcDensity: 1.0,
    resourceYieldMultiplier: 0.5,
    descriptionRu: 'Город: хорошая видимость, много NPC',
  },
  forest: {
    biome: 'forest',
    visibilityMultiplier: 0.7,
    movementSpeedMultiplier: 0.85,
    staminaDrainMultiplier: 1.1,
    ambushChance: 0.12,
    npcDensity: 0.4,
    resourceYieldMultiplier: 1.3,
    descriptionRu: 'Лес: плохая видимость, засады',
  },
  desert: {
    biome: 'desert',
    visibilityMultiplier: 1.1,
    movementSpeedMultiplier: 0.9,
    staminaDrainMultiplier: 1.4,
    ambushChance: 0.06,
    npcDensity: 0.2,
    resourceYieldMultiplier: 0.8,
    descriptionRu: 'Пустыня: жара, мало воды',
  },
  mountain: {
    biome: 'mountain',
    visibilityMultiplier: 1.2,
    movementSpeedMultiplier: 0.75,
    staminaDrainMultiplier: 1.3,
    ambushChance: 0.08,
    npcDensity: 0.3,
    resourceYieldMultiplier: 1.1,
    descriptionRu: 'Горы: трудный путь, хороший обзор',
  },
  swamp: {
    biome: 'swamp',
    visibilityMultiplier: 0.5,
    movementSpeedMultiplier: 0.6,
    staminaDrainMultiplier: 1.5,
    ambushChance: 0.15,
    npcDensity: 0.15,
    resourceYieldMultiplier: 0.9,
    descriptionRu: 'Болото: очень плохая видимость, медленно',
  },
  steppe: {
    biome: 'steppe',
    visibilityMultiplier: 1.05,
    movementSpeedMultiplier: 1.05,
    staminaDrainMultiplier: 1.0,
    ambushChance: 0.05,
    npcDensity: 0.5,
    resourceYieldMultiplier: 1.0,
    descriptionRu: 'Степь: открытая местность',
  },
  river: {
    biome: 'river',
    visibilityMultiplier: 0.9,
    movementSpeedMultiplier: 0.8,
    staminaDrainMultiplier: 1.2,
    ambushChance: 0.07,
    npcDensity: 0.6,
    resourceYieldMultiplier: 1.2,
    descriptionRu: 'Река: вода замедляет движение',
  },
  ruins: {
    biome: 'ruins',
    visibilityMultiplier: 0.6,
    movementSpeedMultiplier: 0.9,
    staminaDrainMultiplier: 1.1,
    ambushChance: 0.18,
    npcDensity: 0.1,
    resourceYieldMultiplier: 1.4,
    descriptionRu: 'Руины: опасно, но богато',
  },
};

export function biomeEffects(biome: Biome): BiomeEffects {
  return BIOME_EFFECTS[biome];
}

export function biomeVisibility(biome: Biome): number {
  return BIOME_EFFECTS[biome].visibilityMultiplier;
}

export function biomeMovementSpeed(biome: Biome): number {
  return BIOME_EFFECTS[biome].movementSpeedMultiplier;
}

export function biomeStaminaDrain(biome: Biome): number {
  return BIOME_EFFECTS[biome].staminaDrainMultiplier;
}

export function biomeAmbushChance(biome: Biome): number {
  return BIOME_EFFECTS[biome].ambushChance;
}

export function biomeNpcDensity(biome: Biome): number {
  return BIOME_EFFECTS[biome].npcDensity;
}

export function biomeResourceYield(biome: Biome): number {
  return BIOME_EFFECTS[biome].resourceYieldMultiplier;
}

export function biomeList(): Biome[] {
  return Object.keys(BIOME_EFFECTS) as Biome[];
}

export function isDangerousBiome(biome: Biome): boolean {
  return BIOME_EFFECTS[biome].ambushChance >= 0.12;
}
