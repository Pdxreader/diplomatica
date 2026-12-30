// "Since 1990" on country comparison pages (src/lib/pair-trends.js), in every language.
// Country names arrive without articles, so sentences put them after a colon or in
// brackets. Translations were written with AI assistance and have not been reviewed by
// native speakers. Returns the shape Analysis.astro and analysisMarkdown() expect.
import { analysisText, formatFact } from './analysis.js';
import { pairTrends, trendChart, trendData } from '../lib/pair-trends.js';
import { getLicenses, nameIn } from '../lib/data.js';
import { localeOf } from './locales.js';
import { placeName } from './names.js';
import { num, period } from './format.js';

const TEXT = {
  en: {
    h: (A, B, y) => `${A[0].toUpperCase()}${A.slice(1)} and ${B} since ${y}`,
    cross: (M, y0, from, year, to) => `${M}: the higher figure changed places. It was ${from} in ${y0}, and has been ${to} every year since ${year}.`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M}: the gap has ${wider ? 'widened' : 'narrowed'}. The higher figure (${X}) was ${r0} times the other in ${y0} and ${r1} times in ${y1}.`,
    years: (M, wider, X, y0, d0, y1, d1) => `${M}: the gap has ${wider ? 'widened' : 'narrowed'}, from ${d0} years in ${y0} to ${d1} years in ${y1}. The higher figure is ${X}.`,
    change: (M, y0, y1, A, a, B, b) => `${M}, change from ${y0} to ${y1}: ${A} ${a}, ${B} ${b}.`,
    note: 'GDP per person is adjusted for prices (purchasing power parity) and for inflation, in 2021 international dollars. Carbon dioxide is in tonnes a year and leaves out land use. Past years are revised as countries update their statistics.',
  },
  es: {
    h: (A, B, y) => `${A} ${/^h?i(?!e)/i.test(B) ? 'e' : 'y'} ${B} desde ${y}`,
    cross: (M, y0, from, year, to) => `${M}: la cifra más alta cambió de país. En ${y0} era la de ${from}; todos los años desde ${year} es la de ${to}.`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M}: la diferencia se ha ${wider ? 'ampliado' : 'reducido'}. La cifra más alta (${X}) era ${r0} veces la otra en ${y0} y ${r1} veces en ${y1}.`,
    years: (M, wider, X, y0, d0, y1, d1) => `${M}: la diferencia se ha ${wider ? 'ampliado' : 'reducido'}, de ${d0} años en ${y0} a ${d1} años en ${y1}. La cifra más alta es la de ${X}.`,
    change: (M, y0, y1, A, a, B, b) => `${M}, variación de ${y0} a ${y1}: ${A} ${a}, ${B} ${b}.`,
    note: 'El PIB por persona está ajustado por precios (paridad de poder adquisitivo) y por inflación, en dólares internacionales de 2021. El dióxido de carbono se mide en toneladas al año y no incluye el uso de la tierra. Los años pasados se revisan cuando los países actualizan sus estadísticas.',
  },
  zh: {
    h: (A, B, y) => `${y}年以来的${A}与${B}`,
    cross: (M, y0, from, year, to) => `${M}：较高的一方发生了变化。${y0}年是${from}，自${year}年起每年都是${to}。`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M}：差距${wider ? '扩大' : '缩小'}了。较高的一方（${X}）在${y0}年是另一方的${r0}倍，${y1}年是${r1}倍。`,
    years: (M, wider, X, y0, d0, y1, d1) => `${M}：差距${wider ? '扩大' : '缩小'}了，从${y0}年的${d0}岁变为${y1}年的${d1}岁。较高的一方是${X}。`,
    change: (M, y0, y1, A, a, B, b) => `${M}，${y0}年至${y1}年的变化：${A} ${a}，${B} ${b}。`,
    note: '人均GDP已按价格（购买力平价）和通货膨胀调整，单位为2021年国际元。二氧化碳以每年吨数计，不含土地利用。各国更新统计数据时，往年数字会被修订。',
  },
  ja: {
    h: (A, B, y) => `${y}年以降の${A}と${B}`,
    cross: (M, y0, from, year, to) => `${M}：高い方が入れ替わりました。${y0}年は${from}、${year}年以降は毎年${to}です。`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M}：差は${wider ? '広がりました' : '縮まりました'}。高い方（${X}）の値は、${y0}年にはもう一方の${r0}倍、${y1}年には${r1}倍でした。`,
    years: (M, wider, X, y0, d0, y1, d1) => `${M}：差は${y0}年の${d0}年から${y1}年の${d1}年へと${wider ? '広がりました' : '縮まりました'}。高い方は${X}です。`,
    change: (M, y0, y1, A, a, B, b) => `${M}の${y0}年から${y1}年までの変化：${A} ${a}、${B} ${b}。`,
    note: '1人当たりGDPは、物価の差（購買力平価）とインフレを調整した2021年国際ドルで示しています。二酸化炭素は年間のトン数で、土地利用による分は含みません。過去の数値は、各国が統計を更新すると改定されます。',
  },
  ko: {
    h: (A, B, y) => `${y}년 이후의 변화: ${A}, ${B}`,
    cross: (M, y0, from, year, to) => `${M}: 더 높은 쪽이 바뀌었습니다. ${y0}년: ${from}. ${year}년 이후 매년: ${to}.`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M}: 격차가 ${wider ? '커졌습니다' : '줄었습니다'}. 더 높은 쪽(${X})의 수치는 ${y0}년에 다른 쪽의 ${r0}배, ${y1}년에 ${r1}배였습니다.`,
    years: (M, wider, X, y0, d0, y1, d1) => `${M}: 격차가 ${y0}년 ${d0}년에서 ${y1}년 ${d1}년으로 ${wider ? '커졌습니다' : '줄었습니다'}. 더 높은 쪽: ${X}.`,
    change: (M, y0, y1, A, a, B, b) => `${M}, ${y0}년부터 ${y1}년까지의 변화: ${A} ${a}, ${B} ${b}.`,
    note: '1인당 GDP는 물가 차이(구매력 평가)와 인플레이션을 조정한 2021년 국제 달러 기준입니다. 이산화탄소는 연간 톤 단위이며 토지 이용은 제외합니다. 각국이 통계를 갱신하면 과거 수치도 수정됩니다.',
  },
  ar: {
    h: (A, B, y) => `${A} و${B} منذ عام ${y}`,
    cross: (M, y0, from, year, to) => `${M}: انتقل الرقم الأعلى من بلد إلى آخر. في عام ${y0}: ${from}. وفي كل عام منذ ${year}: ${to}.`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M}: ${wider ? 'اتسعت' : 'تقلصت'} الفجوة. بلغت نسبة الرقم الأعلى (${X}) إلى الرقم الآخر ${r0} في عام ${y0}، و${r1} في عام ${y1}.`,
    years: (M, wider, X, y0, d0, y1, d1) => `${M}: ${wider ? 'اتسعت' : 'تقلصت'} الفجوة من ${d0} سنة في عام ${y0} إلى ${d1} سنة في عام ${y1}. الرقم الأعلى: ${X}.`,
    change: (M, y0, y1, A, a, B, b) => `${M}، التغير من ${y0} إلى ${y1}: ${A} ${a}، ${B} ${b}.`,
    note: 'الناتج المحلي الإجمالي للفرد معدّل حسب الأسعار (تعادل القوة الشرائية) والتضخم، بالدولار الدولي لعام 2021. ثاني أكسيد الكربون بالأطنان سنويًا ولا يشمل استخدام الأراضي. وتُراجَع أرقام السنوات الماضية عندما تحدّث البلدان إحصاءاتها.',
  },
  fr: {
    h: (A, B, y) => `${A} et ${B} depuis ${y}`,
    cross: (M, y0, from, year, to) => `${M} : le chiffre le plus élevé a changé de pays (${from} en ${y0}, ${to} chaque année depuis ${year}).`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M} : l’écart s’est ${wider ? 'creusé' : 'réduit'}. Le chiffre le plus élevé (${X}) valait ${r0} fois l’autre en ${y0} et ${r1} fois en ${y1}.`,
    years: (M, wider, X, y0, d0, y1, d1, n0, n1) => `${M} : l’écart s’est ${wider ? 'creusé' : 'réduit'}, de ${d0} an${n0 >= 2 ? 's' : ''} en ${y0} à ${d1} an${n1 >= 2 ? 's' : ''} en ${y1}. Chiffre le plus élevé : ${X}.`,
    change: (M, y0, y1, A, a, B, b) => `${M}, évolution de ${y0} à ${y1} : ${A} ${a}, ${B} ${b}.`,
    note: 'Le PIB par habitant est corrigé des prix (parité de pouvoir d’achat) et de l’inflation, en dollars internationaux de 2021. Le dioxyde de carbone est en tonnes par an, hors utilisation des terres. Les années passées sont révisées lorsque les pays mettent à jour leurs statistiques.',
  },
  pt: {
    h: (A, B, y) => `${A} e ${B} desde ${y}`,
    cross: (M, y0, from, year, to) => `${M}: o número mais alto mudou de país (${from} em ${y0}, ${to} em todos os anos desde ${year}).`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M}: a diferença ${wider ? 'aumentou' : 'diminuiu'}. O número mais alto (${X}) era ${r0} vezes o outro em ${y0} e ${r1} vezes em ${y1}.`,
    years: (M, wider, X, y0, d0, y1, d1, n0, n1) => `${M}: a diferença ${wider ? 'aumentou' : 'diminuiu'}, de ${d0} ano${n0 >= 2 ? 's' : ''} em ${y0} para ${d1} ano${n1 >= 2 ? 's' : ''} em ${y1}. Número mais alto: ${X}.`,
    change: (M, y0, y1, A, a, B, b) => `${M}, variação de ${y0} a ${y1}: ${A} ${a}, ${B} ${b}.`,
    note: 'O PIB por pessoa está ajustado pelos preços (paridade do poder de compra) e pela inflação, em dólares internacionais de 2021. O dióxido de carbono é medido em toneladas por ano e não inclui o uso da terra. Os anos anteriores são revisados quando os países atualizam suas estatísticas.',
  },
  de: {
    h: (A, B, y) => `${A} und ${B} seit ${y}`,
    cross: (M, y0, from, year, to) => `${M}: Der höhere Wert hat das Land gewechselt (${y0}: ${from}, seit ${year} in jedem Jahr: ${to}).`,
    ratio: (M, wider, X, y0, r0, y1, r1) => `${M}: Der Abstand ist ${wider ? 'größer' : 'kleiner'} geworden. Der höhere Wert (${X}) war ${y0} das ${r0}-Fache des anderen und ${y1} das ${r1}-Fache.`,
    years: (M, wider, X, y0, d0, y1, d1) => `${M}: Der Abstand ist ${wider ? 'größer' : 'kleiner'} geworden, von ${d0} Jahren (${y0}) auf ${d1} Jahre (${y1}). Höherer Wert: ${X}.`,
    change: (M, y0, y1, A, a, B, b) => `${M}, Veränderung von ${y0} bis ${y1}: ${A} ${a}, ${B} ${b}.`,
    note: 'Das BIP pro Kopf ist um Preisunterschiede (Kaufkraftparität) und Inflation bereinigt, in internationalen Dollar von 2021. Kohlendioxid ist in Tonnen pro Jahr angegeben, ohne Landnutzung. Frühere Jahre werden revidiert, wenn Länder ihre Statistiken aktualisieren.',
  },
};
export const trendText = (lang) => TEXT[lang];

const FMT = { g: 'usd', p: 'people', l: 'dec1', f: 'dec', c: 'dec' };
const signed = (lang, n) => new Intl.NumberFormat(localeOf(lang).intl, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(n / 100).replace('-', '−');

export function pairTrendsView(slug, lang = 'en') {
  const t = pairTrends(slug);
  if (!t) return null;
  const T = TEXT[lang], { ui } = analysisText(lang);
  const names = [t.a, t.b].map((e) => (lang === 'en' ? e.name : placeName(e, lang)));
  const inline = [t.a, t.b].map((e) => (lang === 'en' ? nameIn(e) : placeName(e, lang)));
  const who = (k) => inline[k === 'a' ? 0 : 1], one = (n) => num(lang, Number(n.toFixed(1)), 1), M = (s) => ui.metric[s];
  const paragraphs = t.findings.map((f) => (f.kind === 'cross' ? T.cross(M(f.s), f.y0, who(f.from), f.year, who(f.to))
    : f.kind === 'ratio' ? T.ratio(M(f.s), f.wider, who(f.lead), f.y0, one(f.r0), f.y1, one(f.r1))
      : f.kind === 'years' ? T.years(M(f.s), f.wider, who(f.lead), f.y0, one(f.d0), f.y1, one(f.d1), f.d0, f.d1)
        : T.change(M(f.s), f.y0, f.y1, names[0], signed(lang, f.a), names[1], signed(lang, f.b))));
  const c = trendChart(slug), caption = ui.chartCap(M(c.metric), ...names, c.from, c.to);
  return {
    id: 'since-1990', heading: T.h(...inline, t.rows.map((r) => r.y0).sort()[0]), paragraphs, names, also: [], alsoLabel: '',
    chart: { ...c, alt: ui.chartAlt(M(c.metric), ...inline, c.from, c.to), caption, name: caption },
    tableH: ui.tableH,
    rows: t.rows.map((r) => ({ label: M(r.s), years: [r.y0, r.y1], cells: [r.a, r.b].map((v) => [v[0], v.at(-1)].map((n) => formatFact(lang, { n, kind: FMT[r.s] }))) })),
    note: T.note, source: ui.source(period(lang, trendData().retrieved_at)),
    series: [{ license: getLicenses().get('cc-by-4.0'), series: t.series.map((s) => ({ code: s.code, name: s.name, url: `https://data.worldbank.org/indicator/${s.code}` })) }],
  };
}
