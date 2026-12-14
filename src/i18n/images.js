// Alt text, captions and credits for the maps drawn on guide pages (src/lib/page-images.js):
// one map per continent on Countries by Continent, and the capital cities map.
// Continent names come from the guide strings (guideStrings(lang).continents.names).
const en = {
  continentAlt: (name, n) => `World map with the ${n} countries of ${name} highlighted in dark green and its territories in light green.`,
  continentCaption: (name) => `Countries of ${name}`,
  capitalsAlt: (n) => `World map with the capital cities of ${n} countries marked as red dots.`,
  capitalsCaption: 'Capital cities of the world',
  credit: 'Map: Diplomatica, CC BY 4.0, drawn from Natural Earth (public domain).',
  capitalsCredit: 'Capitals and coordinates: CIA World Factbook final edition (public domain). Map: Diplomatica, CC BY 4.0, drawn from Natural Earth (public domain).',
  open: 'Open the full-size map',
};
const es = {
  continentAlt: (name, n) => `Mapa del mundo con los ${n} países de ${name} resaltados en verde oscuro y sus territorios en verde claro.`,
  continentCaption: (name) => `Países de ${name}`,
  capitalsAlt: (n) => `Mapa del mundo con las capitales de ${n} países marcadas con puntos rojos.`,
  capitalsCaption: 'Capitales del mundo',
  credit: 'Mapa: Diplomatica, CC BY 4.0, a partir de Natural Earth (dominio público).',
  capitalsCredit: 'Capitales y coordenadas: CIA World Factbook, edición final (dominio público). Mapa: Diplomatica, CC BY 4.0, a partir de Natural Earth (dominio público).',
  open: 'Abrir el mapa a tamaño completo',
};
const zh = {
  continentAlt: (name, n) => `世界地图，以深绿色标出${name}的${n}个国家，以浅绿色标出其属地。`,
  continentCaption: (name) => `${name}的国家`,
  capitalsAlt: (n) => `世界地图，用红点标出${n}个国家的首都。`,
  capitalsCaption: '世界各国首都',
  credit: '地图：Diplomatica，CC BY 4.0，根据Natural Earth（公有领域）绘制。',
  capitalsCredit: '首都及坐标：CIA《世界概况》最终版（公有领域）。地图：Diplomatica，CC BY 4.0，根据Natural Earth（公有领域）绘制。',
  open: '查看大图',
};
const ja = {
  continentAlt: (name, n) => `世界地図。${name}の${n}か国を濃い緑、属領を薄い緑で示しています。`,
  continentCaption: (name) => `${name}の国々`,
  capitalsAlt: (n) => `世界地図。${n}か国の首都を赤い点で示しています。`,
  capitalsCaption: '世界の首都',
  credit: '地図：Diplomatica、CC BY 4.0、Natural Earth（パブリックドメイン）から作成。',
  capitalsCredit: '首都と座標：CIAワールド・ファクトブック最終版（パブリックドメイン）。地図：Diplomatica、CC BY 4.0、Natural Earth（パブリックドメイン）から作成。',
  open: '地図を拡大して開く',
};
const ko = {
  continentAlt: (name, n) => `세계 지도. ${name}의 국가 ${n}곳은 진한 녹색, 속령은 연한 녹색으로 표시했습니다.`,
  continentCaption: (name) => `${name}의 국가`,
  capitalsAlt: (n) => `세계 지도. ${n}개국의 수도를 빨간 점으로 표시했습니다.`,
  capitalsCaption: '세계의 수도',
  credit: '지도: Diplomatica, CC BY 4.0, Natural Earth(퍼블릭 도메인) 자료로 작성.',
  capitalsCredit: '수도와 좌표: CIA 월드 팩트북 최종판(퍼블릭 도메인). 지도: Diplomatica, CC BY 4.0, Natural Earth(퍼블릭 도메인) 자료로 작성.',
  open: '지도 크게 보기',
};
const ar = {
  continentAlt: (name, n) => `خريطة العالم تُبرز دول ${name} (${n}) باللون الأخضر الداكن وأقاليمها بالأخضر الفاتح.`,
  continentCaption: (name) => `دول ${name}`,
  capitalsAlt: (n) => `خريطة العالم تُظهر عواصم ${n} دولة بنقاط حمراء.`,
  capitalsCaption: 'عواصم العالم',
  credit: 'الخريطة: Diplomatica، بترخيص CC BY 4.0، من بيانات Natural Earth (ملكية عامة).',
  capitalsCredit: 'العواصم والإحداثيات: كتاب حقائق العالم لوكالة المخابرات المركزية، الطبعة الأخيرة (ملكية عامة). الخريطة: Diplomatica، بترخيص CC BY 4.0، من بيانات Natural Earth (ملكية عامة).',
  open: 'فتح الخريطة بالحجم الكامل',
};
const fr = {
  continentAlt: (name, n) => `Carte du monde où les ${n} pays d’${name} sont en vert foncé et ses territoires en vert clair.`,
  continentCaption: (name) => `Pays d’${name}`,
  capitalsAlt: (n) => `Carte du monde avec les capitales de ${n} pays marquées par des points rouges.`,
  capitalsCaption: 'Capitales du monde',
  credit: 'Carte : Diplomatica, CC BY 4.0, d’après Natural Earth (domaine public).',
  capitalsCredit: 'Capitales et coordonnées : CIA World Factbook, dernière édition (domaine public). Carte : Diplomatica, CC BY 4.0, d’après Natural Earth (domaine public).',
  open: 'Ouvrir la carte en grand',
};
const pt = {
  continentAlt: (name, n) => `Mapa-múndi com os ${n} países de ${name} em verde-escuro e os seus territórios em verde-claro.`,
  continentCaption: (name) => `Países de ${name}`,
  capitalsAlt: (n) => `Mapa-múndi com as capitais de ${n} países marcadas com pontos vermelhos.`,
  capitalsCaption: 'Capitais do mundo',
  credit: 'Mapa: Diplomatica, CC BY 4.0, a partir de Natural Earth (domínio público).',
  capitalsCredit: 'Capitais e coordenadas: CIA World Factbook, edição final (domínio público). Mapa: Diplomatica, CC BY 4.0, a partir de Natural Earth (domínio público).',
  open: 'Abrir o mapa em tamanho real',
};
const de = {
  continentAlt: (name, n) => `Weltkarte, auf der die ${n} Länder von ${name} dunkelgrün und die Gebiete hellgrün hervorgehoben sind.`,
  continentCaption: (name) => `Länder in ${name}`,
  capitalsAlt: (n) => `Weltkarte mit den Hauptstädten von ${n} Ländern als rote Punkte.`,
  capitalsCaption: 'Hauptstädte der Welt',
  credit: 'Karte: Diplomatica, CC BY 4.0, nach Natural Earth (gemeinfrei).',
  capitalsCredit: 'Hauptstädte und Koordinaten: CIA World Factbook, letzte Ausgabe (gemeinfrei). Karte: Diplomatica, CC BY 4.0, nach Natural Earth (gemeinfrei).',
  open: 'Karte in voller Größe öffnen',
};

const ALL = { en, es, zh, ja, ko, ar, fr, pt, de };
export const imageStrings = (lang) => ALL[lang] ?? en;
export const imageLangs = () => Object.keys(ALL);
