// Зразковий контент прототипу. У справжній версії це лежатиме в базі, за входом.

// Вправи, з яких складається комбінація для юніта
const KINDS = {
  sort:   { name: 'що я вже знаю?', en: 'do you know it?', et: 'be honest: how well do you know it?', task: 'Знаю, не впевнений, не знаю' },
  choose: { name: 'значення', en: 'match the meaning', et: 'choose the meaning.', task: 'Обери значення' },
  cards:  { name: 'картки', en: 'say it from memory', et: 'which phrase is it?', task: 'Згадай фразу за поясненням' },
  type:   { name: 'впиши слово', en: 'fill the gap', et: 'type the missing phrase.', task: 'Впиши слово, якого бракує' },
  build:  { name: 'склади речення', en: 'build the sentence', et: 'build the sentence.', task: 'Склади речення' },
  back:   { name: 'зворотний переклад', en: 'back to English', et: 'say it in English.', task: 'Переклади речення й порівняй зі зразком' },
  own:    { name: 'своє речення', en: 'about you', et: 'write a true sentence.', task: 'Напиши своє речення' },
  yg:     { name: 'YouGlish', en: 'hear it in real life', et: 'find real examples on YouGlish.', task: 'Знайди й випиши живі приклади (від B1)' }
};

// Заготовки: [слово, переклад, приклад, переклад прикладу]
const T = (id, title, uk, level, rows) => ({
  id, title, uk, level,
  words: rows.map((r, i) => ({ id: id + '-' + i, en: r[0], uk: r[1], ex: r[2], exu: r[3] }))
});
const TEMPLATES = [
  T('home', 'My home', 'Мій дім', 'A1', [
    ['kitchen', 'кухня', 'We cook in the kitchen.', 'Ми готуємо на кухні.'],
    ['bedroom', 'спальня', 'My bedroom is small.', 'Моя спальня маленька.'],
    ['window', 'вікно', 'The window is open.', 'Вікно відчинене.'],
    ['chair', 'стілець', 'There is a chair near the table.', 'Біля столу є стілець.'],
    ['sofa', 'диван', 'The cat is on the sofa.', 'Кіт на дивані.'],
    ['fridge', 'холодильник', 'The milk is in the fridge.', 'Молоко в холодильнику.'],
    ['bathroom', 'ванна кімната', 'The bathroom is next to my room.', 'Ванна кімната поруч із моєю кімнатою.'],
    ['garden', 'сад', 'They have a big garden.', 'У них великий сад.']
  ]),
  T('food', 'Food I like', 'Їжа, яку я люблю', 'A1', [
    ['breakfast', 'сніданок', 'I have breakfast at eight.', 'Я снідаю о восьмій.'],
    ['bread', 'хліб', 'We need some bread.', 'Нам потрібен хліб.'],
    ['cheese', 'сир', 'She likes cheese.', 'Вона любить сир.'],
    ['egg', 'яйце', 'He eats an egg every day.', 'Він щодня їсть яйце.'],
    ['juice', 'сік', 'Can I have some juice?', 'Можна мені соку?'],
    ['hungry', 'голодний', 'I am very hungry.', 'Я дуже голодний.'],
    ['spoon', 'ложка', 'I need a clean spoon.', 'Мені потрібна чиста ложка.'],
    ['delicious', 'дуже смачний', 'This soup is delicious.', 'Цей суп дуже смачний.']
  ]),
  T('day', 'My day', 'Мій день', 'A1+', [
    ['wake up', 'прокидатися', 'I wake up at seven.', 'Я прокидаюся о сьомій.'],
    ['get dressed', 'одягатися', 'They get dressed quickly.', 'Вони швидко одягаються.'],
    ['usually', 'зазвичай', 'We usually walk to school.', 'Ми зазвичай ходимо до школи пішки.'],
    ['homework', 'домашнє завдання', 'I do my homework after lunch.', 'Я роблю домашнє завдання після обіду.'],
    ['early', 'рано', 'She goes to bed early.', 'Вона рано лягає спати.'],
    ['late', 'запізно, пізно', 'You are late again.', 'Ти знову запізнюєшся.'],
    ['take a shower', 'приймати душ', 'I take a shower in the evening.', 'Я приймаю душ увечері.'],
    ['weekend', 'вихідні', 'What do you do at the weekend?', 'Що ти робиш на вихідних?']
  ])
];
// Англійські пояснення й завдання трьох етапів для зразкового уроку
const DEF = { kitchen: 'the room where you cook', bedroom: 'the room where you sleep', window: 'you open it to get fresh air', sofa: 'a big soft seat for two or three people', fridge: 'it keeps your food cold', bathroom: 'the room where you take a shower', garden: 'a place next to a house with grass and flowers', chair: 'a seat for one person' };
TEMPLATES[0].words.forEach(w => { if (DEF[w.en]) w.def = DEF[w.en]; });
TEMPLATES[0].tasks = [
  { id: 'dm1', st: 1, name: 'де це?', task: 'Обери кімнату', en: 'where are they?', et: 'read and guess the room.', items: [{ id: 'dm1a', q: '“Mm, the soup smells great!”', opts: ['kitchen', 'bedroom', 'garden'], a: 'kitchen' }, { id: 'dm1b', q: '“Shh, she is asleep.”', opts: ['bedroom', 'kitchen', 'bathroom'], a: 'bedroom' }] },
  { id: 'dm2', st: 2, name: 'переклади шматочок', task: 'Впиши англійською', en: 'swap the Ukrainian part', et: 'type the English phrase.', items: [{ id: 'dm2a', q: 'The milk is in the [холодильнику].', a: 'fridge' }, { id: 'dm2b', q: 'We have a small [сад].', a: 'garden|yard' }] },
  { id: 'dm3', st: 3, name: 'розкажи про себе', task: 'Відповідь піде вчительці', en: 'your turn', et: 'answer about your life.', items: [{ id: 'dm3a', q: 'What can you see from your window?', a: 'window' }, { id: 'dm3b', q: 'Describe your kitchen in two sentences.', a: 'kitchen' }] }
];

// Слово дня: [слово, що означає, приклад, коли казати]
// Вимова і просте пояснення до слів дня
const WOD = {
  'no cap': ['/nəʊ kæp/', 'for real; I am not lying'], 'lowkey': ['/ˌləʊˈkiː/', 'kind of secretly; without making it obvious'], 'glow up': ['/ˈɡləʊ ʌp/', 'a big change for the better'], 'slay': ['/sleɪ/', 'to do something really, really well'], 'sus': ['/sʌs/', 'strange, hard to trust'],
  'vibe': ['/vaɪb/', 'the feeling you get from a place or a person'], 'the ick': ['/ði ɪk/', 'a sudden feeling that you do not like someone any more'], 'main character': ['/ˌmeɪn ˈkærəktə/', 'someone who acts like the star of the film'], 'bestie': ['/ˈbesti/', 'your best friend'], 'rizz': ['/rɪz/', 'natural charm; people like you easily'],
  'hangry': ['/ˈhæŋɡri/', 'angry because you are hungry'], 'red flag': ['/ˌred ˈflæɡ/', 'a sign that something is wrong'], 'binge-watch': ['/ˈbɪndʒ wɒtʃ/', 'to watch many episodes one after another'], 'ghost': ['/ɡəʊst/', 'to stop answering someone without any reason'], 'on point': ['/ɒn ˈpɔɪnt/', 'perfect, exactly right'],
  'doomscrolling': ['/ˈduːmskrəʊlɪŋ/', 'reading bad news on your phone again and again'], 'FOMO': ['/ˈfəʊməʊ/', 'the fear of missing something fun'], 'self-care': ['/ˌself ˈkeə/', 'doing nice things for your body and mind']
};
const DAILY = {
  teen: [
    ['no cap', 'без брехні, серйозно', 'That pizza was the best, no cap.', 'Коли хочеш підкреслити, що кажеш правду.'],
    ['lowkey', 'трохи, потайки', 'I lowkey love this song.', 'Коли не хочеш казати щось занадто голосно.'],
    ['glow up', 'класна зміна на краще', 'Your room had a real glow up!', 'Про людину, стиль або навіть кімнату.'],
    ['slay', 'зробити щось на всі сто', 'You slayed that presentation!', 'Комплімент для друзів, не для офіційних листів.'],
    ['sus', 'підозрілий', 'He is too quiet. That is sus.', 'Скорочення від suspicious.'],
    ['vibe', 'атмосфера, настрій', 'This café has such a cozy vibe.', 'Про місце, музику чи людину.'],
    ['the ick', 'раптова відраза', 'Loud chewing gives me the ick.', 'Коли щось різко перестає подобатися.'],
    ['main character', 'головний герой життя', 'New coat, main character energy.', 'Коли почуваєшся, ніби ти в кіно.'],
    ['bestie', 'найкращий друг, подруга', 'Good morning, bestie!', 'Тепле звертання до близьких друзів.'],
    ['rizz', 'вміння зачаровувати', 'He has zero rizz, but he is funny.', 'Від слова charisma.']
  ],
  adult: [
    ['hangry', 'злий, бо голодний', 'Sorry, I am just hangry.', 'Hungry + angry в одному слові.'],
    ['red flag', 'тривожний знак', 'Being rude to waiters is a red flag.', 'Про стосунки, роботу, домовленості.'],
    ['binge-watch', 'дивитися серіал запоєм', 'We binge-watched the whole season.', 'Коли «ще одна серія» триває до ранку.'],
    ['ghost', 'зникнути без пояснень', 'He ghosted me after two dates.', 'Коли людина просто перестає відповідати.'],
    ['on point', 'саме те, бездоганно', 'Your outfit is on point today.', 'Простий комплімент на щодень.'],
    ['vibe', 'атмосфера, настрій', 'This café has such a cozy vibe.', 'Про місце, музику чи людину.'],
    ['doomscrolling', 'гортання поганих новин', 'Stop doomscrolling and go to sleep.', 'Те, що ми робимо о другій ночі.'],
    ['lowkey', 'трохи, потайки', 'I lowkey want to stay home.', 'Коли зізнаєшся в чомусь упівголоса.'],
    ['FOMO', 'страх щось пропустити', 'I went to the party because of FOMO.', 'Fear of missing out.'],
    ['self-care', 'турбота про себе', 'A quiet evening is my self-care.', 'Чай і плед теж рахуються.']
  ]
};

// Гардероб Бобіка. need: скільки сердечок треба назбирати, щоб річ відкрилася (сердечка не витрачаються).
// Порядок речей не міняти й нові додавати в кінець: вибір учня зберігається як номери речей.
const SLOTS = ['hat', 'neck', 'eyes', 'bag', 'extra', 'top'];
const WEAR = {
  hat: [['beanie', 'beanie', 'шапка', 0], ['cream', 'cream beanie', 'кремова шапка', 20], ['cap', 'cap', 'кепка', 0], ['ushanka', 'trapper hat', 'шапка-вушанка', 120], ['beret', 'beret', 'берет', 60],
    ['bucket', 'bucket hat', 'панама', 80], ['cat', 'cat beanie', 'шапка з вушками', 150], ['phones', 'headphones', 'навушники', 100], ['goggles', 'aviator hat', 'льотний шолом', 200], ['party', 'party hat', 'святковий ковпак', 50]],
  neck: [['scarf', 'scarf', 'шарф', 0], ['music', 'headphones', 'навушники на шиї', 90]],
  eyes: [['shades', 'sunglasses', 'сонцезахисні окуляри', 40]],
  bag: [['bag', 'crossbody bag', 'сумка через плече', 0], ['tote', 'tote bag', 'сумка-шопер', 40], ['shoulder', 'shoulder bag', 'сумка на плече', 90]],
  extra: [['rose', 'rose', 'троянда', 30]],
  top: [['hoodie', 'hoodie', 'худі', 70], ['jacket', 'jacket', 'куртка', 140]]
};
const KNIT = ['knit', 'turtleneck', 'гольф', 0]; // вдягнений, коли верх не обрано
const TABS = [['hats', ['hat'], 'hat'], ['tops', ['top'], 'top'], ['accessories', ['neck', 'eyes'], 'specs'], ['bags', ['bag'], 'bag'], ['extras', ['extra'], 'spark']];
// Готові образи: номери речей у порядку SLOTS, 0 означає «без речі»
const SETS = [['winter walk', '1.1.0.2.0.0'], ['off duty', '3.0.1.0.0.2'], ['music day', '0.2.0.0.0.1'], ['party time', '10.0.0.0.1.0'], ['snow day', '4.1.0.0.0.2'], ['artist', '5.0.0.0.1.0'], ['just Bobik', '0.0.0.0.0.0']];
const HEART = 10; // сердечок за правильну відповідь

// Вигадані учні з історією, щоб було що дивитися в кабінеті
function seed() {
  const DAY = 864e5, now = Date.now(), log = [], runs = [];
  const run = (sid, uid, kind, ago, wrong) => {
    const u = TEMPLATES.find(t => t.id === uid), ts = now - ago * DAY - 36e5, id = 'r' + runs.length;
    let ok = 0;
    u.words.forEach((w, i) => {
      const bad = wrong[i];
      if (!bad) ok++;
      log.push({ run: id, sid, uid, kind, wid: w.id, en: w.en, q: kind === 'choose' ? w.en : kind === 'type' ? w.ex.replace(w.en, '____') : kind === 'build' ? w.exu : w.uk,
        ans: bad || (kind === 'choose' ? w.uk : kind === 'build' ? w.ex : w.en), right: kind === 'choose' ? w.uk : kind === 'build' ? w.ex : w.en, ok: !bad, ts: ts + i * 9000 });
    });
    runs.push({ id, sid, uid, kind, ts, ok, total: u.words.length });
  };
  run('marta', 'home', 'cards', 2, { 5: 'ще не знаю' });
  run('marta', 'home', 'choose', 1, { 3: 'диван', 5: 'вікно' });
  run('marta', 'home', 'type', 0, { 1: 'bedrom', 5: 'frige', 6: 'bathrom' });
  run('danylo', 'day', 'choose', 3, { 5: 'рано' });
  run('danylo', 'day', 'build', 3, { 2: 'We walk usually to school.', 4: 'She goes early to bed.', 7: 'What you do at the weekend?' });
  run('sofia', 'food', 'cards', 6, { 7: 'ще не знаю' });
  return {
    v: 1, templates: JSON.parse(JSON.stringify(TEMPLATES)), log, runs,
    students: [
      { id: 'marta', name: 'Марта', group: 'teen', level: 'A1', foku: null, units: ['home'], saved: [],
        ov: { _notes: [{ id: 'nt1', k: 'word', t: 'to put off', x: 'to postpone something\n“Don’t put it off until tomorrow.”', ts: now - DAY }, { id: 'nt2', k: 'grammar', t: 'remember this', x: 'agree with someone\nagree on something', ts: now - DAY }, { id: 'nt3', k: 'said', t: '', x: 'Try “I’m looking forward to it” instead of “I’m waiting for it”.', ts: now - DAY }], home: { w: {}, add: [{ id: 'home-m1', en: 'cozy', uk: 'затишний', ex: 'My room is cozy.', exu: 'Моя кімната затишна.' }], kinds: null } } },
      { id: 'danylo', name: 'Данило', group: 'teen', level: 'A1+', foku: '3.0.0.1.0.1', units: ['day'], saved: [], ov: {} },
      { id: 'sofia', name: 'Софія', group: 'adult', level: 'A1', foku: '0.1.0.0.0.0', units: ['food'], saved: [], ov: {} }
    ],
    subs: [
      { id: 's1', sid: 'marta', uid: 'home', word: 'sofa', text: 'My dog sleep on the sofa.', ts: now - 35e5, status: 'new', note: '' },
      { id: 's2', sid: 'danylo', uid: 'day', word: 'early', text: 'I wake up early on Monday.', ts: now - 3 * DAY, status: 'ok', note: 'Супер, все правильно!' }
    ]
  };
}
