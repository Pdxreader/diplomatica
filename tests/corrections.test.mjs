// Checked corrections to Factbook entries win over the frozen CIA rows, and refreshes keep them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { currentValue, getEntities, getEntity } from '../src/lib/data.js';
import { leaderLines } from '../src/i18n/country.js';
import { headingName, formerNames } from '../src/i18n/names.js';
import { borderCountries } from '../src/lib/answers.js';
import { gateGroups } from '../scripts/refresh/wikidata-groups.mjs';
import { currencyInYear, currentCode, rowsFor } from '../scripts/refresh/worldbank.mjs';
import { build } from '../scripts/refresh/ourairports.mjs';

const text = (key) => JSON.stringify(currentValue('ghana', key).value);

test('Ghana shows the corrected entries', () => {
  for (const [key, want, not] of [
    ['intro.background', /December 2024 election/, null],
    ['government.executive_branch', /BAWUMIA \(NPP\) 41\.8%/, /NPC/],
    ['government.judicial_branch', /at least 9 other justices/, /13 justices/],
    ['government.diplomats_from_us', /ASAD/, /OLSON/],
    ['government.national_anthem_s', /GBORDZOE/, /unknown/],
    ['space.key_space_program_milestones', /All Nations University/, /Gabonese/],
    ['economy.exchange_rates', /\(GHS\)/, /GHC/],
    ['transportation.major_airports', /Accra International Airport/, /Kotoka/],
    ['government.group_memberships', /6 March 1957/, /1 January 1957/],
  ]) {
    assert.match(text(key), want, key);
    if (not) assert.doesNotMatch(text(key), not, key);
  }
  assert.equal(currentValue('ghana', 'economy.public_debt').value_num, 44.7);
});

test('Ghana seats by party add up to the size of Parliament', () => {
  const items = currentValue('ghana', 'government.legislative_branch').value.items;
  const seats = items.find((i) => /seats per party/.test(i.label)).text.match(/\((\d+)\)/g).map((s) => Number(s.slice(1, -1)));
  assert.equal(seats.reduce((a, b) => a + b, 0), parseInt(items.find((i) => i.label === 'number of seats').text, 10));
});

test('a refresh keeps the corrections', () => {
  const group = { slug: 'g', expected: 1, dates: [{ id: 'ghana', since: '1957-03-06' }] };
  const { final } = gateGroups({ g: [{ id: 'ghana', start: '1957-01-01' }] }, new Map(), [group]);
  assert.equal(final.get('g')[0].start, '1957-03-06');
  assert.equal(currentCode('cedis (GHC) per US dollar -'), 'cedis (GHS) per US dollar -');
  assert.equal(currentCode('euros (EUR) per US dollar -'), 'euros (EUR) per US dollar -');
  const csv = 'ident,type,name,iso_country,iso_region,municipality,scheduled_service,iata_code,icao_code,latitude_deg,longitude_deg,elevation_ft,wikipedia_link\n'
    + 'DGAA,large_airport,Kotoka International Airport,GH,GH-AA,Accra,yes,ACC,DGAA,5.6,-0.17,205,\n';
  assert.equal(build(csv).airports.ghana.airports[0].name, 'Accra International Airport');
});

test('every land neighbour in the Factbook line is recognised', () => {
  const ids = (id) => borderCountries(getEntity(id), getEntities()).map((e) => e.id).sort();
  assert.deepEqual(ids('ghana'), ['burkina-faso', 'cote-divoire', 'togo']);
  assert.deepEqual(ids('ireland'), ['united-kingdom']);
  assert.deepEqual(ids('canada'), ['denmark', 'united-states']);
  assert.ok(ids('croatia').includes('bosnia-and-herzegovina'));
  assert.ok(ids('poland').includes('russia'));
  // Between sovereign states, a border shows on both sides (France borders Brazil and Suriname in French Guiana).
  for (const e of getEntities().filter((x) => x.kind === 'sovereign')) {
    for (const o of ids(e.id).filter((x) => x !== 'france' && getEntity(x).kind === 'sovereign')) assert.ok(ids(o).includes(e.id), `${e.id} and ${o}`);
  }
});

const AFRICA = ('algeria angola benin botswana burkina-faso burundi cabo-verde cameroon central-african-republic chad comoros cote-divoire '
  + 'democratic-republic-of-the-congo djibouti egypt equatorial-guinea eritrea eswatini ethiopia gabon the-gambia ghana guinea guinea-bissau kenya '
  + 'lesotho liberia libya madagascar malawi mali mauritania mauritius morocco mozambique namibia niger nigeria republic-of-the-congo rwanda '
  + 'sao-tome-and-principe senegal seychelles sierra-leone somalia south-africa south-sudan sudan tanzania togo tunisia uganda western-sahara zambia zimbabwe').split(' ');
const AMERICAS = ('anguilla antigua-and-barbuda aruba the-bahamas barbados belize british-virgin-islands cayman-islands costa-rica cuba curacao '
  + 'dominica dominican-republic el-salvador grenada guatemala haiti honduras jamaica montserrat navassa-island nicaragua panama '
  + 'puerto-rico saint-barthelemy saint-kitts-and-nevis saint-lucia saint-martin saint-vincent-and-the-grenadines sint-maarten '
  + 'trinidad-and-tobago turks-and-caicos-islands virgin-islands argentina bolivia brazil chile colombia ecuador falkland-islands '
  + 'guyana paraguay peru south-georgia-and-south-sandwich-islands suriname uruguay venezuela bermuda canada clipperton-island '
  + 'greenland mexico saint-pierre-and-miquelon united-states').split(' ');
const EUROPE = ('akrotiri albania andorra austria belarus belgium bosnia-and-herzegovina bulgaria croatia cyprus czechia denmark dhekelia '
  + 'estonia european-union faroe-islands finland france germany gibraltar greece guernsey holy-see hungary iceland ireland isle-of-man italy '
  + 'jan-mayen jersey kosovo latvia liechtenstein lithuania luxembourg malta moldova monaco montenegro netherlands north-macedonia norway poland '
  + 'portugal romania russia san-marino serbia slovakia slovenia spain svalbard sweden switzerland turkey ukraine united-kingdom').split(' ');
const ASIA = ('afghanistan bangladesh bhutan india maldives nepal pakistan sri-lanka armenia azerbaijan georgia kazakhstan '
  + 'kyrgyzstan tajikistan turkmenistan uzbekistan bahrain gaza-strip iran iraq israel jordan kuwait lebanon oman qatar '
  + 'saudi-arabia syria united-arab-emirates west-bank yemen brunei burma cambodia china hong-kong indonesia japan laos '
  + 'macau malaysia mongolia north-korea philippines singapore south-korea taiwan thailand timor-leste vietnam '
  + 'papua-new-guinea british-indian-ocean-territory paracel-islands spratly-islands').split(' ');
const OCEANIA = ('australia fiji kiribati marshall-islands micronesia nauru new-zealand palau samoa solomon-islands tonga tuvalu vanuatu american-samoa '
  + 'ashmore-and-cartier-islands christmas-island cocos-keeling-islands cook-islands coral-sea-islands french-polynesia guam new-caledonia niue norfolk-island '
  + 'northern-mariana-islands pitcairn-islands tokelau united-states-pacific-island-wildlife-refuges wake-island wallis-and-futuna antarctica bouvet-island '
  + 'french-southern-and-antarctic-lands heard-island-and-mcdonald-islands arctic-ocean atlantic-ocean indian-ocean pacific-ocean southern-ocean world').split(' ');
const CHAMBERS = ['government.legislative_branch', 'government.legislature_lower', 'government.legislature_upper'];
const item = (id, key, label) => currentValue(id, key)?.value?.items?.find((i) => i.label === label)?.text;

test('African pages show the corrected entries', () => {
  for (const [id, key, want, not] of [
    ['cabo-verde', 'government.executive_branch', /15 November 2026/, /<em>2020/],
    ['the-gambia', 'government.executive_branch', /5 December 2026/, null],
    ['botswana', 'intro.background', /Duma BOKO/, /has won every national election/],
    ['sierra-leone', 'intro.background', /Revolutionary United Front/, /Sierra Leonean soldiers launched/],
    ['tanzania', 'government.capital', /6 10 S, 35 44 E/, /39 17 E/],
    ['algeria', 'government.administrative_divisions', /69 provinces/, /58 provinces/],
    ['burkina-faso', 'government.administrative_divisions', /17 regions/, /13 regions/],
    ['equatorial-guinea', 'government.intl_law_participation', /non-party state/, null],
    ['rwanda', 'government.citizenship', /at least one parent/, /the father must/],
    ['zimbabwe', 'economy.exchange_rates', /\(ZWG\)/, /ZWD/],
    ['mauritania', 'economy.exchange_rates', /\(MRU\)/, /MRO/],
    ['nigeria', 'government.group_memberships', /1 October 1960/, /1999/],
  ]) {
    const t = JSON.stringify(currentValue(id, key).value);
    assert.match(t, want, `${id} ${key}`);
    if (not) assert.doesNotMatch(t, not, `${id} ${key}`);
  }
});

test('lists of regions match the number they start with', () => {
  for (const [id, n] of [['algeria', 69], ['burkina-faso', 17], ['ethiopia', 14]]) {
    const list = currentValue(id, 'government.administrative_divisions').value.text.replace(/\([^)]*\)/g, '').split('; ').at(-1).split(',');
    assert.equal(list.length, n, id);
  }
});

test('Americas pages show the corrected entries', () => {
  for (const [id, key, want, not] of [
    ['brazil', 'government.executive_branch', /25 October 2026/, /BOLSONARO \(PSL\) 4[39]/],
    ['peru', 'government.legislative_branch', /bicameral/, /unicameral/],
    ['peru', 'government.legislature_upper', /60 \(all directly elected\)/, null],
    ['dominica', 'government.legislative_branch', /16 December 2026/, /proportional/],
    ['nicaragua', 'government.executive_branch', /November 2027/, /1 November 2026/],
    ['bolivia', 'government.executive_branch', /<em>2014:/, /no term limits/],
    ['mexico', 'government.judicial_branch', /elected by popular vote/, /15-year terms/],
    ['barbados', 'government.government_type', /republic/, /realm/],
    ['canada', 'government.government_type', /provincial/, /federal and state/],
    ['canada', 'government.national_anthem_s', /O Canada/, null],
    ['jamaica', 'government.group_memberships', /6 August 1962/, /1978/],
    ['ecuador', 'government.intl_org_participation', /OPANAL/, /OPEC/],
    ['panama', 'people.religions', /Roman Catholic 65%/, /Evangelical 55%/],
    ['peru', 'economy.exchange_rates', /soles \(PEN\)/, /nuevo sol/],
    ['curacao', 'economy.exchange_rates', /\(XCG\)/, /\(ANG\)/],
    ['anguilla', 'economy.economic_overview', /\.ai/, /refinery/],
  ]) {
    const t = JSON.stringify(currentValue(id, key).value);
    assert.match(t, want, `${id} ${key}`);
    if (not) assert.doesNotMatch(t, not, `${id} ${key}`);
  }
});

test('European pages show the corrected entries', () => {
  for (const [id, key, want, not] of [
    ['hungary', 'government.legislative_branch', /Tisza \(141\)/, /April 2026/],
    ['hungary', 'government.executive_branch', /BAKA/, /April or May 2027/],
    ['bulgaria', 'government.executive_branch', /1 November 2026/, /fall 2026/],
    ['france', 'government.legislature_lower', /6\/30\/2024/, /9\/24\/2023/],
    ['ireland', 'government.executive_branch', /CONNOLLY 63\.4%/, /Dali|Michael MARTIN/],
    ['serbia', 'government.executive_branch', /27 December 2026/, /17 December 2023/],
    ['svalbard', 'government.executive_branch', /HAAKON VIII/, /HARALD/],
    ['norway', 'government.administrative_divisions', /15 counties/, /Viken/],
    ['norway', 'government.national_anthem_s', /Ja, vi elsker/, null],
    ['sweden', 'government.citizenship', /at least one parent/, /the father must/],
    ['united-kingdom', 'government.intl_org_participation', /NATO/, /\bEU\b|ECB|EIB/],
    ['belgium', 'energy.nuclear_energy', /2 \(2026\)/, /4 \(2025\)/],
    ['european-union', 'intro.background', /membership to 21/, null],
    ['belarus', 'economy.exchange_rates', /\(BYN\)/, /BYR/],
    ['isle-of-man', 'government.leaders', /Chris Thomas/, /Cannan/],
    ['san-marino', 'government.leaders', /Gerardo Giovagnoli and William Casali/, null],
    ['kosovo', 'government.leaders', /Albin Kurti/, null],
  ]) {
    const t = JSON.stringify(currentValue(id, key).value);
    assert.match(t, want, `${id} ${key}`);
    if (not) assert.doesNotMatch(t, not, `${id} ${key}`);
  }
  assert.equal(currentValue('germany', 'economy.public_debt').value_num, 63.4);
  assert.equal(currentValue('norway', 'government.administrative_divisions').value.text.split('; ').at(-1).split(',').length, 15);
});

test('two people who share an office are both translated', () => {
  const [line] = leaderLines('fr', 'andorra', currentValue('andorra', 'government.leaders').value.items);
  assert.match(line.name, / et Emmanuel Macron$/);
});

test('Oceania, Antarctica, ocean and world pages show the corrected entries', () => {
  for (const [id, key, want, not] of [
    ['australia', 'government.national_anthem_s', /Advance Australia Fair/, null],
    ['new-zealand', 'government.national_anthem_s', /God Defend New Zealand/, null],
    ['tuvalu', 'government.national_anthem_s', /Tuvalu mo te Atua/, null],
    ['new-zealand', 'government.legislative_branch', /7 November 2026/, /10\/14\/2023/],
    ['new-zealand', 'government.citizenship', /5 years/, /3 years/],
    ['australia', 'government.legislature_upper', /\(ALP\) \(29\)/, /\(ALP\) \(16\)/],
    ['samoa', 'government.legislative_branch', /\(HRPP\) \(14\)/, /\(22\)/],
    ['tonga', 'government.legislative_branch', /November 2029/, null],
    ['guam', 'government.executive_branch', /Vicente ADA elected governor/, null],
    ['northern-mariana-islands', 'government.executive_branch', /20 November 2026/, /Sworn in by/],
    ['american-samoa', 'government.executive_branch', /Pula Nikolao PULA elected governor/, null],
    ['new-caledonia', 'government.legislative_branch', /28 June 2026/, /December 2025/],
    ['nauru', 'government.country_name', /Republic of Naoero/, null],
    ['nauru', 'government.executive_branch', /ADEANG elected/, /ADEAGN/],
    ['kiribati', 'government.intl_law_participation', /accepts ICCt/, /non-party/],
    ['tonga', 'government.group_memberships', /4 June 1970/, /1 January/],
    ['vanuatu', 'people.religions', /Protestant 67\.1%/, /39\.9%/],
    ['wallis-and-futuna', 'government.capital', /13 17 S, 176 11 W/, null],
    ['french-southern-and-antarctic-lands', 'geography.elevation', /"Mont Ross on Iles Kerguelen 1,850 m"/, null],
    ['atlantic-ocean', 'intro.background', /not formally adopted/, null],
    ['world', 'geography.area', /361\.132 million/, /361,899,999/],
  ]) {
    const t = JSON.stringify(currentValue(id, key).value);
    assert.match(t, want, `${id} ${key}`);
    if (not) assert.doesNotMatch(t, not, `${id} ${key}`);
  }
  // People per sq km of land, not of land and ocean.
  assert.ok(currentValue('world', 'derived.population_density').value_num > 50);
  for (const id of OCEANIA) assert.doesNotMatch(currentValue(id, 'government.intl_org_participation')?.value?.text ?? '', /UNMIT/, id);
});

test('Asian and Middle Eastern pages show the corrected entries', () => {
  for (const [id, key, want, not] of [
    ['bangladesh', 'government.legislative_branch', /2026/, null],
    ['nepal', 'government.legislature_lower', /2026/, null],
    ['kazakhstan', 'government.legislative_branch', /unicameral/, /bicameral/],
    ['iran', 'intro.background', /KHAMENEI/, null],
    ['syria', 'government.executive_branch', /./, /Bashar al-ASAD elected/],
    ['burma', 'government.capital', /Nay Pyi Taw/, null],
    ['azerbaijan', 'intro.background', /8 August 2025/, null],
    ['kuwait', 'economy.exchange_rates', /\(KWD\)/, /\(KD\)/],
    ['china', 'economy.exchange_rates', /\(CNY\)/, /RMB/],
    ['afghanistan', 'economy.exchange_rates', /\(AFN\)/, /AFA/],
    ['turkmenistan', 'economy.exchange_rates', /\(TMT\)/, /TMM/],
    ['malaysia', 'government.group_memberships', /31 August 1957/, null],
    ['united-arab-emirates', 'government.intl_org_participation', /./, /OPEC\b/],
    ['iran', 'government.intl_org_participation', /SCO/, /SCO \(observer\)/],
    ['taiwan', 'environment.renewable_water', /67 billion/, null],
  ]) {
    const t = JSON.stringify(currentValue(id, key).value);
    assert.match(t, want, `${id} ${key}`);
    if (not) assert.doesNotMatch(t, not, `${id} ${key}`);
  }
  assert.equal(getEntity('burma').capital, 'Nay Pyi Taw');
  assert.equal(currentCode('Kuwaiti dinars (KD) per US dollar -'), 'Kuwaiti dinars (KWD) per US dollar -');
  assert.equal(currentCode('baht per US dollar -'), 'baht (THB) per US dollar -');
  assert.equal(currentValue('taiwan', 'economy.gdp_per_capita_ppp').value_num, 98051);
});

test('no reviewed page lists a UN mission that has closed', () => {
  for (const id of [...AFRICA, ...AMERICAS, ...EUROPE, ...ASIA, ...OCEANIA]) {
    const t = currentValue(id, 'government.intl_org_participation')?.value?.text ?? '';
    assert.doesNotMatch(t, /MINUSTAH|UNAMID|UNMIL\b|UNOCI|MINUSMA/, id);
    if (EUROPE.includes(id)) assert.doesNotMatch(t, /Union Latina|G-8|EAEC/, id);
  }
});

test('reviewed pages: party seats never exceed the size, and dates are real dates', () => {
  for (const id of [...AFRICA, ...AMERICAS, ...EUROPE, ...ASIA, ...OCEANIA]) {
    for (const key of CHAMBERS) {
      const date = item(id, key, 'most recent election date');
      if (date) assert.doesNotMatch(date, /^\d{5}$/, `${id} ${key}`);
      const seats = item(id, key, 'parties elected and seats per party');
      if (!seats) continue;
      const sum = [...seats.matchAll(/\((\d+)\)/g)].reduce((a, m) => a + Number(m[1]), 0);
      const size = item(id, key, 'number of seats').match(/^(?:Council - 27; EP - )?(\d+)/)[1];
      assert.ok(sum <= Number(size), `${id} ${key}: ${sum}`);
    }
  }
});

test('public debt is a plausible share of GDP', () => {
  for (const e of getEntities()) {
    const v = currentValue(e.id, 'economy.public_debt')?.value_num;
    if (v != null) assert.ok(v >= 0 && v <= 400, `${e.id}: ${v}`);
  }
  const rows = rowsFor({ code: 'X', key: 'economy.public_debt', digits: 1, range: [0, 400], skip: { lesotho: ['2020'] } }, [
    { countryiso3code: 'SOM', date: '2024', value: 345062.8 }, { countryiso3code: 'LSO', date: '2020', value: 3 }, { countryiso3code: 'LSO', date: '2019', value: 32.2 },
  ], '2026-12-16');
  assert.deepEqual(rows.map((r) => [r.entity_id, r.period]), [['lesotho', '2019']]);
});

test('currency names follow redenominations', () => {
  assert.equal(currentCode('leones (SLL) per US dollar -'), 'leones (SLE) per US dollar -');
  assert.equal(currentCode('emalangeni per US dollar -'), 'emalangeni (SZL) per US dollar -');
  assert.equal(currencyInYear('Zimbabwean dollars (ZWD) per US dollar -', 2025), 'Zimbabwe Gold (ZWG) per US dollar -');
  assert.equal(currencyInYear('Zimbabwean dollars (ZWD) per US dollar -', 2024), 'Zimbabwean dollars (ZWL) per US dollar -');
  assert.equal(currentCode('nuevo sol (PEN) per US dollar -'), 'soles (PEN) per US dollar -');
  assert.equal(currencyInYear('Netherlands Antillean guilders (ANG) per US dollar -', 2025), 'Caribbean guilders (XCG) per US dollar -');
  assert.equal(currencyInYear('Netherlands Antillean guilders (ANG) per US dollar -', 2024), 'Netherlands Antillean guilders (ANG) per US dollar -');
  assert.equal(currentCode('Belarusian rubles (BYB/BYR) per US dollar -'), 'Belarusian rubles (BYN) per US dollar -');
  assert.equal(currencyInYear('leva (BGN) per US dollar -', 2026), 'euros (EUR) per US dollar -');
  assert.equal(currencyInYear('leva (BGN) per US dollar -', 2025), 'leva (BGN) per US dollar -');
  assert.equal(currencyInYear('bolivars (VEB) per US dollar -', 2017), 'bolivars (VEF) per US dollar -');
});

test('Naoero keeps its address and can still be found as Nauru in every language', () => {
  const e = getEntity('nauru');
  assert.equal(e.name, 'Naoero');
  for (const lang of ['en', 'es', 'fr', 'pt', 'de']) assert.match(headingName(e, lang), /^Naoero \(.*Nauru\)$/, lang);
  // Chinese and Japanese officially keep the old name.
  assert.match(headingName(e, 'zh'), /^瑙鲁/);
  assert.match(headingName(e, 'ja'), /^ナウル/);
  assert.match(headingName(e, 'ko'), /나우루/);
  assert.match(headingName(e, 'ar'), /ناورو/);
  for (const lang of ['en', 'es', 'zh', 'ja', 'ko', 'ar', 'fr', 'pt', 'de']) assert.ok(formerNames(e, lang).includes('Nauru'), lang);
  assert.equal(headingName(getEntity('fiji')), 'Fiji');
});
