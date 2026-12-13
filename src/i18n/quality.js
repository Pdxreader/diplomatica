// Data-quality and trust strings in every language: homepage links to how the data is
// made, the naming note on country pages for disputed or differently named places,
// labels for values carried over from the CIA World Factbook's final edition, and the
// mixed-year notice and same-year filter on rankings. Each language has the same keys
// as `en` (tests/quality.test.mjs checks). Translations were written with AI assistance
// and have not been reviewed by native speakers. Pages named "(English)" have no
// translated version yet, so their links point to the English page.

const en = {
  en: '',
  trustH: 'How the data is made',
  trustMethod: 'Methodology',
  trustFresh: 'Data freshness',
  trustData: 'Downloads and API',
  trustSources: 'Sources and licenses',
  trustNames: 'Names and disputed places',
  trustAlt: 'CIA World Factbook alternatives',
  nameNote: (href) => `This name and listing follow the final edition of the CIA World Factbook. Listing a place, and the name used for it, is not a position on its status or borders. <a href="${href}">How we name places</a>.`,
  legacyLabel: 'CIA Factbook, final edition',
  legacyNote: (n, href) => `${n} ${n === 1 ? 'value on this page comes' : 'values on this page come'} from the final edition of the CIA World Factbook, published before the CIA stopped it in February 2026. Most are estimates for 2023 to 2025 and will not be updated. When a newer official figure is published, it replaces the Factbook value here. <a href="${href}">How we choose which value to show</a>.`,
  mixedYears: (years, lo, hi, top, nTop, total) => `These figures describe ${years} different years, from ${lo} to ${hi}, and come from each country's own latest source. ${nTop} of ${total} countries have ${top} figures.`,
  sameYear: (y) => `Show only countries with ${y} figures`,
  sameYearOn: (n, y) => `Showing ${n} countries with ${y} figures, ranked among themselves.`,
};

const es = {
  en: ' (en inglés)',
  trustH: 'Cómo se elaboran los datos',
  trustMethod: 'Metodología',
  trustFresh: 'Actualidad de los datos',
  trustData: 'Descargas y API',
  trustSources: 'Fuentes y licencias',
  trustNames: 'Nombres y territorios en disputa',
  trustAlt: 'Alternativas al World Factbook de la CIA',
  nameNote: (href) => `Este nombre y esta entrada siguen la edición final del World Factbook de la CIA. Incluir un lugar, y el nombre que se le da, no es una postura sobre su estatus ni sus fronteras. <a href="${href}" hreflang="en">Cómo nombramos los lugares</a> (en inglés).`,
  legacyLabel: 'CIA Factbook, edición final',
  legacyNote: (n, href) => `${n === 1 ? 'Un valor de esta página procede' : `${n} valores de esta página proceden`} de la edición final del World Factbook de la CIA, publicada antes de que la CIA lo cerrara en febrero de 2026. La mayoría son estimaciones de 2023 a 2025 y no se actualizarán. Cuando se publica una cifra oficial más reciente, sustituye aquí al valor del Factbook. <a href="${href}" hreflang="en">Cómo elegimos qué valor mostrar</a> (en inglés).`,
  mixedYears: (years, lo, hi, top, nTop, total) => `Estas cifras corresponden a ${years} años distintos, de ${lo} a ${hi}, y proceden de la fuente más reciente de cada país. ${nTop} de ${total} países tienen cifras de ${top}.`,
  sameYear: (y) => `Mostrar solo los países con cifras de ${y}`,
  sameYearOn: (n, y) => `Se muestran ${n} países con cifras de ${y}, clasificados entre sí.`,
};

const zh = {
  en: '（英文）',
  trustH: '数据如何制作',
  trustMethod: '方法说明',
  trustFresh: '数据更新情况',
  trustData: '下载与 API',
  trustSources: '来源与许可',
  trustNames: '名称与争议地区',
  trustAlt: 'CIA《世界概况》的替代资源',
  nameNote: (href) => `此名称和条目沿用 CIA《世界概况》最终版。收录某地及其所用名称，并不代表对其地位或边界的立场。<a href="${href}" hreflang="en">我们如何命名地方</a>（英文）。`,
  legacyLabel: 'CIA《世界概况》最终版',
  legacyNote: (n, href) => `本页有 ${n} 个数值来自 CIA《世界概况》最终版，该版发布于 CIA 于 2026 年 2 月停刊之前。其中大多是 2023 至 2025 年的估计值，今后不会更新。一旦有更新的官方数字发布，就会在此取代《世界概况》的数值。<a href="${href}" hreflang="en">我们如何选择显示哪个数值</a>（英文）。`,
  mixedYears: (years, lo, hi, top, nTop, total) => `这些数字涉及 ${years} 个不同年份（${lo} 至 ${hi} 年），分别来自各国最新的来源。${total} 个国家中有 ${nTop} 个是 ${top} 年的数字。`,
  sameYear: (y) => `只显示有 ${y} 年数字的国家`,
  sameYearOn: (n, y) => `正在显示 ${n} 个有 ${y} 年数字的国家，并在它们之间排名。`,
};

const ja = {
  en: '（英語）',
  trustH: 'データのつくり方',
  trustMethod: '方法論',
  trustFresh: 'データの鮮度',
  trustData: 'ダウンロードと API',
  trustSources: '出典とライセンス',
  trustNames: '名称と係争地',
  trustAlt: 'CIA ワールド・ファクトブックの代わり',
  nameNote: (href) => `この名称と掲載は CIA ワールド・ファクトブック最終版に従っています。ある場所を掲載すること、またその名称は、地位や境界についての立場を示すものではありません。<a href="${href}" hreflang="en">場所の名称の決め方</a>（英語）。`,
  legacyLabel: 'CIA ファクトブック最終版',
  legacyNote: (n, href) => `このページの ${n} 件の値は、CIA が 2026 年 2 月に終了する前に公開した CIA ワールド・ファクトブック最終版によるものです。多くは 2023〜2025 年の推計で、今後更新されません。より新しい公式の数字が公表されると、ここでファクトブックの値に代わって表示されます。<a href="${href}" hreflang="en">表示する値の選び方</a>（英語）。`,
  mixedYears: (years, lo, hi, top, nTop, total) => `これらの数字は ${lo} 年から ${hi} 年までの ${years} つの異なる年のもので、各国の最新の出典によります。${total} か国のうち ${nTop} か国が ${top} 年の数字です。`,
  sameYear: (y) => `${y} 年の数字がある国だけを表示`,
  sameYearOn: (n, y) => `${y} 年の数字がある ${n} か国を表示し、その中で順位を付けています。`,
};

const ko = {
  en: ' (영어)',
  trustH: '데이터를 만드는 방법',
  trustMethod: '방법론',
  trustFresh: '데이터 최신성',
  trustData: '다운로드와 API',
  trustSources: '출처와 라이선스',
  trustNames: '지명과 분쟁 지역',
  trustAlt: 'CIA 월드 팩트북 대안',
  nameNote: (href) => `이 이름과 항목은 CIA 월드 팩트북 최종판을 따릅니다. 어떤 곳을 싣는 것과 그곳에 쓰는 이름은 지위나 국경에 대한 입장이 아닙니다. <a href="${href}" hreflang="en">지명을 정하는 방법</a> (영어).`,
  legacyLabel: 'CIA 팩트북 최종판',
  legacyNote: (n, href) => `이 페이지의 값 ${n}개는 CIA가 2026년 2월 발간을 중단하기 전에 낸 CIA 월드 팩트북 최종판에서 왔습니다. 대부분 2023~2025년 추정치이며 앞으로 갱신되지 않습니다. 더 새로운 공식 수치가 발표되면 여기서 팩트북의 값을 대신합니다. <a href="${href}" hreflang="en">어떤 값을 보여 줄지 정하는 방법</a> (영어).`,
  mixedYears: (years, lo, hi, top, nTop, total) => `이 수치들은 ${lo}년부터 ${hi}년까지 서로 다른 ${years}개 연도의 것으로, 각 나라의 최신 출처에서 왔습니다. ${total}개 나라 중 ${nTop}개 나라가 ${top}년 수치입니다.`,
  sameYear: (y) => `${y}년 수치가 있는 나라만 보기`,
  sameYearOn: (n, y) => `${y}년 수치가 있는 ${n}개 나라를 보여 주며, 그 안에서 순위를 매겼습니다.`,
};

const ar = {
  en: ' (بالإنجليزية)',
  trustH: 'كيف تُعدّ البيانات',
  trustMethod: 'المنهجية',
  trustFresh: 'حداثة البيانات',
  trustData: 'التنزيلات والواجهة البرمجية',
  trustSources: 'المصادر والتراخيص',
  trustNames: 'الأسماء والأماكن المتنازع عليها',
  trustAlt: 'بدائل كتاب حقائق العالم الصادر عن CIA',
  nameNote: (href) => `يتبع هذا الاسم وهذا الإدراج الطبعة الأخيرة من كتاب حقائق العالم الصادر عن وكالة المخابرات المركزية الأمريكية (CIA). إدراج مكان ما والاسم المستخدم له ليسا موقفًا من وضعه أو حدوده. <a href="${href}" hreflang="en">كيف نسمّي الأماكن</a> (بالإنجليزية).`,
  legacyLabel: 'كتاب حقائق CIA، الطبعة الأخيرة',
  legacyNote: (n, href) => `عدد القيم في هذه الصفحة المأخوذة من الطبعة الأخيرة لكتاب حقائق العالم الصادر عن CIA: ${n}. صدرت هذه الطبعة قبل أن توقف الوكالة الكتاب في فبراير 2026. معظم هذه القيم تقديرات للفترة من 2023 إلى 2025 ولن تُحدَّث. وحين يُنشر رقم رسمي أحدث، يحل هنا محل قيمة كتاب الحقائق. <a href="${href}" hreflang="en">كيف نختار القيمة المعروضة</a> (بالإنجليزية).`,
  mixedYears: (years, lo, hi, top, nTop, total) => `تصف هذه الأرقام ${years} سنوات مختلفة، من ${lo} إلى ${hi}، وتأتي من أحدث مصدر لكل بلد. لدى ${nTop} من أصل ${total} بلدًا أرقام لعام ${top}.`,
  sameYear: (y) => `عرض البلدان التي لديها أرقام لعام ${y} فقط`,
  sameYearOn: (n, y) => `يُعرض ${n} بلدًا لديها أرقام لعام ${y}، مرتبة فيما بينها.`,
};

const fr = {
  en: ' (en anglais)',
  trustH: 'Comment les données sont faites',
  trustMethod: 'Méthodologie',
  trustFresh: 'Fraîcheur des données',
  trustData: 'Téléchargements et API',
  trustSources: 'Sources et licences',
  trustNames: 'Noms et territoires contestés',
  trustAlt: 'Alternatives au World Factbook de la CIA',
  nameNote: (href) => `Ce nom et cette fiche suivent l’édition finale du World Factbook de la CIA. Inclure un lieu, et le nom qui lui est donné, ne constitue pas une prise de position sur son statut ou ses frontières. <a href="${href}" hreflang="en">Comment nous nommons les lieux</a> (en anglais).`,
  legacyLabel: 'CIA Factbook, édition finale',
  legacyNote: (n, href) => `${n === 1 ? 'Une valeur de cette page provient' : `${n} valeurs de cette page proviennent`} de l’édition finale du World Factbook de la CIA, publiée avant que la CIA ne l’arrête en février 2026. La plupart sont des estimations pour 2023 à 2025 et ne seront pas mises à jour. Quand un chiffre officiel plus récent est publié, il remplace ici la valeur du Factbook. <a href="${href}" hreflang="en">Comment nous choisissons la valeur affichée</a> (en anglais).`,
  mixedYears: (years, lo, hi, top, nTop, total) => `Ces chiffres portent sur ${years} années différentes, de ${lo} à ${hi}, et viennent de la source la plus récente de chaque pays. ${nTop} pays sur ${total} ont des chiffres de ${top}.`,
  sameYear: (y) => `N’afficher que les pays avec des chiffres de ${y}`,
  sameYearOn: (n, y) => `${n} pays avec des chiffres de ${y}, classés entre eux.`,
};

const pt = {
  en: ' (em inglês)',
  trustH: 'Como os dados são feitos',
  trustMethod: 'Metodologia',
  trustFresh: 'Atualidade dos dados',
  trustData: 'Downloads e API',
  trustSources: 'Fontes e licenças',
  trustNames: 'Nomes e territórios disputados',
  trustAlt: 'Alternativas ao World Factbook da CIA',
  nameNote: (href) => `Este nome e esta entrada seguem a edição final do World Factbook da CIA. Incluir um lugar, e o nome usado para ele, não é uma posição sobre seu status ou suas fronteiras. <a href="${href}" hreflang="en">Como nomeamos os lugares</a> (em inglês).`,
  legacyLabel: 'CIA Factbook, edição final',
  legacyNote: (n, href) => `${n === 1 ? 'Um valor desta página vem' : `${n} valores desta página vêm`} da edição final do World Factbook da CIA, publicada antes de a CIA encerrá-lo em fevereiro de 2026. A maioria são estimativas de 2023 a 2025 e não serão atualizadas. Quando um número oficial mais recente é publicado, ele substitui aqui o valor do Factbook. <a href="${href}" hreflang="en">Como escolhemos qual valor mostrar</a> (em inglês).`,
  mixedYears: (years, lo, hi, top, nTop, total) => `Estes números se referem a ${years} anos diferentes, de ${lo} a ${hi}, e vêm da fonte mais recente de cada país. ${nTop} de ${total} países têm números de ${top}.`,
  sameYear: (y) => `Mostrar só os países com números de ${y}`,
  sameYearOn: (n, y) => `Mostrando ${n} países com números de ${y}, classificados entre si.`,
};

const de = {
  en: ' (auf Englisch)',
  trustH: 'Wie die Daten entstehen',
  trustMethod: 'Methodik',
  trustFresh: 'Aktualität der Daten',
  trustData: 'Downloads und API',
  trustSources: 'Quellen und Lizenzen',
  trustNames: 'Namen und umstrittene Gebiete',
  trustAlt: 'Alternativen zum CIA World Factbook',
  nameNote: (href) => `Dieser Name und dieser Eintrag folgen der letzten Ausgabe des CIA World Factbook. Die Aufnahme eines Ortes und der für ihn verwendete Name sind keine Stellungnahme zu seinem Status oder seinen Grenzen. <a href="${href}" hreflang="en">Wie wir Orte benennen</a> (auf Englisch).`,
  legacyLabel: 'CIA Factbook, letzte Ausgabe',
  legacyNote: (n, href) => `${n === 1 ? 'Ein Wert auf dieser Seite stammt' : `${n} Werte auf dieser Seite stammen`} aus der letzten Ausgabe des CIA World Factbook, die erschien, bevor die CIA es im Februar 2026 einstellte. Die meisten sind Schätzungen für 2023 bis 2025 und werden nicht mehr aktualisiert. Sobald eine neuere amtliche Zahl erscheint, ersetzt sie hier den Factbook-Wert. <a href="${href}" hreflang="en">Wie wir den angezeigten Wert auswählen</a> (auf Englisch).`,
  mixedYears: (years, lo, hi, top, nTop, total) => `Diese Zahlen beschreiben ${years} verschiedene Jahre, von ${lo} bis ${hi}, und stammen jeweils aus der neuesten Quelle des Landes. ${nTop} von ${total} Ländern haben Zahlen für ${top}.`,
  sameYear: (y) => `Nur Länder mit Zahlen für ${y} zeigen`,
  sameYearOn: (n, y) => `${n} Länder mit Zahlen für ${y}, untereinander gereiht.`,
};

export const QUALITY = { en, es, zh, ja, ko, ar, fr, pt, de };
export const qualityStrings = (lang) => QUALITY[lang] ?? en;

// Places whose name or status is disputed or differs between sources. Their country
// pages carry the naming note, and the methodology page explains each one.
export const NAMED_PLACES = new Set(['taiwan', 'kosovo', 'burma', 'west-bank', 'gaza-strip', 'western-sahara', 'paracel-islands', 'spratly-islands']);
export const hasNameNote = (e) => e.kind === 'disputed' || NAMED_PLACES.has(e.id);

// Mixed-year summary for a ranking: how many distinct years its rows describe, the
// range, and the most common year (the latest one on a tie). null when all rows share one year.
export function yearMix(rows) {
  const ys = rows.map((r) => String(r.obs?.period ?? '').match(/^\d{4}/)?.[0]).filter(Boolean);
  const count = new Map();
  for (const y of ys) count.set(y, (count.get(y) ?? 0) + 1);
  if (count.size < 2) return null;
  const sorted = [...count.keys()].sort();
  const [top, nTop] = [...count.entries()].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0];
  return { years: count.size, lo: sorted[0], hi: sorted.at(-1), top, nTop, total: rows.length };
}
export const yearOf = (obs) => String(obs?.period ?? '').match(/^\d{4}/)?.[0] ?? '';
