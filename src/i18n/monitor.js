// Text for the World Monitor (/world-monitor/ and /{lang}/world-monitor/), its RSS and
// JSON feeds, and the English-only Security Monitor (/security/monitor/). Every language
// has the same keys as `en` (tests/monitor.test.mjs checks). Translations were written
// with AI assistance and have not been reviewed by native speakers.
//
// Functions get already formatted numbers, dates and names. Source names and text values
// (such as a travel advisory's wording) stay in English, as on the rest of the site.
import { getEntity, getField, getSources } from '../lib/data.js';
import { changeValues } from '../lib/changes.js';
import { shortSource, showPeriod } from '../lib/country-page.js';
import { licenseShort } from '../lib/changes.js';
import { eventPath } from '../lib/monitor.js';
import { strings } from './strings/index.js';
import { placeName } from './names.js';
import { leaderLines } from './country.js';
import { num, period as fmtPeriod, value as fmtValue, list as fmtList } from './format.js';

const EN = {
  title: 'World Monitor',
  h1: 'World Monitor',
  crumb: 'Data',
  desc: (x) => `What changed in the world's country data: new leaders, travel advisory changes, new sources and ${x.figures} updated figures since ${x.since}, each with its source.`,
  lede: 'A running log of what changed in Diplomatica\'s country data: new heads of state and government, travel advisories raised or lowered, new sources and each refresh of official figures, newest first. Every entry shows the value before and after, with its period, source and license. This page and its feeds are rebuilt every time the data changes.',
  imageAlt: 'World Monitor: what changed in the world\'s country data, Diplomatica Factbook',
  feedTitle: 'Diplomatica World Monitor',
  feedDesc: 'What changed in the world\'s country data: new leaders, travel advisories, new sources and updated official figures, each with its source, license and period.',
  tiles: { events30: 'entries in the last 30 days', leaders: 'leader changes', advisories: 'travel advisory changes', figures: 'figures updated' },
  followH: 'Follow the World Monitor',
  follow: { rss: 'RSS feed', json: 'JSON Feed', api: 'JSON API' },
  followNote: 'Add the RSS feed to any feed reader to see new entries as they are published.',
  chatH: 'Get updates in Slack, Discord or your own tools',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack:</b> in the channel, send <code>/feed subscribe {rss}</code>. If Slack does not know the command, add Slack\'s <a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">RSS app</a> first.',
    '<b>Discord:</b> Discord has no built-in feed support. Add a feed bot such as <a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a> (free and open source) to your server and give it the RSS address.',
    '<b>Automations:</b> in n8n, Zapier, Make or IFTTT, start with an RSS trigger on the same address to post new entries to a channel, a spreadsheet or an email.',
    '<b>Feed readers:</b> in Feedly, Inoreader, NetNewsWire or any other reader, add the RSS address as a new feed.',
  ],
  quickH: 'Quick answers',
  qa: [
    ['What changed most recently?', (x) => `The latest entry is from ${x.latestDate}: ${x.latestTitle}.`],
    ['Which country leaders changed recently?', (x) => (x.leaderList ? `Changes of head of state or government logged since ${x.since}: ${x.leaders}. The latest: ${x.leaderList}.` : `No change of head of state or government has been logged since ${x.since}.`)],
    ['How can I follow these changes?', (x) => `Use the RSS feed (${x.rss}) or the JSON Feed (${x.json}) in any feed reader. The same entries, with every value's source, license and period, are in the JSON API at ${x.api}.`],
  ],
  latestH: 'Latest entries',
  latestNote: (since) => `Newest first. The log starts on ${since}, when Diplomatica began comparing each data refresh with the values it replaced.`,
  filterLabel: 'Show',
  all: 'All',
  types: { leader: 'Leader change', advisory: 'Travel advisory', sanctions: 'Sanctions', source: 'New source', update: 'Data update' },
  t: {
    leader: (place) => `Leadership change in ${place}`,
    advisoryUp: (src, place, a, b) => `${src} raised its travel advisory for ${place} from level ${a} to ${b}`,
    advisoryDown: (src, place, a, b) => `${src} lowered its travel advisory for ${place} from level ${a} to ${b}`,
    advisoryText: (src, place) => `${src} updated its travel advisory for ${place}`,
    sanctions: (place) => `Sanctions update for ${place}`,
    sourceOne: (name) => `New source: ${name}`,
    sourceMany: (n, names) => `${n} new sources: ${names}`,
    updateOne: (src, label, place) => `${src}: ${label} updated for ${place}`,
    updatePlace: (src, n, place) => `${src}: ${n} figures updated for ${place}`,
    updateMany: (src, n, m) => `${src}: ${n} figures updated in ${m} places`,
  },
  s: {
    leader: (role, name, was) => `${role}: ${name}${was ? ` (before: ${was})` : ''}.`,
    sourceCover: (facts, places) => `${facts} facts on ${places} country pages.`,
    mostUpdated: (list) => `Most updated: ${list}.`,
    fieldCount: (label, n) => `${label} (${n})`,
  },
  th: { place: 'Place', indicator: 'Indicator', before: 'Before', now: 'Now', source: 'Source', license: 'License', coverage: 'On country pages' },
  examples: 'Examples',
  open: 'Details',
  securityNote: 'Changes to sanctions, military and conflict data are listed separately on the <a href="/security/monitor/">Security Monitor</a>.',
  getH: 'Get this data',
  get: [
    '<a href="/world-monitor/feed.xml">RSS feed</a> and <a href="/world-monitor/feed.json">JSON Feed</a>: the latest 50 entries.',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>: every entry with the changes behind it, each with both values, periods, sources and licenses.',
    '<a href="/freshness/">Data freshness and coverage</a>: when each source was last checked and what it covers.',
  ],
  linkText: 'World Monitor',
};

const ES = {
  title: 'Monitor mundial',
  h1: 'Monitor mundial',
  crumb: 'Datos',
  desc: (x) => `Qué cambió en los datos de los países del mundo: nuevos líderes, avisos de viaje, nuevas fuentes y ${x.figures} cifras actualizadas desde el ${x.since}, cada una con su fuente.`,
  lede: 'Un registro continuo de lo que cambió en los datos de países de Diplomatica: nuevos jefes de Estado y de Gobierno, avisos de viaje que suben o bajan, nuevas fuentes y cada actualización de cifras oficiales, de lo más reciente a lo más antiguo. Cada entrada muestra el valor anterior y el nuevo, con su periodo, su fuente y su licencia. Esta página y sus feeds se reconstruyen cada vez que cambian los datos.',
  imageAlt: 'Monitor mundial: qué cambió en los datos de los países, Diplomatica Factbook',
  feedTitle: 'Monitor mundial de Diplomatica',
  feedDesc: 'Qué cambió en los datos de los países del mundo: nuevos líderes, avisos de viaje, nuevas fuentes y cifras oficiales actualizadas, cada una con su fuente, licencia y periodo.',
  tiles: { events30: 'entradas en los últimos 30 días', leaders: 'cambios de líderes', advisories: 'cambios en avisos de viaje', figures: 'cifras actualizadas' },
  followH: 'Seguir el Monitor mundial',
  follow: { rss: 'Feed RSS', json: 'JSON Feed', api: 'API JSON' },
  followNote: 'Añade el feed RSS a cualquier lector de feeds para ver las nuevas entradas en cuanto se publican.',
  chatH: 'Recibir novedades en Slack, Discord o tus herramientas',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack:</b> en el canal, envía <code>/feed subscribe {rss}</code>. Si Slack no reconoce el comando, añade antes la <a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">app RSS de Slack</a> (en inglés).',
    '<b>Discord:</b> Discord no lee feeds por sí solo. Añade a tu servidor un bot de feeds como <a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a> (gratuito y de código abierto) y dale la dirección RSS.',
    '<b>Automatizaciones:</b> en n8n, Zapier, Make o IFTTT, empieza con un disparador RSS con la misma dirección para publicar las nuevas entradas en un canal, una hoja de cálculo o un correo.',
    '<b>Lectores de feeds:</b> en Feedly, Inoreader, NetNewsWire o cualquier otro lector, añade la dirección RSS como un feed nuevo.',
  ],
  quickH: 'Respuestas rápidas',
  qa: [
    ['¿Qué cambió más recientemente?', (x) => `La última entrada es del ${x.latestDate}: ${x.latestTitle}.`],
    ['¿Qué líderes de países cambiaron recientemente?', (x) => (x.leaderList ? `Cambios de jefe de Estado o de Gobierno registrados desde el ${x.since}: ${x.leaders}. El más reciente: ${x.leaderList}.` : `No se ha registrado ningún cambio de jefe de Estado o de Gobierno desde el ${x.since}.`)],
    ['¿Cómo puedo seguir estos cambios?', (x) => `Usa el feed RSS (${x.rss}) o el JSON Feed (${x.json}) en cualquier lector de feeds. Las mismas entradas, con la fuente, la licencia y el periodo de cada valor, están en la API JSON: ${x.api}.`],
  ],
  latestH: 'Últimas entradas',
  latestNote: (since) => `De lo más reciente a lo más antiguo. El registro empieza el ${since}, cuando Diplomatica empezó a comparar cada actualización de datos con los valores que sustituía.`,
  filterLabel: 'Mostrar',
  all: 'Todo',
  types: { leader: 'Cambio de líder', advisory: 'Aviso de viaje', sanctions: 'Sanciones', source: 'Nueva fuente', update: 'Actualización de datos' },
  t: {
    leader: (place) => `Cambio de liderazgo en ${place}`,
    advisoryUp: (src, place, a, b) => `${src} elevó su aviso de viaje para ${place} del nivel ${a} al ${b}`,
    advisoryDown: (src, place, a, b) => `${src} rebajó su aviso de viaje para ${place} del nivel ${a} al ${b}`,
    advisoryText: (src, place) => `${src} actualizó su aviso de viaje para ${place}`,
    sanctions: (place) => `Cambio en las sanciones de ${place}`,
    sourceOne: (name) => `Nueva fuente: ${name}`,
    sourceMany: (n, names) => `${n} fuentes nuevas: ${names}`,
    updateOne: (src, label, place) => `${src}: ${label} actualizado para ${place}`,
    updatePlace: (src, n, place) => `${src}: ${n} cifras actualizadas para ${place}`,
    updateMany: (src, n, m) => `${src}: ${n} cifras actualizadas en ${m} lugares`,
  },
  s: {
    leader: (role, name, was) => `${role}: ${name}${was ? ` (antes: ${was})` : ''}.`,
    sourceCover: (facts, places) => `${facts} datos en ${places} páginas de países.`,
    mostUpdated: (list) => `Lo más actualizado: ${list}.`,
    fieldCount: (label, n) => `${label} (${n})`,
  },
  th: { place: 'Lugar', indicator: 'Indicador', before: 'Antes', now: 'Ahora', source: 'Fuente', license: 'Licencia', coverage: 'En las páginas de países' },
  examples: 'Ejemplos',
  open: 'Detalles',
  securityNote: 'Los cambios en los datos de sanciones, fuerzas armadas y conflictos aparecen por separado en el <a href="/security/monitor/" hreflang="en">Security Monitor</a> (en inglés).',
  getH: 'Obtener estos datos',
  get: [
    '<a href="/es/world-monitor/feed.xml">Feed RSS</a> y <a href="/es/world-monitor/feed.json">JSON Feed</a>: las 50 entradas más recientes.',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>: cada entrada con los cambios que la forman, cada uno con ambos valores, periodos, fuentes y licencias.',
    '<a href="/es/freshness/">Actualidad y cobertura de los datos</a>: cuándo se revisó cada fuente y qué cubre.',
  ],
  linkText: 'Monitor mundial',
};

const ZH = {
  title: '世界动态监测',
  h1: '世界动态监测',
  crumb: '数据',
  desc: (x) => `世界各国数据有哪些变化：新领导人、旅行警告变化、新数据来源，以及自${x.since}以来更新的 ${x.figures} 项数据，每项都注明来源。`,
  lede: '持续记录 Diplomatica 国家数据中的变化：新的国家元首和政府首脑、旅行警告的提高或降低、新的数据来源以及每次官方数据更新，按时间由新到旧排列。每条记录都显示变化前后的数值，以及对应的时期、来源和许可。每当数据变化，本页及其订阅源都会重新生成。',
  imageAlt: '世界动态监测：世界各国数据的变化，Diplomatica Factbook',
  feedTitle: 'Diplomatica 世界动态监测',
  feedDesc: '世界各国数据的变化：新领导人、旅行警告、新数据来源和更新的官方数据，每项都注明来源、许可和时期。',
  tiles: { events30: '过去 30 天的记录', leaders: '领导人变更', advisories: '旅行警告变化', figures: '更新的数据' },
  followH: '订阅世界动态监测',
  follow: { rss: 'RSS 订阅源', json: 'JSON Feed', api: 'JSON API' },
  followNote: '将 RSS 订阅源添加到任意阅读器，即可在新记录发布时看到它们。',
  chatH: '在 Slack、Discord 或你自己的工具中接收更新',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack：</b>在频道中发送 <code>/feed subscribe {rss}</code>。如果 Slack 无法识别该命令，请先添加 Slack 的 <a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">RSS 应用</a>（英文）。',
    '<b>Discord：</b>Discord 本身不支持订阅源。请在服务器中添加 <a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a>（免费开源）等订阅源机器人，并提供 RSS 地址。',
    '<b>自动化：</b>在 n8n、Zapier、Make 或 IFTTT 中，以同一地址的 RSS 触发器开始，把新记录发送到频道、电子表格或电子邮件。',
    '<b>阅读器：</b>在 Feedly、Inoreader、NetNewsWire 或其他阅读器中，把 RSS 地址添加为新的订阅源。',
  ],
  quickH: '快速解答',
  qa: [
    ['最近有什么变化？', (x) => `最新一条记录来自${x.latestDate}：${x.latestTitle}。`],
    ['最近有哪些国家领导人发生变更？', (x) => (x.leaderList ? `自${x.since}以来记录的国家元首或政府首脑变更：${x.leaders} 次。最近一次：${x.leaderList}。` : `自${x.since}以来没有记录到国家元首或政府首脑的变更。`)],
    ['如何关注这些变化？', (x) => `在任意阅读器中使用 RSS 订阅源（${x.rss}）或 JSON Feed（${x.json}）。同样的记录及每个数值的来源、许可和时期，也可在 JSON API 中获取：${x.api}。`],
  ],
  latestH: '最新记录',
  latestNote: (since) => `按时间由新到旧排列。记录始于${since}，从那时起 Diplomatica 开始将每次数据更新与被替换的数值进行比较。`,
  filterLabel: '显示',
  all: '全部',
  types: { leader: '领导人变更', advisory: '旅行警告', sanctions: '制裁', source: '新数据来源', update: '数据更新' },
  t: {
    leader: (place) => `${place}领导层变更`,
    advisoryUp: (src, place, a, b) => `${src}将${place}的旅行警告从 ${a} 级提高到 ${b} 级`,
    advisoryDown: (src, place, a, b) => `${src}将${place}的旅行警告从 ${a} 级降低到 ${b} 级`,
    advisoryText: (src, place) => `${src}更新了${place}的旅行警告`,
    sanctions: (place) => `${place}制裁信息更新`,
    sourceOne: (name) => `新数据来源：${name}`,
    sourceMany: (n, names) => `${n} 个新数据来源：${names}`,
    updateOne: (src, label, place) => `${src}：${place}的${label}已更新`,
    updatePlace: (src, n, place) => `${src}：${place}的 ${n} 项数据已更新`,
    updateMany: (src, n, m) => `${src}：${m} 个地方的 ${n} 项数据已更新`,
  },
  s: {
    leader: (role, name, was) => `${role}：${name}${was ? `（此前：${was}）` : ''}。`,
    sourceCover: (facts, places) => `在 ${places} 个国家页面上提供 ${facts} 项数据。`,
    mostUpdated: (list) => `更新最多：${list}。`,
    fieldCount: (label, n) => `${label}（${n}）`,
  },
  th: { place: '地方', indicator: '指标', before: '之前', now: '现在', source: '来源', license: '许可', coverage: '在国家页面上' },
  examples: '示例',
  open: '详情',
  securityNote: '制裁、军事和冲突数据的变化另列于 <a href="/security/monitor/" hreflang="en">Security Monitor</a>（英文）。',
  getH: '获取这些数据',
  get: [
    '<a href="/zh/world-monitor/feed.xml">RSS 订阅源</a>和 <a href="/zh/world-monitor/feed.json">JSON Feed</a>：最新 50 条记录。',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>：每条记录及其背后的变化，每项变化都包含前后数值、时期、来源和许可。',
    '<a href="/zh/freshness/">数据更新情况与覆盖范围</a>：每个来源的最近检查时间及覆盖内容。',
  ],
  linkText: '世界动态监测',
};

const JA = {
  title: 'ワールドモニター',
  h1: 'ワールドモニター',
  crumb: 'データ',
  desc: (x) => `世界の国別データで何が変わったか。新しい指導者、渡航情報の変更、新しい情報源、${x.since}以降に更新された ${x.figures} 件の数値を、出典とともに掲載します。`,
  lede: 'Diplomatica の国別データで変わったことを記録し続けるログです。新しい国家元首と政府の長、引き上げ・引き下げられた渡航情報、新しい情報源、公式統計の更新を新しい順に並べています。各エントリーには変更前と変更後の値を、期間・出典・ライセンスとともに示します。このページとフィードは、データが変わるたびに作り直されます。',
  imageAlt: 'ワールドモニター：世界の国別データの変化、Diplomatica Factbook',
  feedTitle: 'Diplomatica ワールドモニター',
  feedDesc: '世界の国別データの変化：新しい指導者、渡航情報、新しい情報源、更新された公式統計。それぞれに出典、ライセンス、期間を付けています。',
  tiles: { events30: '過去 30 日間のエントリー', leaders: '指導者の交代', advisories: '渡航情報の変更', figures: '更新された数値' },
  followH: 'ワールドモニターをフォローする',
  follow: { rss: 'RSS フィード', json: 'JSON Feed', api: 'JSON API' },
  followNote: 'RSS フィードをフィードリーダーに追加すると、新しいエントリーが公開され次第表示されます。',
  chatH: 'Slack、Discord、各種ツールで更新を受け取る',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack：</b>チャンネルで <code>/feed subscribe {rss}</code> を送信します。コマンドが認識されない場合は、先に Slack の<a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">RSS アプリ</a>（英語）を追加してください。',
    '<b>Discord：</b>Discord には標準のフィード機能がありません。<a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a>（無料・オープンソース）などのフィードボットをサーバーに追加し、RSS のアドレスを設定します。',
    '<b>自動化：</b>n8n、Zapier、Make、IFTTT で同じアドレスの RSS トリガーを使うと、新しいエントリーをチャンネル、スプレッドシート、メールに送れます。',
    '<b>フィードリーダー：</b>Feedly、Inoreader、NetNewsWire などのリーダーで、RSS のアドレスを新しいフィードとして追加します。',
  ],
  quickH: 'よくある質問',
  qa: [
    ['最近何が変わりましたか？', (x) => `最新のエントリーは${x.latestDate}のものです：${x.latestTitle}。`],
    ['最近交代した国の指導者は？', (x) => (x.leaderList ? `${x.since}以降に記録された国家元首または政府の長の交代：${x.leaders} 件。最新：${x.leaderList}。` : `${x.since}以降、国家元首または政府の長の交代は記録されていません。`)],
    ['これらの変化をフォローするには？', (x) => `フィードリーダーで RSS フィード（${x.rss}）または JSON Feed（${x.json}）を使ってください。同じエントリーは、各値の出典・ライセンス・期間とともに JSON API（${x.api}）でも取得できます。`],
  ],
  latestH: '最新のエントリー',
  latestNote: (since) => `新しい順です。ログは${since}から始まります。この日から Diplomatica は、データ更新のたびに置き換えた値と比較しています。`,
  filterLabel: '表示',
  all: 'すべて',
  types: { leader: '指導者の交代', advisory: '渡航情報', sanctions: '制裁', source: '新しい情報源', update: 'データ更新' },
  t: {
    leader: (place) => `${place}の指導者が交代`,
    advisoryUp: (src, place, a, b) => `${src}が${place}の渡航情報をレベル ${a} から ${b} に引き上げ`,
    advisoryDown: (src, place, a, b) => `${src}が${place}の渡航情報をレベル ${a} から ${b} に引き下げ`,
    advisoryText: (src, place) => `${src}が${place}の渡航情報を更新`,
    sanctions: (place) => `${place}の制裁情報を更新`,
    sourceOne: (name) => `新しい情報源：${name}`,
    sourceMany: (n, names) => `新しい情報源 ${n} 件：${names}`,
    updateOne: (src, label, place) => `${src}：${place}の${label}を更新`,
    updatePlace: (src, n, place) => `${src}：${place}の数値 ${n} 件を更新`,
    updateMany: (src, n, m) => `${src}：${m} か所の数値 ${n} 件を更新`,
  },
  s: {
    leader: (role, name, was) => `${role}：${name}${was ? `（以前：${was}）` : ''}。`,
    sourceCover: (facts, places) => `${places} の国別ページに ${facts} 件のデータ。`,
    mostUpdated: (list) => `更新が多い項目：${list}。`,
    fieldCount: (label, n) => `${label}（${n}）`,
  },
  th: { place: '国・地域', indicator: '指標', before: '変更前', now: '現在', source: '出典', license: 'ライセンス', coverage: '国別ページ' },
  examples: '例',
  open: '詳細',
  securityNote: '制裁、軍事、紛争データの変化は <a href="/security/monitor/" hreflang="en">Security Monitor</a>（英語）に別にまとめています。',
  getH: 'このデータを入手する',
  get: [
    '<a href="/ja/world-monitor/feed.xml">RSS フィード</a>と <a href="/ja/world-monitor/feed.json">JSON Feed</a>：最新 50 件のエントリー。',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>：すべてのエントリーとその元になった変更。各変更に変更前後の値、期間、出典、ライセンスを含みます。',
    '<a href="/ja/freshness/">データの鮮度と対象範囲</a>：各情報源を最後に確認した日と対象範囲。',
  ],
  linkText: 'ワールドモニター',
};

const KO = {
  title: '세계 모니터',
  h1: '세계 모니터',
  crumb: '데이터',
  desc: (x) => `세계 국가 데이터에서 무엇이 바뀌었는지: 새 지도자, 여행 경보 변경, 새 출처, ${x.since} 이후 업데이트된 수치 ${x.figures}개를 출처와 함께 보여줍니다.`,
  lede: 'Diplomatica 국가 데이터에서 바뀐 내용을 계속 기록하는 로그입니다. 새 국가원수와 정부수반, 상향 또는 하향된 여행 경보, 새 출처, 공식 통계의 각 업데이트를 최신순으로 보여줍니다. 각 항목에는 변경 전과 후의 값이 기간, 출처, 라이선스와 함께 표시됩니다. 이 페이지와 피드는 데이터가 바뀔 때마다 다시 만들어집니다.',
  imageAlt: '세계 모니터: 세계 국가 데이터의 변화, Diplomatica Factbook',
  feedTitle: 'Diplomatica 세계 모니터',
  feedDesc: '세계 국가 데이터의 변화: 새 지도자, 여행 경보, 새 출처, 업데이트된 공식 통계. 각각 출처, 라이선스, 기간을 표시합니다.',
  tiles: { events30: '최근 30일 항목', leaders: '지도자 교체', advisories: '여행 경보 변경', figures: '업데이트된 수치' },
  followH: '세계 모니터 구독하기',
  follow: { rss: 'RSS 피드', json: 'JSON Feed', api: 'JSON API' },
  followNote: 'RSS 피드를 피드 리더에 추가하면 새 항목이 게시되는 대로 볼 수 있습니다.',
  chatH: 'Slack, Discord 또는 사용하는 도구에서 업데이트 받기',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack:</b> 채널에서 <code>/feed subscribe {rss}</code> 을(를) 보내세요. Slack이 명령을 인식하지 못하면 먼저 Slack의 <a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">RSS 앱</a>(영어)을 추가하세요.',
    '<b>Discord:</b> Discord에는 기본 피드 기능이 없습니다. <a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a>(무료, 오픈 소스) 같은 피드 봇을 서버에 추가하고 RSS 주소를 입력하세요.',
    '<b>자동화:</b> n8n, Zapier, Make, IFTTT에서 같은 주소의 RSS 트리거로 시작하면 새 항목을 채널, 스프레드시트, 이메일로 보낼 수 있습니다.',
    '<b>피드 리더:</b> Feedly, Inoreader, NetNewsWire 등 어떤 리더에서든 RSS 주소를 새 피드로 추가하세요.',
  ],
  quickH: '빠른 답변',
  qa: [
    ['최근에 무엇이 바뀌었나요?', (x) => `가장 최근 항목은 ${x.latestDate}의 것입니다: ${x.latestTitle}.`],
    ['최근 어느 나라의 지도자가 바뀌었나요?', (x) => (x.leaderList ? `${x.since} 이후 기록된 국가원수 또는 정부수반 교체: ${x.leaders}건. 가장 최근: ${x.leaderList}.` : `${x.since} 이후 기록된 국가원수 또는 정부수반 교체는 없습니다.`)],
    ['이 변화를 어떻게 구독하나요?', (x) => `피드 리더에서 RSS 피드(${x.rss})나 JSON Feed(${x.json})를 사용하세요. 각 값의 출처, 라이선스, 기간이 포함된 같은 항목은 JSON API(${x.api})에서도 받을 수 있습니다.`],
  ],
  latestH: '최신 항목',
  latestNote: (since) => `최신순입니다. 기록은 ${since}에 시작되었으며, 이때부터 Diplomatica는 데이터를 업데이트할 때마다 대체된 값과 비교하고 있습니다.`,
  filterLabel: '보기',
  all: '전체',
  types: { leader: '지도자 교체', advisory: '여행 경보', sanctions: '제재', source: '새 출처', update: '데이터 업데이트' },
  t: {
    leader: (place) => `${place} 지도부 교체`,
    advisoryUp: (src, place, a, b) => `${src}, ${place} 여행 경보를 ${a}단계에서 ${b}단계로 상향`,
    advisoryDown: (src, place, a, b) => `${src}, ${place} 여행 경보를 ${a}단계에서 ${b}단계로 하향`,
    advisoryText: (src, place) => `${src}, ${place} 여행 경보 업데이트`,
    sanctions: (place) => `${place} 제재 정보 업데이트`,
    sourceOne: (name) => `새 출처: ${name}`,
    sourceMany: (n, names) => `새 출처 ${n}개: ${names}`,
    updateOne: (src, label, place) => `${src}: ${place}의 ${label} 업데이트`,
    updatePlace: (src, n, place) => `${src}: ${place}의 수치 ${n}개 업데이트`,
    updateMany: (src, n, m) => `${src}: ${m}곳의 수치 ${n}개 업데이트`,
  },
  s: {
    leader: (role, name, was) => `${role}: ${name}${was ? ` (이전: ${was})` : ''}.`,
    sourceCover: (facts, places) => `국가 페이지 ${places}곳에 데이터 ${facts}개.`,
    mostUpdated: (list) => `가장 많이 업데이트된 항목: ${list}.`,
    fieldCount: (label, n) => `${label} (${n})`,
  },
  th: { place: '국가·지역', indicator: '지표', before: '이전', now: '현재', source: '출처', license: '라이선스', coverage: '국가 페이지' },
  examples: '예시',
  open: '자세히',
  securityNote: '제재, 군사, 분쟁 데이터의 변화는 <a href="/security/monitor/" hreflang="en">Security Monitor</a>(영어)에 따로 정리되어 있습니다.',
  getH: '이 데이터 받기',
  get: [
    '<a href="/ko/world-monitor/feed.xml">RSS 피드</a>와 <a href="/ko/world-monitor/feed.json">JSON Feed</a>: 최신 항목 50개.',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>: 모든 항목과 그 바탕이 된 변경. 각 변경에는 전후 값, 기간, 출처, 라이선스가 들어 있습니다.',
    '<a href="/ko/freshness/">데이터 최신성과 범위</a>: 각 출처를 마지막으로 확인한 날짜와 포함 범위.',
  ],
  linkText: '세계 모니터',
};

const AR = {
  title: 'المرصد العالمي',
  h1: 'المرصد العالمي',
  crumb: 'البيانات',
  desc: (x) => `ما الذي تغيّر في بيانات دول العالم: قادة جدد وتغييرات في تحذيرات السفر ومصادر جديدة و${x.figures} رقمًا محدّثًا منذ ${x.since}، ولكلٍّ مصدره.`,
  lede: 'سجل متواصل لما تغيّر في بيانات الدول على Diplomatica: رؤساء دول وحكومات جدد، وتحذيرات سفر رُفعت أو خُفّضت، ومصادر جديدة، وكل تحديث للأرقام الرسمية، من الأحدث إلى الأقدم. يعرض كل إدخال القيمة قبل التغيير وبعده مع الفترة والمصدر والترخيص. تُعاد بناء هذه الصفحة وخلاصاتها في كل مرة تتغيّر فيها البيانات.',
  imageAlt: 'المرصد العالمي: ما تغيّر في بيانات دول العالم، Diplomatica Factbook',
  feedTitle: 'المرصد العالمي من Diplomatica',
  feedDesc: 'ما تغيّر في بيانات دول العالم: قادة جدد وتحذيرات سفر ومصادر جديدة وأرقام رسمية محدّثة، ولكلٍّ مصدره وترخيصه وفترته.',
  tiles: { events30: 'إدخالات في آخر 30 يومًا', leaders: 'تغييرات القادة', advisories: 'تغييرات تحذيرات السفر', figures: 'أرقام محدّثة' },
  followH: 'تابع المرصد العالمي',
  follow: { rss: 'خلاصة RSS', json: 'JSON Feed', api: 'واجهة JSON' },
  followNote: 'أضف خلاصة RSS إلى أي قارئ خلاصات لترى الإدخالات الجديدة فور نشرها.',
  chatH: 'تلقَّ التحديثات في Slack أو Discord أو أدواتك',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack:</b> في القناة، أرسل <span dir="ltr"><code>/feed subscribe {rss}</code></span>. إذا لم يتعرّف Slack على الأمر، فأضف أولًا <a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">تطبيق RSS في Slack</a> (بالإنجليزية).',
    '<b>Discord:</b> لا يدعم Discord الخلاصات بنفسه. أضف إلى خادمك روبوت خلاصات مثل <a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a> (مجاني ومفتوح المصدر) وأعطه عنوان RSS.',
    '<b>الأتمتة:</b> في n8n أو Zapier أو Make أو IFTTT، ابدأ بمشغّل RSS على العنوان نفسه لنشر الإدخالات الجديدة في قناة أو جدول بيانات أو بريد إلكتروني.',
    '<b>قارئات الخلاصات:</b> في Feedly أو Inoreader أو NetNewsWire أو أي قارئ آخر، أضف عنوان RSS كخلاصة جديدة.',
  ],
  quickH: 'إجابات سريعة',
  qa: [
    ['ما الذي تغيّر مؤخرًا؟', (x) => `أحدث إدخال بتاريخ ${x.latestDate}: ${x.latestTitle}.`],
    ['أي قادة الدول تغيّروا مؤخرًا؟', (x) => (x.leaderList ? `تغييرات رؤساء الدول أو الحكومات المسجّلة منذ ${x.since}: ${x.leaders}. الأحدث: ${x.leaderList}.` : `لم يُسجَّل أي تغيير لرئيس دولة أو حكومة منذ ${x.since}.`)],
    ['كيف أتابع هذه التغييرات؟', (x) => `استخدم خلاصة RSS ‏(${x.rss}) أو JSON Feed ‏(${x.json}) في أي قارئ خلاصات. الإدخالات نفسها، مع مصدر كل قيمة وترخيصها وفترتها، متاحة في واجهة JSON: ${x.api}.`],
  ],
  latestH: 'أحدث الإدخالات',
  latestNote: (since) => `من الأحدث إلى الأقدم. يبدأ السجل في ${since}، حين بدأت Diplomatica مقارنة كل تحديث للبيانات بالقيم التي حلّ محلها.`,
  filterLabel: 'عرض',
  all: 'الكل',
  types: { leader: 'تغيير القيادة', advisory: 'تحذير السفر', sanctions: 'العقوبات', source: 'مصدر جديد', update: 'تحديث البيانات' },
  t: {
    leader: (place) => `تغيير في قيادة ${place}`,
    advisoryUp: (src, place, a, b) => `${src} رفعت تحذير السفر إلى ${place} من المستوى ${a} إلى ${b}`,
    advisoryDown: (src, place, a, b) => `${src} خفّضت تحذير السفر إلى ${place} من المستوى ${a} إلى ${b}`,
    advisoryText: (src, place) => `${src} حدّثت تحذير السفر إلى ${place}`,
    sanctions: (place) => `تحديث العقوبات على ${place}`,
    sourceOne: (name) => `مصدر جديد: ${name}`,
    sourceMany: (n, names) => `مصادر جديدة (${n}): ${names}`,
    updateOne: (src, label, place) => `${src}: تحديث ${label} في ${place}`,
    updatePlace: (src, n, place) => `${src}: تحديث ${n} من الأرقام في ${place}`,
    updateMany: (src, n, m) => `${src}: تحديث ${n} من الأرقام في ${m} من الأماكن`,
  },
  s: {
    leader: (role, name, was) => `${role}: ${name}${was ? ` (قبل ذلك: ${was})` : ''}.`,
    sourceCover: (facts, places) => `${facts} من البيانات في ${places} من صفحات الدول.`,
    mostUpdated: (list) => `الأكثر تحديثًا: ${list}.`,
    fieldCount: (label, n) => `${label} (${n})`,
  },
  th: { place: 'المكان', indicator: 'المؤشر', before: 'قبل', now: 'الآن', source: 'المصدر', license: 'الترخيص', coverage: 'في صفحات الدول' },
  examples: 'أمثلة',
  open: 'التفاصيل',
  securityNote: 'تُدرج تغييرات بيانات العقوبات والشؤون العسكرية والنزاعات بشكل منفصل في <a href="/security/monitor/" hreflang="en">Security Monitor</a> (بالإنجليزية).',
  getH: 'احصل على هذه البيانات',
  get: [
    '<a href="/ar/world-monitor/feed.xml">خلاصة RSS</a> و<a href="/ar/world-monitor/feed.json">JSON Feed</a>: أحدث 50 إدخالًا.',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>: كل إدخال مع التغييرات التي يتكوّن منها، ولكلٍّ منها القيمتان والفترات والمصادر والتراخيص.',
    '<a href="/ar/freshness/">حداثة البيانات وتغطيتها</a>: متى فُحص كل مصدر آخر مرة وما الذي يغطيه.',
  ],
  linkText: 'المرصد العالمي',
};

const FR = {
  title: 'Moniteur mondial',
  h1: 'Moniteur mondial',
  crumb: 'Données',
  desc: (x) => `Ce qui a changé dans les données des pays du monde : nouveaux dirigeants, conseils aux voyageurs, nouvelles sources et ${x.figures} chiffres mis à jour depuis le ${x.since}, chacun avec sa source.`,
  lede: 'Un journal continu de ce qui a changé dans les données pays de Diplomatica : nouveaux chefs d\'État et de gouvernement, conseils aux voyageurs relevés ou abaissés, nouvelles sources et chaque mise à jour des chiffres officiels, du plus récent au plus ancien. Chaque entrée montre la valeur avant et après, avec sa période, sa source et sa licence. Cette page et ses flux sont reconstruits chaque fois que les données changent.',
  imageAlt: 'Moniteur mondial : ce qui a changé dans les données des pays, Diplomatica Factbook',
  feedTitle: 'Moniteur mondial Diplomatica',
  feedDesc: 'Ce qui a changé dans les données des pays du monde : nouveaux dirigeants, conseils aux voyageurs, nouvelles sources et chiffres officiels mis à jour, avec leur source, leur licence et leur période.',
  tiles: { events30: 'entrées ces 30 derniers jours', leaders: 'changements de dirigeants', advisories: 'changements de conseils aux voyageurs', figures: 'chiffres mis à jour' },
  followH: 'Suivre le Moniteur mondial',
  follow: { rss: 'Flux RSS', json: 'JSON Feed', api: 'API JSON' },
  followNote: 'Ajoutez le flux RSS à n\'importe quel lecteur de flux pour voir les nouvelles entrées dès leur publication.',
  chatH: 'Recevoir les nouveautés dans Slack, Discord ou vos outils',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack :</b> dans le canal, envoyez <code>/feed subscribe {rss}</code>. Si Slack ne reconnaît pas la commande, ajoutez d’abord l’<a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">app RSS de Slack</a> (en anglais).',
    '<b>Discord :</b> Discord ne lit pas les flux par lui-même. Ajoutez à votre serveur un bot de flux comme <a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a> (gratuit et open source) et donnez-lui l’adresse RSS.',
    '<b>Automatisations :</b> dans n8n, Zapier, Make ou IFTTT, partez d’un déclencheur RSS sur la même adresse pour publier les nouvelles entrées dans un canal, un tableur ou un e-mail.',
    '<b>Lecteurs de flux :</b> dans Feedly, Inoreader, NetNewsWire ou tout autre lecteur, ajoutez l’adresse RSS comme nouveau flux.',
  ],
  quickH: 'Réponses rapides',
  qa: [
    ['Qu\'est-ce qui a changé récemment ?', (x) => `La dernière entrée date du ${x.latestDate} : ${x.latestTitle}.`],
    ['Quels dirigeants ont changé récemment ?', (x) => (x.leaderList ? `Changements de chef d'État ou de gouvernement enregistrés depuis le ${x.since} : ${x.leaders}. Le plus récent : ${x.leaderList}.` : `Aucun changement de chef d'État ou de gouvernement n'a été enregistré depuis le ${x.since}.`)],
    ['Comment suivre ces changements ?', (x) => `Utilisez le flux RSS (${x.rss}) ou le JSON Feed (${x.json}) dans n'importe quel lecteur de flux. Les mêmes entrées, avec la source, la licence et la période de chaque valeur, sont dans l'API JSON : ${x.api}.`],
  ],
  latestH: 'Dernières entrées',
  latestNote: (since) => `Du plus récent au plus ancien. Le journal commence le ${since}, date à laquelle Diplomatica a commencé à comparer chaque mise à jour des données avec les valeurs qu'elle remplaçait.`,
  filterLabel: 'Afficher',
  all: 'Tout',
  types: { leader: 'Changement de dirigeant', advisory: 'Conseils aux voyageurs', sanctions: 'Sanctions', source: 'Nouvelle source', update: 'Mise à jour des données' },
  t: {
    leader: (place) => `Changement de dirigeant : ${place}`,
    advisoryUp: (src, place, a, b) => `${src} relève son niveau d'alerte pour ${place} du niveau ${a} au niveau ${b}`,
    advisoryDown: (src, place, a, b) => `${src} abaisse son niveau d'alerte pour ${place} du niveau ${a} au niveau ${b}`,
    advisoryText: (src, place) => `${src} met à jour ses conseils aux voyageurs pour ${place}`,
    sanctions: (place) => `Sanctions : mise à jour pour ${place}`,
    sourceOne: (name) => `Nouvelle source : ${name}`,
    sourceMany: (n, names) => `${n} nouvelles sources : ${names}`,
    updateOne: (src, label, place) => `${src} : ${label} mis à jour pour ${place}`,
    updatePlace: (src, n, place) => `${src} : ${n} chiffres mis à jour pour ${place}`,
    updateMany: (src, n, m) => `${src} : ${n} chiffres mis à jour dans ${m} pays et territoires`,
  },
  s: {
    leader: (role, name, was) => `${role} : ${name}${was ? ` (auparavant : ${was})` : ''}.`,
    sourceCover: (facts, places) => `${facts} données sur ${places} pages pays.`,
    mostUpdated: (list) => `Les plus mis à jour : ${list}.`,
    fieldCount: (label, n) => `${label} (${n})`,
  },
  th: { place: 'Lieu', indicator: 'Indicateur', before: 'Avant', now: 'Maintenant', source: 'Source', license: 'Licence', coverage: 'Sur les pages pays' },
  examples: 'Exemples',
  open: 'Détails',
  securityNote: 'Les changements des données sur les sanctions, l\'armée et les conflits sont listés à part dans le <a href="/security/monitor/" hreflang="en">Security Monitor</a> (en anglais).',
  getH: 'Obtenir ces données',
  get: [
    '<a href="/fr/world-monitor/feed.xml">Flux RSS</a> et <a href="/fr/world-monitor/feed.json">JSON Feed</a> : les 50 dernières entrées.',
    '<a href="/v1/monitor.json">/v1/monitor.json</a> : chaque entrée avec les changements qui la composent, chacun avec les deux valeurs, les périodes, les sources et les licences.',
    '<a href="/fr/freshness/">Fraîcheur et couverture des données</a> : quand chaque source a été vérifiée et ce qu\'elle couvre.',
  ],
  linkText: 'Moniteur mondial',
};

const PT = {
  title: 'Monitor mundial',
  h1: 'Monitor mundial',
  crumb: 'Dados',
  desc: (x) => `O que mudou nos dados dos países do mundo: novos líderes, alertas de viagem, novas fontes e ${x.figures} números atualizados desde ${x.since}, cada um com sua fonte.`,
  lede: 'Um registro contínuo do que mudou nos dados de países da Diplomatica: novos chefes de Estado e de governo, alertas de viagem elevados ou reduzidos, novas fontes e cada atualização de números oficiais, do mais recente ao mais antigo. Cada entrada mostra o valor antes e depois, com seu período, sua fonte e sua licença. Esta página e seus feeds são refeitos sempre que os dados mudam.',
  imageAlt: 'Monitor mundial: o que mudou nos dados dos países, Diplomatica Factbook',
  feedTitle: 'Monitor mundial da Diplomatica',
  feedDesc: 'O que mudou nos dados dos países do mundo: novos líderes, alertas de viagem, novas fontes e números oficiais atualizados, cada um com fonte, licença e período.',
  tiles: { events30: 'entradas nos últimos 30 dias', leaders: 'trocas de líderes', advisories: 'mudanças em alertas de viagem', figures: 'números atualizados' },
  followH: 'Acompanhe o Monitor mundial',
  follow: { rss: 'Feed RSS', json: 'JSON Feed', api: 'API JSON' },
  followNote: 'Adicione o feed RSS a qualquer leitor de feeds para ver as novas entradas assim que forem publicadas.',
  chatH: 'Receber novidades no Slack, no Discord ou nas suas ferramentas',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack:</b> no canal, envie <code>/feed subscribe {rss}</code>. Se o Slack não reconhecer o comando, adicione antes o <a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">app RSS do Slack</a> (em inglês).',
    '<b>Discord:</b> o Discord não lê feeds sozinho. Adicione ao seu servidor um bot de feeds como o <a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a> (gratuito e de código aberto) e informe o endereço RSS.',
    '<b>Automações:</b> no n8n, Zapier, Make ou IFTTT, comece com um gatilho RSS no mesmo endereço para publicar as novas entradas em um canal, uma planilha ou um e-mail.',
    '<b>Leitores de feeds:</b> no Feedly, Inoreader, NetNewsWire ou qualquer outro leitor, adicione o endereço RSS como um novo feed.',
  ],
  quickH: 'Respostas rápidas',
  qa: [
    ['O que mudou mais recentemente?', (x) => `A entrada mais recente é de ${x.latestDate}: ${x.latestTitle}.`],
    ['Quais líderes de países mudaram recentemente?', (x) => (x.leaderList ? `Trocas de chefe de Estado ou de governo registradas desde ${x.since}: ${x.leaders}. A mais recente: ${x.leaderList}.` : `Nenhuma troca de chefe de Estado ou de governo foi registrada desde ${x.since}.`)],
    ['Como acompanhar essas mudanças?', (x) => `Use o feed RSS (${x.rss}) ou o JSON Feed (${x.json}) em qualquer leitor de feeds. As mesmas entradas, com a fonte, a licença e o período de cada valor, estão na API JSON: ${x.api}.`],
  ],
  latestH: 'Últimas entradas',
  latestNote: (since) => `Da mais recente à mais antiga. O registro começa em ${since}, quando a Diplomatica passou a comparar cada atualização de dados com os valores que ela substituía.`,
  filterLabel: 'Mostrar',
  all: 'Tudo',
  types: { leader: 'Troca de líder', advisory: 'Alerta de viagem', sanctions: 'Sanções', source: 'Nova fonte', update: 'Atualização de dados' },
  t: {
    leader: (place) => `Troca de liderança: ${place}`,
    advisoryUp: (src, place, a, b) => `${src} elevou o alerta de viagem para ${place} do nível ${a} para o ${b}`,
    advisoryDown: (src, place, a, b) => `${src} reduziu o alerta de viagem para ${place} do nível ${a} para o ${b}`,
    advisoryText: (src, place) => `${src} atualizou o alerta de viagem para ${place}`,
    sanctions: (place) => `Sanções: atualização para ${place}`,
    sourceOne: (name) => `Nova fonte: ${name}`,
    sourceMany: (n, names) => `${n} novas fontes: ${names}`,
    updateOne: (src, label, place) => `${src}: ${label} atualizado para ${place}`,
    updatePlace: (src, n, place) => `${src}: ${n} números atualizados para ${place}`,
    updateMany: (src, n, m) => `${src}: ${n} números atualizados em ${m} lugares`,
  },
  s: {
    leader: (role, name, was) => `${role}: ${name}${was ? ` (antes: ${was})` : ''}.`,
    sourceCover: (facts, places) => `${facts} dados em ${places} páginas de países.`,
    mostUpdated: (list) => `Mais atualizados: ${list}.`,
    fieldCount: (label, n) => `${label} (${n})`,
  },
  th: { place: 'Lugar', indicator: 'Indicador', before: 'Antes', now: 'Agora', source: 'Fonte', license: 'Licença', coverage: 'Nas páginas de países' },
  examples: 'Exemplos',
  open: 'Detalhes',
  securityNote: 'As mudanças nos dados de sanções, forças armadas e conflitos são listadas à parte no <a href="/security/monitor/" hreflang="en">Security Monitor</a> (em inglês).',
  getH: 'Obter estes dados',
  get: [
    '<a href="/pt/world-monitor/feed.xml">Feed RSS</a> e <a href="/pt/world-monitor/feed.json">JSON Feed</a>: as 50 entradas mais recentes.',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>: cada entrada com as mudanças que a compõem, cada uma com os dois valores, períodos, fontes e licenças.',
    '<a href="/pt/freshness/">Atualidade e cobertura dos dados</a>: quando cada fonte foi verificada e o que ela cobre.',
  ],
  linkText: 'Monitor mundial',
};

const DE = {
  title: 'Weltmonitor',
  h1: 'Weltmonitor',
  crumb: 'Daten',
  desc: (x) => `Was sich in den Länderdaten der Welt geändert hat: neue Staatsspitzen, Reisewarnungen, neue Quellen und ${x.figures} aktualisierte Werte seit dem ${x.since}, jeweils mit Quelle.`,
  lede: 'Ein laufendes Protokoll der Änderungen in den Länderdaten von Diplomatica: neue Staats- und Regierungschefs, verschärfte oder gelockerte Reisewarnungen, neue Quellen und jede Aktualisierung amtlicher Zahlen, die neuesten zuerst. Jeder Eintrag zeigt den Wert vorher und nachher, mit Zeitraum, Quelle und Lizenz. Diese Seite und ihre Feeds werden bei jeder Datenänderung neu erstellt.',
  imageAlt: 'Weltmonitor: was sich in den Länderdaten geändert hat, Diplomatica Factbook',
  feedTitle: 'Diplomatica Weltmonitor',
  feedDesc: 'Was sich in den Länderdaten der Welt geändert hat: neue Staatsspitzen, Reisewarnungen, neue Quellen und aktualisierte amtliche Zahlen, jeweils mit Quelle, Lizenz und Zeitraum.',
  tiles: { events30: 'Einträge in den letzten 30 Tagen', leaders: 'Wechsel an der Staatsspitze', advisories: 'geänderte Reisewarnungen', figures: 'aktualisierte Werte' },
  followH: 'Den Weltmonitor abonnieren',
  follow: { rss: 'RSS-Feed', json: 'JSON Feed', api: 'JSON-API' },
  followNote: 'Fügen Sie den RSS-Feed einem Feedreader hinzu, um neue Einträge zu sehen, sobald sie erscheinen.',
  chatH: 'Neuigkeiten in Slack, Discord oder Ihren Tools erhalten',
  // {rss} is replaced with the feed's full address.
  chat: [
    '<b>Slack:</b> Senden Sie im Kanal <code>/feed subscribe {rss}</code>. Kennt Slack den Befehl nicht, fügen Sie zuerst die <a href="https://slack.com/help/articles/218688467-Add-RSS-feeds-to-Slack" hreflang="en" rel="noopener">RSS-App von Slack</a> (auf Englisch) hinzu.',
    '<b>Discord:</b> Discord liest von sich aus keine Feeds. Fügen Sie Ihrem Server einen Feed-Bot wie <a href="https://monitorss.xyz/" hreflang="en" rel="noopener">MonitoRSS</a> (kostenlos und quelloffen) hinzu und geben Sie ihm die RSS-Adresse.',
    '<b>Automatisierungen:</b> Starten Sie in n8n, Zapier, Make oder IFTTT mit einem RSS-Trigger auf dieselbe Adresse, um neue Einträge in einen Kanal, eine Tabelle oder eine E-Mail zu senden.',
    '<b>Feedreader:</b> Fügen Sie in Feedly, Inoreader, NetNewsWire oder einem anderen Reader die RSS-Adresse als neuen Feed hinzu.',
  ],
  quickH: 'Kurze Antworten',
  qa: [
    ['Was hat sich zuletzt geändert?', (x) => `Der neueste Eintrag ist vom ${x.latestDate}: ${x.latestTitle}.`],
    ['Welche Staats- oder Regierungschefs haben zuletzt gewechselt?', (x) => (x.leaderList ? `Seit dem ${x.since} erfasste Wechsel von Staats- oder Regierungschefs: ${x.leaders}. Der neueste: ${x.leaderList}.` : `Seit dem ${x.since} wurde kein Wechsel eines Staats- oder Regierungschefs erfasst.`)],
    ['Wie kann ich diese Änderungen verfolgen?', (x) => `Nutzen Sie den RSS-Feed (${x.rss}) oder den JSON Feed (${x.json}) in einem Feedreader. Dieselben Einträge, mit Quelle, Lizenz und Zeitraum jedes Werts, stehen in der JSON-API: ${x.api}.`],
  ],
  latestH: 'Neueste Einträge',
  latestNote: (since) => `Die neuesten zuerst. Das Protokoll beginnt am ${since}, als Diplomatica begann, jede Datenaktualisierung mit den ersetzten Werten zu vergleichen.`,
  filterLabel: 'Anzeigen',
  all: 'Alle',
  types: { leader: 'Führungswechsel', advisory: 'Reisewarnung', sanctions: 'Sanktionen', source: 'Neue Quelle', update: 'Datenaktualisierung' },
  t: {
    leader: (place) => `Führungswechsel: ${place}`,
    advisoryUp: (src, place, a, b) => `${src} verschärft die Reisewarnung für ${place} von Stufe ${a} auf ${b}`,
    advisoryDown: (src, place, a, b) => `${src} lockert die Reisewarnung für ${place} von Stufe ${a} auf ${b}`,
    advisoryText: (src, place) => `${src} aktualisiert die Reisehinweise für ${place}`,
    sanctions: (place) => `Sanktionen: Aktualisierung für ${place}`,
    sourceOne: (name) => `Neue Quelle: ${name}`,
    sourceMany: (n, names) => `${n} neue Quellen: ${names}`,
    updateOne: (src, label, place) => `${src}: ${label} für ${place} aktualisiert`,
    updatePlace: (src, n, place) => `${src}: ${n} Werte für ${place} aktualisiert`,
    updateMany: (src, n, m) => `${src}: ${n} Werte in ${m} Ländern und Gebieten aktualisiert`,
  },
  s: {
    leader: (role, name, was) => `${role}: ${name}${was ? ` (vorher: ${was})` : ''}.`,
    sourceCover: (facts, places) => `${facts} Angaben auf ${places} Länderseiten.`,
    mostUpdated: (list) => `Am häufigsten aktualisiert: ${list}.`,
    fieldCount: (label, n) => `${label} (${n})`,
  },
  th: { place: 'Ort', indicator: 'Indikator', before: 'Vorher', now: 'Jetzt', source: 'Quelle', license: 'Lizenz', coverage: 'Auf Länderseiten' },
  examples: 'Beispiele',
  open: 'Details',
  securityNote: 'Änderungen bei Sanktions-, Militär- und Konfliktdaten stehen gesondert im <a href="/security/monitor/" hreflang="en">Security Monitor</a> (auf Englisch).',
  getH: 'Diese Daten abrufen',
  get: [
    '<a href="/de/world-monitor/feed.xml">RSS-Feed</a> und <a href="/de/world-monitor/feed.json">JSON Feed</a>: die neuesten 50 Einträge.',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>: jeder Eintrag mit den zugrunde liegenden Änderungen, jeweils mit beiden Werten, Zeiträumen, Quellen und Lizenzen.',
    '<a href="/de/freshness/">Aktualität und Abdeckung der Daten</a>: wann jede Quelle zuletzt geprüft wurde und was sie abdeckt.',
  ],
  linkText: 'Weltmonitor',
};

// The English-only Security Monitor (sanctions, military and conflict data), part of the
// security section like /sanctions/ and /conflicts/.
export const SECURITY_MONITOR = {
  title: 'Security Monitor',
  h1: 'Security monitor',
  desc: (x) => `What changed in Diplomatica's sanctions, military and conflict data: new sources and ${x.figures} updated figures since ${x.since}, each with its source, license and period.`,
  lede: 'The security part of the World Monitor: changes to sanctions programs and list counts, military and conflict figures and refugee numbers, newest first. Every entry shows the value before and after, with its period, source and license.',
  imageAlt: 'Security Monitor: changes to sanctions, military and conflict data, Diplomatica Factbook',
  feedTitle: 'Diplomatica Security Monitor',
  feedDesc: 'Changes to sanctions, military and conflict data on Diplomatica, each with its source, license and period.',
  tiles: { events30: 'entries in the last 30 days', sanctions: 'sanctions updates', sources: 'new sources', figures: 'figures updated' },
  mainNote: 'Leaders, travel advisories and other country data are on the <a href="/world-monitor/">World Monitor</a>.',
  get: [
    '<a href="/security/monitor/feed.xml">RSS feed</a> and <a href="/security/monitor/feed.json">JSON Feed</a>: the latest 50 entries.',
    '<a href="/v1/monitor.json">/v1/monitor.json</a>: every entry on both monitors (each has a <code>section</code>), with the changes behind it.',
    '<a href="/sanctions/">Sanctions by country</a>, <a href="/conflicts/">armed conflicts</a> and <a href="/security/">the security section</a>.',
  ],
};

const ALL = { en: EN, es: ES, zh: ZH, ja: JA, ko: KO, ar: AR, fr: FR, pt: PT, de: DE };
export const monitorStrings = (lang) => ALL[lang] ?? EN;
export const MONITOR_LANGS = Object.keys(ALL);

// ---- Describing an event in a language ----

const placeOf = (id, lang) => { const e = getEntity(id); return lang === 'en' ? e?.name ?? id : placeName(e, lang); };
const labelOf = (key, lang) => (lang === 'en' ? null : strings(lang).fields[key]) ?? getField(key)?.label ?? key;
const sourceName = (id) => { const s = getSources().get(id); return s?.short_name ?? s?.publisher ?? id; };
// Dates in English read as on country pages ("11 Dec 2026"); other languages use Intl.
export const dateIn = (lang, d) => (d ? (lang === 'en' ? showPeriod(d) : fmtPeriod(lang, d)) : '');
const N = (lang, n) => num(lang, n, 0);

// One side of a change for a table cell: the value and a note with period, source and license.
function side(lang, c, r) {
  const f = getField(c.field_key);
  const text = lang === 'en' || r.value_num == null ? changeValues(c)[r === c.prev ? 'prev' : 'next'] : fmtValue(lang, r, f);
  return { text, textLang: lang !== 'en' && r.value_num == null ? 'en' : null, note: [r.period && dateIn(lang, r.period), shortSource(r), licenseShort(r.license_id)].filter(Boolean).join(', ') };
}

// Title, one-line summary and the rows behind an event, in `lang`. `href` is the page it points to.
export function describeEvent(lang, ev) {
  const M = monitorStrings(lang);
  const c0 = ev.changes[0];
  const place = ev.entity_id ? placeOf(ev.entity_id, lang) : null;
  const src = sourceName(ev.source_id);
  const rowOf = (c) => ({ entity: c.entity_id, place: placeOf(c.entity_id, lang), label: labelOf(c.field_key, lang), before: side(lang, c, c.prev), now: side(lang, c, c.next) });
  let title, summary;
  let rows = ev.changes.map(rowOf);
  switch (ev.type) {
    case 'leader': {
      title = M.t.leader(place);
      if (lang === 'en') {
        // "Prime Minister of Israel (head of government): Gadi Eisenkot, since 10 December 2026 (before: Benjamin Netanyahu)"
        const v = changeValues(c0);
        const was = v.prev.split('; ').map((p) => p.replace(/^[^:]*:\s*/, '').split(/, since /)[0]).join('; ');
        summary = `${v.next}${was ? ` (before: ${was})` : ''}.`;
      } else {
        const before = leaderLines(lang, ev.entity_id, c0.prev.value?.items);
        const after = leaderLines(lang, ev.entity_id, c0.next.value?.items);
        const changed = after.filter((l) => !before.some((b) => b.role === l.role && b.en === l.en));
        summary = changed.map((l) => M.s.leader(l.roleText, l.name, before.find((b) => b.role === l.role)?.name)).join(' ');
        rows = [{ entity: ev.entity_id, place, label: labelOf(c0.field_key, lang), before: { text: changed.map((l) => `${l.roleText}: ${before.find((b) => b.role === l.role)?.name ?? '–'}`).join('; '), note: side(lang, c0, c0.prev).note }, now: { text: changed.map((l) => `${l.roleText}: ${l.name}${l.since ? ` (${l.since})` : ''}`).join('; '), note: side(lang, c0, c0.next).note } }];
      }
      break;
    }
    case 'advisory': {
      const a = c0.prev.value_num, b = c0.next.value_num;
      title = ev.direction > 0 ? M.t.advisoryUp(src, place, N(lang, a), N(lang, b)) : ev.direction < 0 ? M.t.advisoryDown(src, place, N(lang, a), N(lang, b)) : M.t.advisoryText(src, place);
      const words = (r) => r.value?.text ?? changeValues(c0)[r === c0.prev ? 'prev' : 'next'];
      summary = lang === 'en' ? `${words(c0.prev)} → ${words(c0.next)}.` : `${rows[0].before.text} → ${rows[0].now.text}`;
      break;
    }
    case 'sanctions': {
      title = M.t.sanctions(place);
      summary = rows.map((r) => `${r.label}: ${r.before.text} → ${r.now.text}`).join('; ') + '.';
      break;
    }
    case 'source': {
      const names = ev.sources.map(sourceName);
      title = names.length === 1 ? M.t.sourceOne(names[0]) : M.t.sourceMany(N(lang, names.length), fmtList(lang, names.slice(0, 4).concat(names.length > 4 ? [`+${N(lang, names.length - 4)}`] : [])));
      summary = M.s.sourceCover(N(lang, ev.count), N(lang, ev.places.length));
      rows = [];
      break;
    }
    default: {
      const n = ev.count, m = ev.places.length;
      title = n === 1 ? M.t.updateOne(src, labelOf(c0.field_key, lang), placeOf(c0.entity_id, lang))
        : m === 1 ? M.t.updatePlace(src, N(lang, n), placeOf(c0.entity_id, lang))
          : M.t.updateMany(src, N(lang, n), N(lang, m));
      summary = M.s.mostUpdated(fmtList(lang, ev.fields.slice(0, 4).map((f) => M.s.fieldCount(labelOf(f.key, lang), N(lang, f.n)))));
      rows = (m === 1 ? ev.changes.slice(0, 5) : ev.examples).map(rowOf);
    }
  }
  return { title, summary, rows, href: eventPath(ev, lang) };
}
