// What the written analysis on country pages and list guides rests on. Same rules as the
// comparison pages in ./analysis.js, which reads this file: each `facts` entry is a figure
// worked out from the World Bank's long-run series, and `check` lists the claims the
// sentences make in words, so a refresh that makes one untrue fails the tests.
//
// References are ISO3.series.year (WLD is the world). Kinds and operators: see ./analysis.js.
// chart: [series, line, line, axis start].
const years = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const COUNTRY_PAGES = {
  india: {
    chart: ['g', 'IND', 'WLD', 0],
    facts: { gt: 'IND.g.2025/IND.g.1990:times', r90: 'IND.g.1990/WLD.g.1990:pct', r25: 'IND.g.2025/WLD.g.2025:pct', wt: 'IND.w.2025/IND.w.1991:times', e91: 'IND.e.1991:pct', e25: 'IND.e.2025:pct', k90: 'IND.k.1990:pct', k25: 'IND.k.2025:pct', f90: 'IND.f.1990:dec', f24: 'IND.f.2024:dec', io: 'IND.o.2025:pct', co: 'CHN.o.2025:pct' },
    check: (v) => [v('IND.g.2025') / v('WLD.g.2025') < 0.5, v('IND.g.2025') / v('IND.g.1990') > 4.6, Math.abs(v('IND.e.2025') - v('IND.e.1991')) < 1, v('IND.k.2025') < v('IND.k.1990'), v('IND.p.2025') > v('CHN.p.2025'), v('IND.f.2024') < 2.1],
  },
  'united-states': {
    chart: ['l', 'USA', 'KOR', 45],
    facts: { l14: 'USA.l.2014:dec1', l21: 'USA.l.2021:dec1', l24: 'USA.l.2024:dec1', k24: 'KOR.l.2024:dec1', g: 'USA.g.2025^USA.g.2014:grow', gw: 'USA.g.2025/WLD.g.2025:times', e00: 'USA.e.2000:pct', e25: 'USA.e.2025:pct', o00: 'USA.o.2000:pct', o25: 'USA.o.2025:pct', f05: 'USA.f.2005:dec', f24: 'USA.f.2024:dec' },
    check: (v) => [Math.abs(v('USA.l.2024') - v('USA.l.2014')) < 0.2, v('KOR.l.2002') < v('USA.l.2002'), years(2003, 2024).every((y) => v(`KOR.l.${y}`) > v(`USA.l.${y}`)), years(1990, 2024).every((y) => v(`USA.g.${y}`) < v('USA.g.2025')), v('USA.e.2025') < v('USA.e.2000')],
  },
  china: {
    chart: ['p', 'CHN', 'IND', 0],
    facts: { p21: 'CHN.p.2021:people', drop: 'CHN.p.2021~CHN.p.2025:people', f24: 'CHN.f.2024:dec', r90: 'CHN.g.1990/WLD.g.1990:pct', r25: 'CHN.g.2025^WLD.g.2025:grow', u90: 'CHN.u.1990:pct', u25: 'CHN.u.2025:pct', d90: 'CHN.d.1990:pct', c90: 'CHN.c.1990:dec1', c24: 'CHN.c.2024:dec1', cw: 'WLD.c.2024:dec1', cu: 'USA.c.2024:dec1' },
    check: (v) => [years(2022, 2025).every((y) => v(`CHN.p.${y}`) < v(`CHN.p.${y - 1}`)), v('IND.p.2025') > v('CHN.p.2025'), v('CHN.f.2024') < 1.05, v('CHN.g.2019') < v('WLD.g.2019'), v('CHN.g.2020') > v('WLD.g.2020'), v('CHN.d.2022') < 0.1, v('CHN.c.2024') / v('WLD.c.2024') > 1.9, v('CHN.c.2024') < v('USA.c.2024')],
  },
  japan: {
    chart: ['o', 'JPN', 'WLD', 0],
    facts: { o25: 'JPN.o.2025:pct', o90: 'JPN.o.1990:pct', ow: 'WLD.o.2025:pct', p10: 'JPN.p.2010:people', p25: 'JPN.p.2025:people', e10: 'JPN.e.2010:pct', e25: 'JPN.e.2025:pct', eu: 'USA.e.2025:pct', w: 'JPN.w.2025^JPN.w.2010:grow', g: 'JPN.g.2025^JPN.g.2010:grow', f24: 'JPN.f.2024:dec' },
    check: (v) => [Math.abs(v('JPN.o.2025') - 30) < 0.6, years(2011, 2025).every((y) => v(`JPN.p.${y}`) < v(`JPN.p.${y - 1}`)), v('JPN.e.2025') > v('JPN.e.2010'), v('JPN.e.2025') > v('USA.e.2025'), v('JPN.e.2025') / v('JPN.e.2010') > v('JPN.w.2025') / v('JPN.w.2010')],
  },
  germany: {
    chart: ['x', 'DEU', 'WLD', 0],
    facts: { x90: 'DEU.x.1990:pct', x25: 'DEU.x.2025:pct', xw: 'WLD.x.2025:pct', k91: 'DEU.k.1991:pct', k25: 'DEU.k.2025:pct', kf: 'FRA.k.2025:pct', g: 'DEU.g.2019^DEU.g.1990:grow', c90: 'DEU.c.1990:dec1', c24: 'DEU.c.2024:dec1', cf: 'DEU.c.2024/FRA.c.2024:times' },
    check: (v) => [Math.abs(v('DEU.g.2025') / v('DEU.g.2019') - 1) < 0.01, v('DEU.x.2025') > v('WLD.x.2025'), v('DEU.k.2025') < v('DEU.k.1991'), v('DEU.k.2025') > 1.5 * v('FRA.k.2025'), v('DEU.c.2024') / v('DEU.c.1990') < 0.56],
  },
  france: {
    chart: ['c', 'FRA', 'WLD', 0],
    facts: { c90: 'FRA.c.1990:dec1', w90: 'WLD.c.1990:dec1', c24: 'FRA.c.2024:dec1', w24: 'WLD.c.2024:dec1', nuc: 'nuclear', f14: 'FRA.f.2014:dec', f24: 'FRA.f.2024:dec', g14: 'DEU.f.2014:dec', g24: 'DEU.f.2024:dec', fe: 'FRA.e.2025:pct', ge: 'DEU.e.2025:pct', gap: 'FRA.g.2025^DEU.g.2025:grow' },
    check: (v) => [v('FRA.c.2019') > v('WLD.c.2019'), years(2020, 2024).every((y) => v(`FRA.c.${y}`) < v(`WLD.c.${y}`)), v('FRA.f.2024') - v('DEU.f.2024') < 0.6 * (v('FRA.f.2014') - v('DEU.f.2014')), v('FRA.f.2024') > v('DEU.f.2024'), v('FRA.w.2025') > v('DEU.w.2025'), v('FRA.w.2025') / v('DEU.w.2025') < 1.04, v('FRA.g.2025') < v('DEU.g.2025')],
  },
  brazil: {
    chart: ['g', 'BRA', 'WLD', 0],
    facts: { r90: 'BRA.g.1990^WLD.g.1990:grow', r25: 'BRA.g.2025^WLD.g.2025:grow', fall: 'BRA.g.2016^BRA.g.2013:grow', d90: 'BRA.d.1990:pct', d24: 'BRA.d.2024:pct', q90: 'BRA.q.1990:dec1', q24: 'BRA.q.2024:dec1', pq: 'PRT.q.2023:dec1', o90: 'BRA.o.1990:pct', o25: 'BRA.o.2025:pct', f24: 'BRA.f.2024:dec' },
    check: (v) => [v('BRA.g.1990') > v('WLD.g.1990'), v('BRA.g.2015') > v('WLD.g.2015'), years(2016, 2025).every((y) => v(`BRA.g.${y}`) < v(`WLD.g.${y}`)), years(2014, 2023).every((y) => v(`BRA.g.${y}`) < v('BRA.g.2013')), v('BRA.g.2024') > v('BRA.g.2013'), v('BRA.f.2024') < 2.1],
  },
  'south-korea': {
    chart: ['f', 'KOR', 'WLD', 0],
    facts: { gt: 'KOR.g.2025/KOR.g.1990:times', r90: 'KOR.g.1990/JPN.g.1990:pct', r25: 'KOR.g.2025^JPN.g.2025:grow', f90: 'KOR.f.1990:dec', f24: 'KOR.f.2024:dec', fw: 'WLD.f.2024:dec', p20: 'KOR.p.2020:people', o90: 'KOR.o.1990:pct', o25: 'KOR.o.2025:pct', x25: 'KOR.x.2025:pct', k25: 'KOR.k.2025:pct' },
    check: (v) => [v('KOR.f.2024') < 1, v('KOR.f.2024') / v('WLD.f.2024') < 0.36, v('KOR.g.2025') > v('JPN.g.2025'), years(1990, 2025).every((y) => y === 2020 || v(`KOR.p.${y}`) < v('KOR.p.2020')), Math.abs(v('KOR.o.2025') - v('JPN.o.2005')) < 0.5],
  },
  'saudi-arabia': {
    chart: ['g', 'SAU', 'WLD', 0],
    facts: { g90: 'SAU.g.1990:usd', g25: 'SAU.g.2025:usd', r90: 'SAU.g.1990/WLD.g.1990:times', r25: 'SAU.g.2025/WLD.g.2025:times', e91: 'SAU.e.1991:pct', e25: 'SAU.e.2025:pct', eu: 'USA.e.2025:pct', w: 'SAU.w.2025/SAU.w.1991:pct', r1: 'SAU.r.1990:pct', r21: 'SAU.r.2021:pct', k90: 'SAU.k.1990:pct', k25: 'SAU.k.2025:pct', f90: 'SAU.f.1990:dec', f24: 'SAU.f.2024:dec', pt: 'SAU.p.2025/SAU.p.1990:times' },
    check: (v) => [v('SAU.g.2025') < v('SAU.g.1990'), v('WLD.g.2025') / v('WLD.g.1990') > 1.85, v('SAU.e.2025') > v('USA.e.2025'), v('SAU.k.2025') > v('SAU.k.1990')],
  },
  nigeria: {
    chart: ['l', 'NGA', 'WLD', 30],
    facts: { gap: 'WLD.l.2024~NGA.l.2024:int', l24: 'NGA.l.2024:dec1', l90: 'NGA.l.1990:dec1', lw: 'WLD.l.2024:dec1', j24: 'NGA.j.2024:int', jw: 'WLD.j.2024:int', p90: 'NGA.p.1990:people', p25: 'NGA.p.2025:people', f90: 'NGA.f.1990:dec', f24: 'NGA.f.2024:dec', g: 'NGA.g.2025^NGA.g.2015:grow', z24: 'NGA.z.2024:pct', zw: 'WLD.z.2024:pct', d18: 'NGA.d.2018:pct', d22: 'NGA.d.2022:pct' },
    check: (v, lowest) => [lowest('people.life_expectancy') === 'nigeria', years(2019, 2025).every((y) => v(`NGA.p.${y}`) > v(`BRA.p.${y}`)), v('NGA.p.2018') < v('BRA.p.2018'), years(1990, 2025).every((y) => y === 2015 || v(`NGA.g.${y}`) < v('NGA.g.2015')), v('NGA.d.2022') > v('NGA.d.2018')],
  },
  'united-kingdom': {
    chart: ['g', 'GBR', 'USA', 0],
    facts: { g0: 'GBR.g.2007^GBR.g.1990:grow', g1: 'GBR.g.2025^GBR.g.2007:grow', us: 'USA.g.2025^USA.g.2007:grow', r07: 'GBR.g.2007/USA.g.2007:pct', r25: 'GBR.g.2025/USA.g.2025:pct', m: 'GBR.m.2025^GBR.m.2007:grow', pop: 'GBR.p.2025~GBR.p.2007:people', f24: 'GBR.f.2024:dec', mig: 'GBR.i.2016+2025:people', w: 'GBR.w.2025^GBR.w.2007:grow', c90: 'GBR.c.1990:dec1', c24: 'GBR.c.2024:dec1', k90: 'GBR.k.1990:pct', k25: 'GBR.k.2025:pct' },
    check: (v) => [v('GBR.g.2025') / v('GBR.g.2007') < 1.1, v('GBR.w.2025') / v('GBR.w.2007') < 1.1, v('GBR.c.2022') > v('WLD.c.2022'), years(2023, 2024).every((y) => v(`GBR.c.${y}`) < v(`WLD.c.${y}`)), v('GBR.f.2024') < 2.1],
  },
  mexico: {
    chart: ['d', 'MEX', 'WLD', 0],
    facts: { d92: 'MEX.d.1992:pct', d98: 'MEX.d.1998:pct', d24: 'MEX.d.2024:pct1', g: 'MEX.g.2025^MEX.g.2000:grow', gw: 'WLD.g.2025^WLD.g.2000:grow', r90: 'MEX.g.1990^WLD.g.1990:grow', q00: 'MEX.q.2000:dec1', q24: 'MEX.q.2024:dec1', uq: 'USA.q.2024:dec1', f90: 'MEX.f.1990:dec', f24: 'MEX.f.2024:dec', o90: 'MEX.o.1990:pct', o25: 'MEX.o.2025:pct', l19: 'MEX.l.2019:dec1', l21: 'MEX.l.2021:dec1' },
    check: (v) => [v('MEX.d.2024') < 2, v('MEX.d.1998') > v('MEX.d.1992'), v('MEX.g.2025') / v('MEX.g.2000') < 1.1, v('MEX.g.2025') > v('MEX.g.2000'), Math.abs(v('MEX.g.2025') / v('WLD.g.2025') - 1) < 0.01, Math.abs(v('MEX.q.2024') - v('USA.q.2024')) < 1.5, v('MEX.l.2022') < v('MEX.l.2019'), v('MEX.l.2023') > v('MEX.l.2019')],
  },
  indonesia: {
    chart: ['u', 'IDN', 'WLD', 0],
    facts: { u90: 'IDN.u.1990:pct', u25: 'IDN.u.2025:pct', a90: 'IDN.a.1990:pct', a25: 'IDN.a.2025:pct', z91: 'IDN.z.1991:pct', fall: 'IDN.g.1998^IDN.g.1997:grow', g25: 'IDN.g.2025:usd', r25: 'IDN.g.2025/WLD.g.2025:pct', r90: 'IDN.g.1990/WLD.g.1990:pct', k02: 'IDN.k.2002:pct', k25: 'IDN.k.2025:pct', c90: 'IDN.c.1990:dec1', c24: 'IDN.c.2024:dec1', cw: 'WLD.c.2024:dec1', f24: 'IDN.f.2024:dec' },
    check: (v) => [v('IDN.u.2020') < v('WLD.u.2020'), years(2021, 2025).every((y) => v(`IDN.u.${y}`) > v(`WLD.u.${y}`)), v('IDN.z.2024') > 99, v('IDN.g.2004') < v('IDN.g.1997'), v('IDN.g.2005') > v('IDN.g.1997'), Math.abs(v('IDN.g.2025') / v('IDN.g.2005') - 2) < 0.2, years(1990, 2025).every((y) => v(`IDN.k.${y}`) <= v('IDN.k.2002')), v('IDN.c.2024') < v('WLD.c.2024'), Math.abs(v('IDN.f.2024') - 2.1) < 0.06],
  },
  egypt: {
    chart: ['f', 'EGY', 'WLD', 0],
    facts: { p90: 'EGY.p.1990:people', p25: 'EGY.p.2025:people', e91: 'EGY.e.1991:pct', e25: 'EGY.e.2025:pct', ew: 'WLD.e.2025:pct', wt: 'EGY.w.2025/EGY.w.1991:times', f90: 'EGY.f.1990:dec', f06: 'EGY.f.2006:dec', f15: 'EGY.f.2015:dec', f24: 'EGY.f.2024:dec', n22: 'EGY.n.2022:money', n25: 'EGY.n.2025:money', m: 'EGY.m.2025^EGY.m.2022:grow', u25: 'EGY.u.2025:pct', uw90: 'WLD.u.1990:pct', uw25: 'WLD.u.2025:pct' },
    check: (v) => [Math.abs(v('EGY.p.2025') / v('EGY.p.1990') - 2) < 0.1, v('EGY.e.2025') < 50, Math.abs(v('EGY.e.2025') - v('EGY.e.1991')) < 1.5, years(2007, 2015).every((y) => v(`EGY.f.${y}`) >= v(`EGY.f.${y - 1}`)), v('EGY.f.2024') < v('EGY.f.2006'), v('EGY.n.2025') < v('EGY.n.2022'), v('EGY.m.2025') > v('EGY.m.2022'), Math.abs(v('EGY.u.2025') - v('EGY.u.1990')) < 1],
  },
  bangladesh: {
    chart: ['s', 'BGD', 'PAK', 0],
    facts: { s90: 'BGD.s.1990:pct', s12: 'BGD.s.2012:pct', s22: 'BGD.s.2022:pct', s25: 'BGD.s.2025:pct', i07: 'BGD.i.2007:left', i25: 'BGD.i.2025:left', gt: 'BGD.g.2025/BGD.g.2000:times', r00: 'BGD.g.2000/WLD.g.2000:pct', r25: 'BGD.g.2025/WLD.g.2025:pct', k90: 'BGD.k.1990:pct', k25: 'BGD.k.2025:pct', kw: 'WLD.k.2025:pct', x12: 'BGD.x.2012:pct', x25: 'BGD.x.2025:pct', j90: 'BGD.j.1990:int', j24: 'BGD.j.2024:int', jw: 'WLD.j.2024:int', f90: 'BGD.f.1990:dec', f24: 'BGD.f.2024:dec', z91: 'BGD.z.1991:pct' },
    check: (v) => [years(1990, 2025).every((y) => v(`BGD.s.${y}`) <= v('BGD.s.2012') && v(`BGD.x.${y}`) <= v('BGD.x.2012')), v('BGD.s.2025') > v('BGD.s.2022'), v('BGD.i.2025') > v('BGD.i.2007'), v('BGD.j.1990') > v('WLD.j.1990'), v('BGD.j.2024') < v('WLD.j.2024'), v('BGD.k.2025') > v('WLD.k.2025'), v('BGD.z.2024') > 99],
  },
  ukraine: {
    chart: ['p', 'UKR', 'POL', 0],
    facts: { p90: 'UKR.p.1990:people', p21: 'UKR.p.2021:people', p23: 'UKR.p.2023:people', p25: 'UKR.p.2025:people', out: 'UKR.i.2022:left', back: 'UKR.i.2024+2025:people', fall: 'UKR.p.2025^UKR.p.1990:grow', pl: 'POL.p.2025^POL.p.1990:grow', f90: 'UKR.f.1990:dec', f21: 'UKR.f.2021:dec', f24: 'UKR.f.2024:dec', o90: 'UKR.o.1990:pct', o25: 'UKR.o.2025:pct', n21: 'UKR.n.2021:money', n25: 'UKR.n.2025:money', m: 'UKR.m.2025^UKR.m.2021:grow', r: 'UKR.g.2025/UKR.g.1990:pct', k92: 'UKR.k.1992:pct', k25: 'UKR.k.2025:pct' },
    check: (v) => [years(1994, 2023).every((y) => v(`UKR.p.${y}`) < v(`UKR.p.${y - 1}`)), v('UKR.p.2025') > v('UKR.p.2023'), v('POL.p.2025') < v('POL.p.1990'), v('UKR.p.1990') - v('UKR.p.2021') > v('UKR.p.2021') - v('UKR.p.2025'), v('UKR.n.2025') > v('UKR.n.2021'), v('UKR.m.2025') < v('UKR.m.2021'), years(1991, 2025).every((y) => v(`UKR.g.${y}`) < v('UKR.g.1990')), v('UKR.f.2024') < 1],
  },
  iceland: {
    chart: ['p', 'ISL', 'LUX', 0],
    facts: { p90: 'ISL.p.1990:people', p25: 'ISL.p.2025:people', up: 'ISL.p.2025^ISL.p.1990:grow', add: 'ISL.p.2025~ISL.p.2015:people', mig: 'ISL.i.2016+2025:people', fall: 'ISL.g.2010^ISL.g.2007:grow', out: 'ISL.i.2009:left', x07: 'ISL.x.2007:pct', x12: 'ISL.x.2012:pct', x25: 'ISL.x.2025:pct', f10: 'ISL.f.2010:dec', f24: 'ISL.f.2024:dec', fw: 'WLD.f.2024:dec', e25: 'ISL.e.2025:pct', ew: 'WLD.e.2025:pct', c24: 'ISL.c.2024:dec1', cw: 'WLD.c.2024:dec1' },
    check: (v) => [v('ISL.g.2015') < v('ISL.g.2007'), v('ISL.g.2016') > v('ISL.g.2007'), years(2013, 2025).every((y) => v(`ISL.i.${y}`) > 0), years(2009, 2012).every((y) => v(`ISL.i.${y}`) < 0), v('ISL.f.2010') > 2.1, v('ISL.f.2024') < v('WLD.f.2024'), v('ISL.c.2024') > 1.6 * v('WLD.c.2024')],
  },
  canada: {
    chart: ['c', 'CAN', 'USA', 0],
    facts: { c90: 'CAN.c.1990:dec1', c24: 'CAN.c.2024:dec1', u90: 'USA.c.1990:dec1', u24: 'USA.c.2024:dec1', cw: 'WLD.c.2024:dec1', p15: 'CAN.p.2015:people', p25: 'CAN.p.2025:people', mig: 'CAN.i.2016+2025:people', f24: 'CAN.f.2024:dec', m: 'CAN.m.2025^CAN.m.2019:grow', us: 'USA.g.2025^USA.g.2019:grow', o90: 'CAN.o.1990:pct', o25: 'CAN.o.2025:pct' },
    check: (v) => [years(2015, 2024).every((y) => v(`CAN.c.${y}`) > v(`USA.c.${y}`)), v('CAN.c.2014') < v('USA.c.2014'), Math.abs(v('CAN.g.2025') / v('CAN.g.2019') - 1) < 0.01, v('CAN.c.2024') / v('WLD.c.2024') > 2.8 && v('CAN.c.2024') / v('WLD.c.2024') < 3.2],
  },
  colombia: {
    chart: ['q', 'COL', 'BRA', 40],
    facts: { d01: 'COL.d.2001:pct', d24: 'COL.d.2024:pct', g: 'COL.g.2025^COL.g.2000:grow', q92: 'COL.q.1992:dec1', q24: 'COL.q.2024:dec1', b95: 'BRA.q.1995:dec1', b24: 'BRA.q.2024:dec1', mig: 'COL.i.2016+2025:people', r25: 'COL.g.2025^WLD.g.2025:grow', a13: 'COL.a.2013:pct', a25: 'COL.a.2025:pct', k90: 'COL.k.1990:pct', k25: 'COL.k.2025:pct', f90: 'COL.f.1990:dec', f24: 'COL.f.2024:dec', l19: 'COL.l.2019:dec1', l21: 'COL.l.2021:dec1', l24: 'COL.l.2024:dec1' },
    check: (v) => [v('COL.q.2024') > v('COL.q.1992'), v('BRA.q.2024') < v('BRA.q.1995'), years(1990, 2015).every((y) => v(`COL.i.${y}`) < 0), years(2016, 2025).every((y) => v(`COL.i.${y}`) > 0), v('COL.g.2025') < v('WLD.g.2025'), v('COL.l.2024') > v('COL.l.2019'), v('COL.a.2025') > v('COL.k.2025')],
  },
};

export const GUIDE_PAGES = {
  economies: {
    chart: ['n', 'CHN', 'JPN', 0],
    facts: { u90: 'USA.n.1990/WLD.n.1990:pct', u25: 'USA.n.2025/WLD.n.2025:pct', c90: 'CHN.n.1990/WLD.n.1990:pct', c25: 'CHN.n.2025/WLD.n.2025:pct', j90: 'JPN.n.1990/WLD.n.1990:pct', j25: 'JPN.n.2025/WLD.n.2025:pct', n12: 'JPN.n.2012:money', n25: 'JPN.n.2025:money', jm: 'JPN.m.2025^JPN.m.2012:grow', iu: 'IND.n.2025^GBR.n.2025:grow1', it: 'IND.m.2025/GBR.m.2025:times' },
    check: (v, lowest, top) => [Math.abs(v('USA.n.2025') / v('WLD.n.2025') - v('USA.n.1990') / v('WLD.n.1990')) < 0.01, v('CHN.n.2025') / v('WLD.n.2025') > 9.5 * (v('CHN.n.1990') / v('WLD.n.1990')), v('DEU.n.2022') < v('JPN.n.2022'), years(2023, 2025).every((y) => v(`DEU.n.${y}`) > v(`JPN.n.${y}`)), v('IND.n.2022') > v('GBR.n.2022'), v('IND.n.2025') < v('GBR.n.2025'), top('economy.gdp_ppp', 3) === 'india', ['DEU', 'FRA', 'GBR', 'ITA'].every((c) => v(`${c}.n.1990`) / v('WLD.n.1990') - v(`${c}.n.2025`) / v('WLD.n.2025') < v('JPN.n.1990') / v('WLD.n.1990') - v('JPN.n.2025') / v('WLD.n.2025'))],
  },
  richest: {
    chart: ['g', 'GUY', 'USA', 0],
    facts: { ig: 'IRL.g.2024:usd', ih: 'IRL.h.2024:usd', cut: 'IRL.h.2024^IRL.g.2024:grow', lc: 'LUX.h.2024^LUX.g.2024:grow', g19: 'GUY.g.2019:usd', g25: 'GUY.g.2025:usd', ug: 'USA.g.2024:usd', uh: 'USA.h.2024:usd', a90: 'ARE.g.1990:usd', a25: 'ARE.g.2025:usd' },
    check: (v) => [v('GUY.g.2024') < v('USA.g.2024'), v('GUY.g.2025') > v('USA.g.2025'), Math.abs(v('USA.h.2024') / v('USA.g.2024') - 1) < 0.01, v('ARE.g.2025') < v('ARE.g.1990')],
  },
  populous: {
    chart: ['p', 'NGA', 'JPN', 0],
    facts: { add: 'WLD.p.2025~WLD.p.1990:people', ia: 'IND.p.2025~IND.p.1990:people', ca: 'CHN.p.2025~CHN.p.1990:people', np: 'NGA.p.2025:people', jp: 'JPN.p.2025:people', et: 'ETH.p.2025/ETH.p.1990:times', ct: 'COD.p.2025/COD.p.1990:times', nf: 'NGA.f.2024:dec', xf: 'IND.f.2024:dec', cf: 'CHN.f.2024:dec' },
    check: (v) => [Math.abs((v('IND.p.2025') - v('IND.p.1990')) / (v('WLD.p.2025') - v('WLD.p.1990')) - 0.2) < 0.015, v('NGA.p.2000') < v('JPN.p.2000'), v('NGA.p.2001') > v('JPN.p.2001'), v('JPN.p.2025') < v('JPN.p.1990'), v('RUS.p.2025') < v('RUS.p.1990'), v('CHN.p.2022') < v('CHN.p.2021'), v('IND.f.2024') < 2.1, v('CHN.f.2024') < 2.1],
  },
  lifeexp: {
    chart: ['l', 'BGD', 'LSO', 20],
    facts: { w90: 'WLD.l.1990:dec1', w24: 'WLD.l.2024:dec1', b60: 'BGD.l.1960:dec1', b24: 'BGD.l.2024:dec1', s90: 'LSO.l.1990:dec1', s06: 'LSO.l.2006:dec1', s24: 'LSO.l.2024:dec1', u14: 'USA.l.2014:dec1', u24: 'USA.l.2024:dec1', d14: 'DEU.l.2014:dec1', d24: 'DEU.l.2024:dec1', k14: 'KOR.l.2014:dec1', k24: 'KOR.l.2024:dec1' },
    check: (v) => [years(2022, 2024).every((y) => v(`BGD.l.${y}`) > v(`WLD.l.${y}`)), v('LSO.l.1993') > v('BGD.l.1993'), v('LSO.l.2024') < v('LSO.l.1990'), years(1990, 2024).every((y) => v(`LSO.l.${y}`) >= v('LSO.l.2006')), v('DEU.l.2024') < v('DEU.l.2014'), Math.abs(v('USA.l.2024') - v('USA.l.2014')) < 0.2],
  },
  poverty: {
    chart: ['d', 'IDN', 'WLD', 0],
    facts: { w90: 'WLD.d.1990:pct', w24: 'WLD.d.2024:pct', c90: 'CHN.d.1990:pct', i90: 'IDN.d.1990:pct', i25: 'IDN.d.2025:pct1', k92: 'KEN.d.1992:pct', k22: 'KEN.d.2022:pct', n18: 'NGA.d.2018:pct', n22: 'NGA.d.2022:pct', m93: 'MDG.d.1993:pct', m21: 'MDG.d.2021:pct', in11: 'IND.d.2011:pct', in23: 'IND.d.2023:pct1' },
    check: (v) => [years(2019, 2022).every((y) => v(`CHN.d.${y}`) < 0.1), v('KEN.d.2022') > v('KEN.d.1992'), v('NGA.d.2022') > v('NGA.d.2018'), v('MDG.d.2021') < v('MDG.d.1993'), v('IDN.d.2025') < v('WLD.d.2024')],
  },
};

// Sources used in the words beyond the World Bank figures.
export const PLACE_SOURCES = {
  france: [['Ember, Yearly Electricity Data', 'https://ember-energy.org/data/yearly-electricity-data/']],
  richest: [['US Energy Information Administration, Guyana', 'https://www.eia.gov/todayinenergy/detail.php?id=62103']],
  lifeexp: [['Lesotho Population-based HIV Impact Assessment, 2016 to 2017', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8064033']],
  'united-kingdom': [['Ember, The UK’s journey to a coal power phase-out', 'https://ember-energy.org/latest-insights/the-uks-journey-to-a-coal-power-phase-out']],
  egypt: [['Al Jazeera, Egypt strikes expanded $8bn deal with the IMF, March 2024', 'https://www.aljazeera.com/news/2024/3/6/egypt-strikes-expanded-8-billion-deal-with-the-imf']],
  bangladesh: [['Migration Policy Institute, Bangladesh migration profile (UN migrant stock, 2020)', 'https://www.migrationpolicy.org/article/bangladesh-migration-remittances-profile']],
  iceland: [['Ember, Yearly Electricity Data', 'https://ember-energy.org/data/yearly-electricity-data/']],
  canada: [['Global News, Statistics Canada population estimates, first quarter of 2026', 'https://globalnews.ca/news/11909730/canada-population-lowers-again-first-quarter-2026/']],
  colombia: [['Al Jazeera, Colombia Truth Commission presents final report, June 2022', 'https://www.aljazeera.com/news/2022/6/29/colombia-truth-commission-presents-final-report-on-civil-conflict'], ['UNHCR, Global Report 2025, Colombia', 'https://www.unhcr.org/sites/default/files/2026-06/global-report-2025-situation-overview-colombia.pdf']],
  poverty: [['Himanshu, The India Forum, 2025', 'https://www.theindiaforum.in/economy/what-lies-behind-world-banks-estimates-low-poverty-and-inequality-india']],
};
