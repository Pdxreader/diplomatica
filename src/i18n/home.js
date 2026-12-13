// Home page graphics (world map, numbers row, popular country cards) in every language.
// Each language has the same keys as `en` (tests/home.test.mjs checks). Translations
// were written with AI assistance and have not been reviewed by native speakers.
// Numbers, names and sources arrive already formatted.

const en = {
  mapAria: 'World map: every country shaded by population. Choose a country to open its page.',
  mapCaption: (rankHref) => `Choose any country. Shaded by population (<a href="${rankHref}">ranking</a>). Map: Diplomatica, from Natural Earth (CC BY 4.0).`,
  mapTip: (place, pop, src) => `${place}: ${pop} people (${src})`,
  mapNoData: (place) => place,
  statPlaces: 'countries, territories and oceans',
  statFields: 'kinds of facts',
  statSources: 'source datasets',
  statLangs: 'languages',
  statsAria: 'The Factbook in numbers',
  popularCountries: 'Popular countries',
  people: (n) => `${n} people`,
  photo: 'Photo',
  popNote: (src) => `Population: ${src}.`,
};

const es = {
  mapAria: 'Mapa mundial: cada país sombreado según su población. Elige un país para abrir su página.',
  mapCaption: (rankHref) => `Elige cualquier país. Sombreado según la población (<a href="${rankHref}">clasificación</a>). Mapa: Diplomatica, a partir de Natural Earth (CC BY 4.0).`,
  mapTip: (place, pop, src) => `${place}: ${pop} habitantes (${src})`,
  mapNoData: (place) => place,
  statPlaces: 'países, territorios y océanos',
  statFields: 'tipos de datos',
  statSources: 'conjuntos de datos fuente',
  statLangs: 'idiomas',
  statsAria: 'El Factbook en cifras',
  popularCountries: 'Países populares',
  people: (n) => `${n} habitantes`,
  photo: 'Foto',
  popNote: (src) => `Población: ${src}.`,
};

const zh = {
  mapAria: '世界地图：各国按人口着色。选择一个国家即可打开其页面。',
  mapCaption: (rankHref) => `点击任意国家。按人口着色（<a href="${rankHref}">排名</a>）。地图：Diplomatica，基于 Natural Earth（CC BY 4.0）。`,
  mapTip: (place, pop, src) => `${place}：${pop}人（${src}）`,
  mapNoData: (place) => place,
  statPlaces: '个国家、地区和大洋',
  statFields: '类数据',
  statSources: '个来源数据集',
  statLangs: '种语言',
  statsAria: '数字看百科',
  popularCountries: '热门国家',
  people: (n) => `${n}人`,
  photo: '照片',
  popNote: (src) => `人口：${src}。`,
};

const ja = {
  mapAria: '世界地図：各国を人口で色分け。国を選ぶとそのページが開きます。',
  mapCaption: (rankHref) => `国を選んでください。人口で色分け（<a href="${rankHref}">ランキング</a>）。地図：Diplomatica、Natural Earth をもとに作成（CC BY 4.0）。`,
  mapTip: (place, pop, src) => `${place}：${pop}人（${src}）`,
  mapNoData: (place) => place,
  statPlaces: 'か所の国・地域・海洋',
  statFields: '種類のデータ',
  statSources: 'の出典データセット',
  statLangs: '言語',
  statsAria: '数字で見るファクトブック',
  popularCountries: '人気の国',
  people: (n) => `${n}人`,
  photo: '写真',
  popNote: (src) => `人口：${src}。`,
};

const ko = {
  mapAria: '세계 지도: 각 나라를 인구에 따라 색칠했습니다. 나라를 선택하면 해당 페이지가 열립니다.',
  mapCaption: (rankHref) => `나라를 선택하세요. 인구에 따라 색칠(<a href="${rankHref}">순위</a>). 지도: Diplomatica, Natural Earth 기반(CC BY 4.0).`,
  mapTip: (place, pop, src) => `${place}: ${pop}명 (${src})`,
  mapNoData: (place) => place,
  statPlaces: '개 나라, 영토, 대양',
  statFields: '가지 데이터',
  statSources: '개 출처 데이터셋',
  statLangs: '개 언어',
  statsAria: '숫자로 보는 팩트북',
  popularCountries: '인기 있는 나라',
  people: (n) => `${n}명`,
  photo: '사진',
  popNote: (src) => `인구: ${src}.`,
};

const ar = {
  mapAria: 'خريطة العالم: كل دولة ملوّنة حسب عدد سكانها. اختر دولة لفتح صفحتها.',
  mapCaption: (rankHref) => `اختر أي دولة. التلوين حسب عدد السكان (<a href="${rankHref}">الترتيب</a>). الخريطة: Diplomatica، استنادًا إلى Natural Earth (CC BY 4.0).`,
  mapTip: (place, pop, src) => `${place}: ${pop} نسمة (${src})`,
  mapNoData: (place) => place,
  statPlaces: 'دولة وإقليمًا ومحيطًا',
  statFields: 'نوعًا من البيانات',
  statSources: 'مجموعة بيانات مصدرية',
  statLangs: 'لغات',
  statsAria: 'كتاب الحقائق بالأرقام',
  popularCountries: 'دول شائعة',
  people: (n) => `${n} نسمة`,
  photo: 'صورة',
  popNote: (src) => `السكان: ${src}.`,
};

const fr = {
  mapAria: 'Carte du monde : chaque pays coloré selon sa population. Choisissez un pays pour ouvrir sa page.',
  mapCaption: (rankHref) => `Choisissez un pays. Couleurs selon la population (<a href="${rankHref}">classement</a>). Carte : Diplomatica, d’après Natural Earth (CC BY 4.0).`,
  mapTip: (place, pop, src) => `${place} : ${pop} habitants (${src})`,
  mapNoData: (place) => place,
  statPlaces: 'pays, territoires et océans',
  statFields: 'types de données',
  statSources: 'jeux de données sources',
  statLangs: 'langues',
  statsAria: 'Le Factbook en chiffres',
  popularCountries: 'Pays populaires',
  people: (n) => `${n} habitants`,
  photo: 'Photo',
  popNote: (src) => `Population : ${src}.`,
};

const pt = {
  mapAria: 'Mapa-múndi: cada país colorido segundo a sua população. Escolha um país para abrir a sua página.',
  mapCaption: (rankHref) => `Escolha qualquer país. Cores segundo a população (<a href="${rankHref}">classificação</a>). Mapa: Diplomatica, a partir de Natural Earth (CC BY 4.0).`,
  mapTip: (place, pop, src) => `${place}: ${pop} habitantes (${src})`,
  mapNoData: (place) => place,
  statPlaces: 'países, territórios e oceanos',
  statFields: 'tipos de dados',
  statSources: 'conjuntos de dados de origem',
  statLangs: 'idiomas',
  statsAria: 'O Factbook em números',
  popularCountries: 'Países populares',
  people: (n) => `${n} habitantes`,
  photo: 'Foto',
  popNote: (src) => `População: ${src}.`,
};

const de = {
  mapAria: 'Weltkarte: jedes Land nach Bevölkerung eingefärbt. Wählen Sie ein Land, um seine Seite zu öffnen.',
  mapCaption: (rankHref) => `Wählen Sie ein Land. Eingefärbt nach Bevölkerung (<a href="${rankHref}">Rangliste</a>). Karte: Diplomatica, nach Natural Earth (CC BY 4.0).`,
  mapTip: (place, pop, src) => `${place}: ${pop} Einwohner (${src})`,
  mapNoData: (place) => place,
  statPlaces: 'Länder, Gebiete und Ozeane',
  statFields: 'Arten von Daten',
  statSources: 'Quelldatensätze',
  statLangs: 'Sprachen',
  statsAria: 'Das Factbook in Zahlen',
  popularCountries: 'Beliebte Länder',
  people: (n) => `${n} Einwohner`,
  photo: 'Foto',
  popNote: (src) => `Bevölkerung: ${src}.`,
};

export const HOME = { en, es, zh, ja, ko, ar, fr, pt, de };
export const homeStrings = (lang) => HOME[lang] ?? en;
