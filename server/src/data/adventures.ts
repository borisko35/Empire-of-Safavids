// ============================================================
// Кинематографические приключения — Empire of Safavids (§420)
// ============================================================
// Короткие сюжетные сцены, которые игрок запускает сам из панели задач.
// В отличие от сюжетных кат-сцен, они не привязаны к квесту: это отдельные
// истории о мире Сефевидов. За первое прохождение даётся награда.
export type AdventureBackdrop =
  | 'throne_room'
  | 'tabriz_gate'
  | 'caravan_road'
  | 'silk_road_fort'
  | 'caucasus_pass'
  | 'desert_dunes'
  | 'gulf_harbor';

export interface AdventureLine {
  speaker: string;
  speakerName: string;
  speakerNameRu: string;
  speakerNameAz: string;
  text: string;
  textRu: string;
  textAz: string;
  delay?: number;
}

export interface AdventureDef {
  id: string;
  title: string;
  titleRu: string;
  titleAz: string;
  desc: string;
  descRu: string;
  descAz: string;
  minLevel: number;
  rewardGold: number;
  rewardExp: number;
  backdrop: AdventureBackdrop;
  lines: AdventureLine[];
}

export const ADVENTURES: readonly AdventureDef[] = [
  {
    id: 'adv_caravan_night',
    title: 'Night at the Caravanserai',
    titleRu: 'Ночь в караван-сарае',
    titleAz: 'Karvansarayda gecə',
    desc: 'A traveler asks for shelter and brings news of a missing caravan.',
    descRu: 'Путник просит ночлега и приносит весть о пропавшем караване.',
    descAz: 'Səyahətçi sığınacaq istəyir və itkin karvanın xəbərini gətirir.',
    minLevel: 1,
    rewardGold: 100,
    rewardExp: 100,
    backdrop: 'caravan_road',
    lines: [
      { speaker: 'narrator', speakerName: 'Рассказчик', speakerNameRu: 'Рассказчик', speakerNameAz: 'Rəvayətçi', text: 'The lanterns of the caravanserai sway in the night wind. A dusty traveler knocks at the gate.', textRu: 'Фонари караван-сарая качаются на ночном ветру. У ворот стучит запылённый путник.', textAz: 'Karvansarayın fənərləri gecə küləyində yellənir. Tozlu səyahətçi darvazanı döyür.' },
      { speaker: 'traveler', speakerName: 'Путник', speakerNameRu: 'Путник', speakerNameAz: 'Səyahətçi', text: 'The caravan from Tabriz never reached the fork. I found only one broken cart and a trail of silk.', textRu: 'Караван из Тебриза так и не дошёл до развилки. Я нашёл лишь сломанную арбу и след шёлка.', textAz: 'Təbrizdən gələn karvan ayrıcaya çatmadı. Mən yalnız sınmış araba və ipək izi tapdım.', delay: 350 },
      { speaker: 'narrator', speakerName: 'Рассказчик', speakerNameRu: 'Рассказчик', speakerNameAz: 'Rəvayətçi', text: 'By morning the guards ride out. The merchant pays you for the warning and asks you to remember his name.', textRu: 'К утру стража выезжает на поиски. Купец платит за предупреждение и просит запомнить его имя.', textAz: 'Səhərə qədər mühafizəçilər yola düşür. Tacir xəbərdarlığa görə sənə ödəyir və adını yadda saxlamağı xahiş edir.', delay: 350 },
      { speaker: 'traveler', speakerName: 'Путник', speakerNameRu: 'Путник', speakerNameAz: 'Səyahətçi', text: 'If the road calls you again, look for the green lantern. I will leave a light for you.', textRu: 'Если дорога снова позовёт тебя, ищи зелёный фонарь. Я оставлю для тебя свет.', textAz: 'Əgər yol səni yenidən çağırsa, yaşıl fənəri axtar. Sənin üçün işıq qoyacağam.', delay: 450 },
    ],
  },
  {
    id: 'adv_silk_secret',
    title: 'The Silk Road Secret',
    titleRu: 'Тайна шёлкового каравана',
    titleAz: 'İpək karvanının sirri',
    desc: 'A sealed letter from the east can change the price of silk in Isfahan.',
    descRu: 'Запечатанное письмо с востока может изменить цену шёлка в Исфахане.',
    descAz: 'Şərqdən gələn möhürlü məktub İsfahanda ipəyin qiymətini dəyişə bilər.',
    minLevel: 8,
    rewardGold: 250,
    rewardExp: 250,
    backdrop: 'silk_road_fort',
    lines: [
      { speaker: 'narrator', speakerName: 'Рассказчик', speakerNameRu: 'Рассказчик', speakerNameAz: 'Rəvayətçi', text: 'At the fortress on the Silk Road, the caravan master hides a sealed letter under his sash.', textRu: 'В крепости на Шёлковом пути караванщик прячет запечатанное письмо под кушаком.', textAz: 'İpək yolundakı qalada karvan başçısı möhürlü məktubu kəmərinin altında gizlədir.' },
      { speaker: 'master', speakerName: 'Караванщик', speakerNameRu: 'Караванщик', speakerNameAz: 'Karvan başçısı', text: 'The eastern merchants want war between the guilds. This letter proves who paid them.', textRu: 'Восточные купцы хотят войны между гильдиями. Это письмо докажет, кто им заплатил.', textAz: 'Şərq tacirləri gildiyalar arasında müharibə istəyirlər. Bu məktub onlara kimin ödədiyini sübut edəcək.', delay: 350 },
      { speaker: 'narrator', speakerName: 'Рассказчик', speakerNameRu: 'Рассказчик', speakerNameAz: 'Rəvayətçi', text: 'You carry the letter through the night. At dawn the Isfahan merchants read it in silence.', textRu: 'Ты несёшь письмо сквозь ночь. На рассвете купцы Исфахана читают его молча.', textAz: 'Sən məktubu gecə boyu daşıyırsan. Səhər açılanda İsfahan tacirləri onu sükutla oxuyurlar.', delay: 350 },
      { speaker: 'master', speakerName: 'Караванщик', speakerNameRu: 'Караванщик', speakerNameAz: 'Karvan başçısı', text: 'The price of silk will hold for another season. The city owes you for that.', textRu: 'Цена шёлка продержится ещё сезон. Город в долгу перед тобой.', textAz: 'İpəyin qiyməti daha bir mövsüm saxlanacaq. Şəhər sənə borcludur.', delay: 400 },
    ],
  },
  {
    id: 'adv_mountain_fort',
    title: 'The Mountain Fortress',
    titleRu: 'Осада горной крепости',
    titleAz: 'Dağ qalasının mühasirəsi',
    desc: 'A small garrison holds the pass against raiders until help arrives.',
    descRu: 'Небольшой гарнизон держит перевал против налётчиков до подхода помощи.',
    descAz: 'Kiçik qarnizon kömək gələnə qədər keçidi basqınçılara qarşı saxlayır.',
    minLevel: 20,
    rewardGold: 500,
    rewardExp: 500,
    backdrop: 'caucasus_pass',
    lines: [
      { speaker: 'narrator', speakerName: 'Рассказчик', speakerNameRu: 'Рассказчик', speakerNameAz: 'Rəvayətçi', text: 'Snow falls on the Caucasus pass. The fortress gate is barred, but the wall is breached in two places.', textRu: 'Снег падает на Кавказский перевал. Ворота крепости заперты, но стена пробита в двух местах.', textAz: 'Qafqaz keçidinə qar yağır. Qalanın darvazası bağlıdır, amma divar iki yerdən deşilib.' },
      { speaker: 'captain', speakerName: 'Капитан стражи', speakerNameRu: 'Капитан стражи', speakerNameAz: 'Mühafizə kapitanı', text: 'We have powder for one volley and water for two days. Hold the breach until the relief column comes.', textRu: 'У нас порох на один залп и вода на два дня. Держи пролом, пока не подойдёт подмога.', textAz: 'Bir yaylım üçün barıtımız, iki gün üçün suyumuz var. Kömək gələnə qədər yarığı saxla.', delay: 350 },
      { speaker: 'narrator', speakerName: 'Рассказчик', speakerNameRu: 'Рассказчик', speakerNameAz: 'Rəvayətçi', text: 'The raiders break on the stones. At noon banners appear on the ridge: the Shah\'s horsemen are coming.', textRu: 'Налётчики разбиваются о камни. В полдень на гребне показываются знамёна: идут шахские всадники.', textAz: 'Basqınçılar daşlarda məhv olurlar. Günortada silsilədə bayraqlar görünür: şahın atlıları gəlir.', delay: 350 },
      { speaker: 'captain', speakerName: 'Капитан стражи', speakerNameRu: 'Капитан стражи', speakerNameAz: 'Mühafizə kapitanı', text: 'The pass is ours. I will write your name in the garrison roll myself.', textRu: 'Перевал наш. Я сам впишу твоё имя в гарнизонный список.', textAz: 'Keçid bizimdir. Adını qarnizon siyahısına özüm yazacağam.', delay: 400 },
    ],
  },
];

export function adventureById(id: string): AdventureDef | null {
  return ADVENTURES.find((a) => a.id === id) ?? null;
}
