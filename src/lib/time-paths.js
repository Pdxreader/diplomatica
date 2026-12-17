// World clock section (/time/): paths, the places whose time pages are translated, and
// the city pages. Plain data with no build-time imports, so src/i18n/locales.js (which
// also runs in the browser) can use it to decide which /time/ pages have translations.
//
// Every country and territory with a time zone gets an English page at /time/{id}/. Pages in
// the other eight languages exist for the places below (population of 10 million or more,
// plus a few smaller places people often look up), to stay inside Cloudflare Pages' limit
// of 20,000 files per deploy. Add ids here to translate more; never remove one that is live.
export const TIME_HUB = '/time/';
export const UTC_PATH = '/time/utc/';
export const PLANNER_PATH = '/time/meeting-planner/';
export const timePath = (slug) => `/time/${slug}/`;

export const TIME_TRANSLATED = ['afghanistan', 'algeria', 'angola', 'argentina', 'australia', 'austria', 'azerbaijan', 'bangladesh', 'belgium', 'benin', 'bolivia', 'brazil', 'burkina-faso', 'burma', 'burundi', 'cambodia', 'cameroon', 'canada', 'chad', 'chile', 'china', 'colombia', 'costa-rica', 'cote-divoire', 'cuba', 'czechia', 'democratic-republic-of-the-congo', 'denmark', 'dominican-republic', 'ecuador', 'egypt', 'ethiopia', 'finland', 'france', 'germany', 'ghana', 'greece', 'guatemala', 'guinea', 'haiti', 'honduras', 'hong-kong', 'india', 'indonesia', 'iran', 'iraq', 'ireland', 'israel', 'italy', 'japan', 'jordan', 'kazakhstan', 'kenya', 'madagascar', 'malawi', 'malaysia', 'mali', 'mexico', 'morocco', 'mozambique', 'nepal', 'netherlands', 'new-zealand', 'niger', 'nigeria', 'north-korea', 'norway', 'pakistan', 'panama', 'papua-new-guinea', 'peru', 'philippines', 'poland', 'portugal', 'puerto-rico', 'qatar', 'romania', 'russia', 'rwanda', 'saudi-arabia', 'senegal', 'singapore', 'somalia', 'south-africa', 'south-korea', 'south-sudan', 'spain', 'sri-lanka', 'sudan', 'sweden', 'switzerland', 'syria', 'taiwan', 'tajikistan', 'tanzania', 'thailand', 'tunisia', 'turkey', 'uganda', 'ukraine', 'united-arab-emirates', 'united-kingdom', 'united-states', 'uruguay', 'uzbekistan', 'venezuela', 'vietnam', 'yemen', 'zambia', 'zimbabwe'];

// City names in each language: [en, es, zh, ja, ko, ar, fr, pt, de].
const LANGS = ['en', 'es', 'zh', 'ja', 'ko', 'ar', 'fr', 'pt', 'de'];
const names = (row) => Object.fromEntries(LANGS.map((l, i) => [l, row[i] ?? row[0]]));

// Big cities in countries with more than one time zone get a page of their own, since
// the country page can only lead with the capital's time. Slugs never change.
export const TIME_CITIES = [
  ['new-york', 'America/New_York', 'united-states', ['New York', 'Nueva York', '纽约', 'ニューヨーク', '뉴욕', 'نيويورك', 'New York', 'Nova York', 'New York']],
  ['chicago', 'America/Chicago', 'united-states', ['Chicago', 'Chicago', '芝加哥', 'シカゴ', '시카고', 'شيكاغو']],
  ['denver', 'America/Denver', 'united-states', ['Denver', 'Denver', '丹佛', 'デンバー', '덴버', 'دنفر']],
  ['phoenix', 'America/Phoenix', 'united-states', ['Phoenix', 'Phoenix', '菲尼克斯', 'フェニックス', '피닉스', 'فينيكس']],
  ['los-angeles', 'America/Los_Angeles', 'united-states', ['Los Angeles', 'Los Ángeles', '洛杉矶', 'ロサンゼルス', '로스앤젤레스', 'لوس أنجلوس']],
  ['anchorage', 'America/Anchorage', 'united-states', ['Anchorage', 'Anchorage', '安克雷奇', 'アンカレッジ', '앵커리지', 'أنكوريج']],
  ['honolulu', 'Pacific/Honolulu', 'united-states', ['Honolulu', 'Honolulu', '檀香山', 'ホノルル', '호놀룰루', 'هونولولو']],
  ['toronto', 'America/Toronto', 'canada', ['Toronto', 'Toronto', '多伦多', 'トロント', '토론토', 'تورونتو']],
  ['vancouver', 'America/Vancouver', 'canada', ['Vancouver', 'Vancouver', '温哥华', 'バンクーバー', '밴쿠버', 'فانكوفر']],
  ['halifax', 'America/Halifax', 'canada', ['Halifax', 'Halifax', '哈利法克斯', 'ハリファックス', '핼리팩스', 'هاليفاكس']],
  ['sydney', 'Australia/Sydney', 'australia', ['Sydney', 'Sídney', '悉尼', 'シドニー', '시드니', 'سيدني']],
  ['melbourne', 'Australia/Melbourne', 'australia', ['Melbourne', 'Melbourne', '墨尔本', 'メルボルン', '멜버른', 'ملبورن']],
  ['brisbane', 'Australia/Brisbane', 'australia', ['Brisbane', 'Brisbane', '布里斯班', 'ブリスベン', '브리즈번', 'بريزبان']],
  ['adelaide', 'Australia/Adelaide', 'australia', ['Adelaide', 'Adelaida', '阿德莱德', 'アデレード', '애들레이드', 'أديلايد', 'Adélaïde', 'Adelaide', 'Adelaide']],
  ['perth', 'Australia/Perth', 'australia', ['Perth', 'Perth', '珀斯', 'パース', '퍼스', 'بيرث']],
  ['manaus', 'America/Manaus', 'brazil', ['Manaus', 'Manaos', '马瑙斯', 'マナウス', '마나우스', 'ماناوس']],
  ['cancun', 'America/Cancun', 'mexico', ['Cancún', 'Cancún', '坎昆', 'カンクン', '칸쿤', 'كانكون']],
  ['tijuana', 'America/Tijuana', 'mexico', ['Tijuana', 'Tijuana', '蒂华纳', 'ティフアナ', '티후아나', 'تيخوانا']],
  ['yekaterinburg', 'Asia/Yekaterinburg', 'russia', ['Yekaterinburg', 'Ekaterimburgo', '叶卡捷琳堡', 'エカテリンブルク', '예카테린부르크', 'يكاترينبورغ', 'Iekaterinbourg', 'Ecaterimburgo', 'Jekaterinburg']],
  ['novosibirsk', 'Asia/Novosibirsk', 'russia', ['Novosibirsk', 'Novosibirsk', '新西伯利亚', 'ノヴォシビルスク', '노보시비르스크', 'نوفوسيبيرسك', 'Novossibirsk', 'Novosibirsk', 'Nowosibirsk']],
  ['vladivostok', 'Asia/Vladivostok', 'russia', ['Vladivostok', 'Vladivostok', '符拉迪沃斯托克', 'ウラジオストク', '블라디보스토크', 'فلاديفوستوك', 'Vladivostok', 'Vladivostok', 'Wladiwostok']],
  ['bali', 'Asia/Makassar', 'indonesia', ['Bali', 'Bali', '巴厘岛', 'バリ島', '발리', 'بالي']],
].map(([slug, zone, country, row]) => ({ slug, zone, country, names: names(row) }));

// Well-known cities in one-zone countries that are not the capital. They share the
// country's page (named in its title and answers) rather than getting a page of their own.
export const ALSO_CITIES = {
  'united-arab-emirates': ['Dubai', 'Dubái', '迪拜', 'ドバイ', '두바이', 'دبي', 'Dubaï', 'Dubai', 'Dubai'],
  turkey: ['Istanbul', 'Estambul', '伊斯坦布尔', 'イスタンブール', '이스탄불', 'إسطنبول', 'Istanbul', 'Istambul', 'Istanbul'],
  india: ['Mumbai', 'Bombay', '孟买', 'ムンバイ', '뭄바이', 'مومباي', 'Bombay', 'Mumbai', 'Mumbai'],
  china: ['Shanghai', 'Shanghái', '上海', '上海', '상하이', 'شانغهاي', 'Shanghai', 'Xangai', 'Shanghai'],
  nigeria: ['Lagos', 'Lagos', '拉各斯', 'ラゴス', '라고스', 'لاغوس'],
  pakistan: ['Karachi', 'Karachi', '卡拉奇', 'カラチ', '카라치', 'كراتشي'],
  'south-africa': ['Johannesburg', 'Johannesburgo', '约翰内斯堡', 'ヨハネスブルグ', '요하네스버그', 'جوهانسبرغ', 'Johannesburg', 'Joanesburgo', 'Johannesburg'],
  switzerland: ['Zurich', 'Zúrich', '苏黎世', 'チューリッヒ', '취리히', 'زيورخ', 'Zurich', 'Zurique', 'Zürich'],
  vietnam: ['Ho Chi Minh City', 'Ciudad Ho Chi Minh', '胡志明市', 'ホーチミン市', '호찌민시', 'مدينة هو تشي منه', 'Hô Chi Minh-Ville', 'Cidade de Ho Chi Minh', 'Ho-Chi-Minh-Stadt'],
  morocco: ['Casablanca', 'Casablanca', '卡萨布兰卡', 'カサブランカ', '카사블랑카', 'الدار البيضاء'],
  brazil: ['São Paulo', 'São Paulo', '圣保罗', 'サンパウロ', '상파울루', 'ساو باولو'],
};
export const alsoCity = (id, lang) => (ALSO_CITIES[id] ? names(ALSO_CITIES[id])[lang] : null);

const TRANSLATED_SET = new Set([...TIME_TRANSLATED, ...TIME_CITIES.map((c) => c.slug)]);
// Whether /time/{slug}/ has versions in the other eight languages.
export const timeTranslated = (slug) => TRANSLATED_SET.has(slug);
// Path patterns for src/i18n/locales.js.
export const TIME_TRANSLATED_RE = new RegExp(`^/time/(?:(?:utc|meeting-planner|${[...TRANSLATED_SET].join('|')})/)?$`);
