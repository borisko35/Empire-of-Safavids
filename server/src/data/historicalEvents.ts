// ============================================================
// Живая история Сефевидов — данные событий (§417)
// ============================================================
// Каждое событие — исторический выбор игрока. Варианты ведут в разные
// ветви: своя фракция, титул, награда и строка исхода. Один выбор на
// событие на персонажа.

export interface HistoricalChoice {
  id: string;
  label: string;
  labelRu: string;
  labelAz: string;
  outcome: string;
  outcomeRu: string;
  outcomeAz: string;
  faction: string;
  /** Прибавка репутации фракции (у соперницы зеркально убавится). */
  rep: number;
  title: string;
  gold?: number;
  exp?: number;
  itemId?: string;
  qty?: number;
  /** Метка альтернативной ветви для летописи. */
  branch: string;
}

export interface HistoricalEventDef {
  id: string;
  order: number;
  minLevel: number;
  title: string;
  titleRu: string;
  titleAz: string;
  desc: string;
  descRu: string;
  descAz: string;
  choices: HistoricalChoice[];
}

export const HISTORICAL_EVENTS: readonly HistoricalEventDef[] = [
  {
    id: 'hist_tabriz_1524',
    order: 1,
    minLevel: 1,
    title: 'The Judgment of Tabriz',
    titleRu: 'Суд над Тебризом',
    titleAz: 'Təbriz məhkəməsi',
    desc: 'A dispute between the Qizilbash and the assassins has reached the Shah. One side must yield.',
    descRu: 'Спор кызылбашей и ассасинов дошёл до Шаха. Одна сторона должна уступить.',
    descAz: 'Qızılbaşlarla assassinlər arasındaki mübahisə Şaha çatdı. Bir tərəf güzəştə getməlidir.',
    choices: [
      {
        id: 'qizilbash_law', branch: 'order_of_the_red_heads',
        label: 'Support the Qizilbash court', labelRu: 'Поддержать суд кызылбашей', labelAz: 'Qızılbaş məhkəməsini dəstəklə',
        outcome: 'The Qizilbash take the dispute into their own hands. The order remembers its friend.',
        outcomeRu: 'Кызылбаши берут спор в свои руки. Орден запоминает друга.',
        outcomeAz: 'Qızılbaşlar mübahisəni öz əllərinə alır. Orden dostunu yadda saxlayır.',
        faction: 'qizilbash', rep: 100, title: 'Судья Тебриза', gold: 250, exp: 150,
      },
      {
        id: 'shadow_pact', branch: 'whispers_in_the_dark',
        label: 'Hear the assassins out', labelRu: 'Выслушать ассасинов', labelAz: 'Assassinləri dinlə',
        outcome: 'The assassins vanish into the dark, leaving a grateful shadow behind.',
        outcomeRu: 'Ассасины уходят в тень, оставляя за собой благодарную тень.',
        outcomeAz: 'Assassinlər qaranlığa çəkilir və arxada minnətdar kölgə qoyur.',
        faction: 'assassins', rep: 100, title: 'Друг Теней', gold: 100, exp: 200,
      },
    ],
  },
  {
    id: 'hist_silk_1525',
    order: 2,
    minLevel: 5,
    title: 'The Silk Caravan',
    titleRu: 'Шёлковый караван',
    titleAz: 'İpək karvanı',
    desc: 'A rich caravan asks for guards, while the merchant guild offers a share for a safe road.',
    descRu: 'Богатый караван просит охрану, а купеческая гильдия предлагает долю за безопасный путь.',
    descAz: 'Varlı bir karvan mühafizə istəyir, tacir gildiyası isə təhlükəsiz yol üçün pay təklif edir.',
    choices: [
      {
        id: 'guard_road', branch: 'silk_road_sword',
        label: 'Guard the caravan yourself', labelRu: 'Самому охранять караван', labelAz: 'Karvanı özün qoru',
        outcome: 'The caravan reaches Isfahan intact. The merchants raise your name in their halls.',
        outcomeRu: 'Караван доходит до Исфахана целым. Купцы славят тебя в своих залах.',
        outcomeAz: 'Karvan İsfahana salamat çatır. Tacirlər öz salonlarında sənin adını ucaldır.',
        faction: 'merchants', rep: 100, title: 'Хранитель Каравана', gold: 300, exp: 100,
      },
      {
        id: 'mystic_blessing', branch: 'blessed_by_the_sufi',
        label: 'Ask the Sufi mystics for a blessing', labelRu: 'Попросить благословения суфиев', labelAz: 'Sufilərin xeyir-duasını istə',
        outcome: 'The mystics bless the road. The caravan arrives late but untouched.',
        outcomeRu: 'Мистики благословляют путь. Караван приходит позже, но целым.',
        outcomeAz: 'Mistiklər yolu xeyir-dua ilə keçirir. Karvan gecikir, amma salamat çatır.',
        faction: 'sufi', rep: 100, title: 'Благословлённый Пути', exp: 250, itemId: 'mat_saffron', qty: 3,
      },
    ],
  },
  {
    id: 'hist_caucasus_1526',
    order: 3,
    minLevel: 15,
    title: 'The Caucasus Campaign',
    titleRu: 'Кавказский поход',
    titleAz: 'Qafqaz yürüşü',
    desc: 'The Shah plans a march north. The generals demand steel; the mystics ask for restraint.',
    descRu: 'Шах готовит поход на север. Военачальники требуют меча, мистики просят сдержанности.',
    descAz: 'Şah şimala yürüş hazırlayır. Sərkərdələr qılınc tələb edir, mistiklər təmkin istəyir.',
    choices: [
      {
        id: 'iron_march', branch: 'northern_steel',
        label: 'March with the Qizilbash', labelRu: 'Идти в поход с кызылбашами', labelAz: 'Qızılbaşlarla yürüşə çıx',
        outcome: 'The red caps march into the mountains. The northern road is yours.',
        outcomeRu: 'Красные шапки уходят в горы. Северная дорога твоя.',
        outcomeAz: 'Qırmızı papaqlar dağlara yollanır. Şimal yolu sənindir.',
        faction: 'qizilbash', rep: 120, title: 'Покоритель Перевала', gold: 400, exp: 300,
      },
      {
        id: 'peace_voice', branch: 'voice_of_peace',
        label: 'Speak for peace at court', labelRu: 'Говорить за мир при дворе', labelAz: 'Sarayda sülhün tərəfində danış',
        outcome: 'The campaign is postponed. The Sufi lodges sing your praise.',
        outcomeRu: 'Поход отложен. Суфийские обители поют тебе хвалу.',
        outcomeAz: 'Yürüş təxirə salınır. Sufi ocaqları səni tərifləyir.',
        faction: 'sufi', rep: 120, title: 'Голос Мира', exp: 450, itemId: 'mat_dragon_scale', qty: 1,
      },
    ],
  },
];

export function historicalEventById(id: string): HistoricalEventDef | null {
  return HISTORICAL_EVENTS.find((e) => e.id === id) ?? null;
}
