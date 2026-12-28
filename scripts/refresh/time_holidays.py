#!/usr/bin/env python3
"""Time zones, daylight saving and public holidays for every country, as observation rows.

Prints JSON {"tz": [...rows], "holidays": [...rows], "meta": {...}} on stdout; the Node wrapper
scripts/refresh/time-holidays.mjs writes the dataset files. Run it through `npm run refresh:time`.

- Time zones come from the IANA tz database (public domain), read from the pinned `tzdata`
  package rather than the machine's own copy, so every run uses the same release.
- Public holidays come from the `holidays` package (MIT). The holiday facts are national;
  regional (state, province, canton...) calendars are in "subdivisions", stored as differences
  from the national calendar (see subdivisions_for). Holidays that follow a lunar calendar are marked "(estimated)" by the package
  and stay marked on the site.
- Business-day calendars ("calendar" in the output): one row per day that differs from the
  normal week (holiday, observed substitute day, bridge day off from a weekend swap, make-up
  workday) for last year to two years ahead, plus working-day counts and make-up workday
  lists as observation rows. Every library row has status "predicted": it comes from rules,
  not from that year's official notice. Official notices (datasets/cn-state-council-holidays)
  override these rows at build time (src/lib/calendars.js).
- Other governments' lists are in datasets/official-holiday-notices/notices.json. Its corrections
  are applied here, so holiday lists, counts and calendars all agree, and its notices give each
  checked year (and region) the status "announced" or "gazetted".
"""
import json, sys, os, re, zoneinfo
from datetime import datetime, timedelta, timezone, date

zoneinfo.reset_tzpath([])  # use the tzdata package only
import tzdata, holidays  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
entities = json.load(open(os.path.join(ROOT, 'data', 'entities.json')))
YEARS = [int(y) for y in sys.argv[1:]] or [datetime.now(timezone.utc).year, datetime.now(timezone.utc).year + 1]
TZ_YEAR = YEARS[0]
TZ_VERSION = open(os.path.join(os.path.dirname(tzdata.__file__), 'zones')).read() and getattr(tzdata, 'IANA_VERSION', tzdata.__version__)
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']


def long_date(d):
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def fmt_offset(td):
    m = int(td.total_seconds() // 60)
    sign = '+' if m >= 0 else '−'
    m = abs(m)
    return f"UTC{sign}{m // 60:02d}:{m % 60:02d}"


# zone.tab: country code -> zones (with the tz project's own comment, e.g. "most of Spain").
zones_by_cc = {}
for line in open(os.path.join(os.path.dirname(tzdata.__file__), 'zoneinfo', 'zone.tab'), encoding='utf-8'):
    if line.startswith('#') or not line.strip():
        continue
    parts = line.rstrip('\n').split('\t')
    zones_by_cc.setdefault(parts[0], []).append({'zone': parts[2], 'comment': parts[3] if len(parts) > 3 else ''})


def zone_facts(name, start):
    """Standard offset, and DST clock changes (local dates) in the 12 months from `start`."""
    z = zoneinfo.ZoneInfo(name)
    t = datetime(start.year, start.month, start.day, tzinfo=timezone.utc)
    end = t + timedelta(days=366)
    prev = t.astimezone(z).utcoffset()
    offsets = {prev}
    std = None
    changes = []
    while t < end:
        lt = t.astimezone(z)
        off = lt.utcoffset()
        if not lt.dst():
            std = off
        if off != prev:
            changes.append({'date': lt.date(), 'forward': off > prev, 'by': abs(off - prev)})
            prev = off
        offsets.add(off)
        t += timedelta(hours=1)
    if std is None:  # on summer time all year (rare): fall back to the January offset
        std = t.astimezone(z).utcoffset()
    if name == 'Europe/Dublin' and changes:
        # Irish law calls summer time "standard" and the tz database follows it (negative DST),
        # which gave "UTC+01:00, UTC+01:00 in summer". Report winter time, as for every other zone.
        std = min(offsets)
    return {'std': std, 'offsets': offsets, 'changes': changes}


# The zone that holds the capital, where its city name differs from the capital's name.
CAPITAL_ZONE = {
    'australia': 'Australia/Sydney', 'brazil': 'America/Sao_Paulo', 'canada': 'America/Toronto',
    'micronesia': 'Pacific/Pohnpei', 'ukraine': 'Europe/Kyiv', 'west-bank': 'Asia/Hebron', 'gaza-strip': 'Asia/Gaza',
    'uzbekistan': 'Asia/Tashkent', 'kazakhstan': 'Asia/Almaty',
}
# Zones the tz database lists under a country code but that do not keep that country's
# official time: Crimea follows Moscow time under Russian occupation; Ukraine's official
# time is Kyiv's. Listed on the zone line, left out of the count and offset range.
NOT_OFFICIAL = {'ukraine': {'Europe/Simferopol'}}


# Countries whose nationwide list is not what people mean by "public holidays": use the
# region most people live in, and say so on the page.
SUBDIV = {'GB': ('ENG', 'Holidays in England and Wales. Scotland and Northern Ireland have some different bank holidays.')}
LUNAR = ('eid', 'islamic', 'hijri', 'ashura', 'prophet', 'mawlid', 'arafah', 'isra', 'diwali', 'deepavali', 'holi', 'lunar', 'chinese new year',
         'vesak', 'buddha', 'shivaratri', 'navami', 'janmashtami', 'dussehra', 'durga', 'ramadan', 'tet', 'seollal', 'chuseok', 'mid-autumn', 'dragon boat', 'qingming', 'nowruz')
LUNAR_RE = re.compile(r'\b(' + '|'.join(re.escape(w) for w in LUNAR) + r')\b', re.I)


def name_key(s):
    return ''.join(ch for ch in s.lower() if ch.isalnum())


CAL_YEARS = list(range(YEARS[0] - 1, YEARS[0] + 3))
SUBST_RE = re.compile(r'^Day off \(substituted from (\d\d)/(\d\d)/(\d{4})\)$')
OBSERVED_RE = re.compile(r'\(observed\)|substitute holiday|alternative holiday|in lieu', re.I)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


OFFICIAL_SRC = 'official-holiday-notices'
OFFICIAL = json.load(open(os.path.join(ROOT, 'datasets', OFFICIAL_SRC, 'notices.json'), encoding='utf-8'))


def corrections_for(cc, region):
    """Corrections that apply to a country's national calendar (region None) or to one region."""
    for c in OFFICIAL['corrections']:
        if c['iso2'] != cc:
            continue
        if region in c.get('regions', []) or (c.get('national') and (region is None or (c.get('except_regions') != 'all' and region not in c.get('except_regions', [])))):
            yield c


def correct(cc, region, days):
    """Apply the official corrections to calendar day rows. A corrected row names the notice as its source."""
    for c in corrections_for(cc, region):
        years = set(c['years'])
        in_years = lambda r: int(r['date'][:4]) in years
        gone = set(c['remove'])
        missing = gone - {r['date'] for r in days}
        if missing and years & set(CAL_YEARS):
            raise SystemExit(f"{cc} {region or 'national'}: correction removes {sorted(missing)}, which the library no longer lists. Update {OFFICIAL_SRC}/notices.json.")
        days = [r for r in days if r['date'] not in gone and not (in_years(r) and r.get('name') in c.get('remove_names', []))]
        tag = {'source_id': OFFICIAL_SRC, 'license_id': 'facts-cited', 'url': c['source']['url']}
        out = []
        for r in days:
            new = c.get('rename', {}).get(r.get('name')) if in_years(r) else None
            out.append({**{k: v for k, v in r.items() if k != 'local_name'}, 'name': new, 'holiday_id': f"{cc.lower()}-{slug(new)}", **tag} if new else r)
        days = out
        for a in c['add']:
            if int(a['date'][:4]) not in CAL_YEARS or any(r['date'] == a['date'] and r.get('name') == a['name'] for r in days):
                continue
            base = re.sub(r'\s*\(observed\)', '', a['name'])
            days.append({'date': a['date'], 'kind': a['kind'], 'name': a['name'], 'holiday_id': f"{cc.lower()}-{slug(base)}",
                         **({'local_name': a['local_name']} if a.get('local_name') else {}), **tag})
    return sorted(days, key=lambda r: (r['date'], r['kind']))


def notice_for(eid, year, region=None):
    """The official notice that covers a year's national calendar, or one region of it."""
    for n in OFFICIAL['notices']:
        if n['entity_id'] != eid or n['year'] != year:
            continue
        if region is None:
            if n['national']:
                return n
        elif region not in n.get('except_regions', []) and (n['regions'] == 'all' or region in n['regions']):
            return n
    return None


NOTICE_KEYS = ('status', 'title', 'title_en', 'number', 'publisher', 'published', 'url', 'checked', 'note')
notice_json = lambda n: {k: n[k] for k in NOTICE_KEYS if n.get(k)}


def calendar_for(cc, kw):
    """Day rows for CAL_YEARS: holiday, observed, bridge (day off from a weekend swap), makeup_workday."""
    try:
        en = holidays.country_holidays(cc, years=CAL_YEARS, language='en_US', **kw)
    except (NotImplementedError, KeyError):
        en = holidays.country_holidays(cc, years=CAL_YEARS, **kw)
    local = holidays.country_holidays(cc, years=CAL_YEARS, **kw)
    days = []
    for d in sorted(en.keys()):
        names = en.get_list(d)
        lnames = local.get_list(d)
        for i, n in enumerate(names):
            ln = lnames[i] if i < len(lnames) and lnames[i] != n else None
            m = SUBST_RE.match(n)
            row = {'date': d.isoformat()}
            if m:
                row.update(kind='bridge', name='Day off (weekend swap)', observes=f"{m.group(3)}-{m.group(1)}-{m.group(2)}")
            elif OBSERVED_RE.search(n):
                base = re.sub(r'\s*\(observed\)', '', n).strip()
                row.update(kind='observed', name=n, holiday_id=f"{cc.lower()}-{slug(base)}")
            else:
                row.update(kind='holiday', name=n, holiday_id=f"{cc.lower()}-{slug(re.sub(r' [(]estimated[)]', '', n))}")
            if ln:
                row['local_name'] = ln
            days.append(row)
    swaps = {r['observes']: r['date'] for r in days if r['kind'] == 'bridge'}
    for d in sorted(getattr(en, 'weekend_workdays', set()) or set()):
        if d.year in CAL_YEARS:
            row = {'date': d.isoformat(), 'kind': 'makeup_workday', 'name': 'Make-up working day'}
            if d.isoformat() in swaps:
                row['observes'] = swaps[d.isoformat()]
            days.append(row)
    region = kw.get('subdiv')
    if region and cc in SUBDIV and region == SUBDIV[cc][0]:
        region = None
    for rule in OFFICIAL['region_rules']:
        if rule['iso2'] == cc and region in rule['copy']:
            _, other = calendar_for(cc, {'subdiv': rule['copy'][region]})
            have = {DAY_KEY(r) for r in days}
            days += [r for r in other if (r.get('name') or '').endswith(rule['names_ending']) and DAY_KEY(r) not in have]
    return sorted(en.weekend), correct(cc, region, days)


def weekend_of(h, year):
    """Python weekday numbers of the weekend in `year` (some places change it, or differ by region)."""
    fn = getattr(h, '_get_weekend', None)
    if fn:
        try:
            return sorted(fn(date(year, 7, 1)))
        except Exception:  # noqa: BLE001
            pass
    return sorted(h.weekend)


ISO_SUB_RE = re.compile(r'^[A-Z0-9]{1,3}$')
DAY_KEY = lambda r: (r['date'], r['kind'], r.get('name'))


def subdivisions_for(eid, cc, national_kw, national_weekend, national_days):
    """Every region python-holidays knows for this country, stored as differences from the
    national calendar: `add` (days off or make-up days only there), `remove` (national rows that
    do not apply there) and `weekend` when it differs. Deprecated codes are left out."""
    try:
        cls = holidays.country_holidays(cc)
    except (NotImplementedError, KeyError):
        return []
    codes = list(getattr(cls, 'subdivisions', ()) or ())
    old = set(getattr(cls, '_deprecated_subdivisions', ()) or ())
    aliases = cls.get_subdivision_aliases() if hasattr(cls, 'get_subdivision_aliases') else {}
    base = national_kw.get('subdiv')
    nat = {DAY_KEY(r): r for r in national_days}
    out = []
    for code in codes:
        if code in old or code == base:
            continue
        try:
            wk, days = calendar_for(cc, {'subdiv': code})
            h = holidays.country_holidays(cc, subdiv=code, years=YEARS[0])
            wk = weekend_of(h, YEARS[0])
        except Exception as ex:  # noqa: BLE001
            print(f'{cc}-{code}: {ex}', file=sys.stderr)
            continue
        mine = {DAY_KEY(r): r for r in days}
        add = [r for k, r in mine.items() if k not in nat]
        remove = [{'date': r['date'], 'kind': r['kind'], 'name': r.get('name')} for k, r in nat.items() if k not in mine]
        names = aliases.get(code) or []
        row = {'code': code, 'name': names[0] if names else code}
        if len(names) > 1:
            row['other_names'] = names[1:]
        if ISO_SUB_RE.match(code):
            row['iso_3166_2'] = f'{cc}-{code}'
        if wk != national_weekend:
            row['weekend'] = [i + 1 for i in wk]
        confirmed = {str(y): notice_json(n) for y in CAL_YEARS if (n := notice_for(eid, y, code))}
        if confirmed:
            row['confirmed_years'] = confirmed
        row['add'] = sorted(add, key=lambda r: (r['date'], r['kind']))
        row['remove'] = sorted(remove, key=lambda r: (r['date'], r['kind']))
        out.append(row)
    return out


def working_days(year, weekend, days):
    """Working days in a year: weekdays outside the weekend, minus days off, plus make-up workdays."""
    off = {r['date'] for r in days if r['kind'] in ('holiday', 'observed', 'bridge')}
    work = {r['date'] for r in days if r['kind'] == 'makeup_workday'}
    n, d = 0, date(year, 1, 1)
    while d.year == year:
        iso = d.isoformat()
        if iso in work or (d.weekday() not in weekend and iso not in off):
            n += 1
        d += timedelta(days=1)
    return n


tz_rows, hol_rows, official_rows, calendars, subdivisions = [], [], [], {}, {}
retrieved = os.environ.get('RETRIEVED_AT') or datetime.now(timezone.utc).date().isoformat()
START = date.fromisoformat(retrieved)
supported = holidays.list_supported_countries()

for e in entities:
    cc = e.get('iso2')
    if not cc or e['kind'] in ('ocean', 'world', 'other') or e['id'] == 'antarctica':
        continue
    eid = e['id']
    zones = zones_by_cc.get(cc, [])
    if zones:
        facts = [(z, zone_facts(z['zone'], START)) for z in zones]
        # The capital's zone first, so "local time" means the capital's time.
        cap = name_key((e.get('capital') or '').split(';')[0].split(',')[0].split('(')[0])
        want = CAPITAL_ZONE.get(eid)
        facts.sort(key=lambda zf: 0 if zf[0]['zone'] == want or (not want and cap and name_key(zf[0]['zone'].split('/')[-1]) == cap) else 1)
        skip = NOT_OFFICIAL.get(eid, set())
        std_offsets = sorted({f['std'] for z, f in facts if z['zone'] not in skip})
        n = len(std_offsets)
        base = {'entity_id': eid, 'period': str(TZ_YEAR), 'as_of': retrieved, 'source_id': 'iana-tz',
                'license_id': 'public-domain-iana-tz', 'method': 'derived', 'retrieved_at': retrieved,
                'release': f"IANA tz database {TZ_VERSION}", 'url': 'https://www.iana.org/time-zones'}
        zlist = []
        for z, f in facts:
            label = z['zone'].replace('_', ' ')
            extra = f" ({z['comment']})" if z['comment'] and len(zones) > 1 else ''
            if z['zone'] in skip:
                extra += ', not counted: follows Moscow time under Russian occupation'
            dst = f", {fmt_offset(max(f['offsets']))} in summer" if f['changes'] else ''
            zlist.append(f"{label}{extra}: {fmt_offset(f['std'])}{dst}")
        tz_rows.append({**base, 'field_key': 'travel.time_zones', 'value': {'list': zlist}, 'value_num': None, 'unit': None,
                        'note': 'IANA tz zones for this ISO country code, capital first. Standard time, with summer time where clocks change.',
                        })
        tz_rows.append({**base, 'field_key': 'travel.capital_time_zone', 'value': {'text': facts[0][0]['zone']}, 'value_num': None, 'unit': None,
                        'note': 'IANA time zone name for the capital (or the main populated area), for software and calendars.'})
        tz_rows.append({**base, 'field_key': 'travel.time_zone_count', 'value': n, 'value_num': n, 'unit': 'time zones',
                        'note': 'Distinct standard UTC offsets in use across the IANA zones for this country code. Overseas territories with their own country code are counted on their own pages.'})
        if n == 1:
            off = std_offsets[0]
            tz_rows.append({**base, 'field_key': 'travel.utc_offset', 'value': {'text': fmt_offset(off)},
                            'value_num': round(off.total_seconds() / 3600, 2), 'unit': 'hours from UTC', 'note': 'Standard time (not summer time).'})
        else:
            tz_rows.append({**base, 'field_key': 'travel.utc_offset', 'value': {'text': f"{fmt_offset(std_offsets[0])} to {fmt_offset(std_offsets[-1])}"},
                            'value_num': None, 'unit': None, 'note': f'Standard time across {n} time zones.'})
        facts_off = [(z, f) for z, f in facts if z['zone'] not in skip]
        observing = [(z, f) for z, f in facts_off if f['changes']]
        if not observing:
            text = "No. Clocks stay on standard time all year."
            dst_val = {'text': text}
        else:
            z, f = observing[0]
            fwd = next((c for c in f['changes'] if c['forward']), None)
            back = next((c for c in f['changes'] if not c['forward']), None)
            hrs = lambda c: '30 minutes' if c['by'] == timedelta(minutes=30) else ('1 hour' if c['by'] == timedelta(hours=1) else f"{c['by'].total_seconds() / 3600:g} hours")
            bits = []
            if fwd: bits.append((fwd['date'], f"go forward {hrs(fwd)} on {long_date(fwd['date'])}"))
            if back: bits.append((back['date'], f"go back {hrs(back)} on {long_date(back['date'])}"))
            bits = [b for _, b in sorted(bits)]
            where = '' if len(observing) == len(facts_off) else f" in parts of the country (including {z['zone'].replace('_', ' ')}{': ' + z['comment'] if z['comment'] else ''})"
            text = f"Yes{where}. Clocks next {' and '.join(bits)}."
            dst_val = {'text': text}
        tz_rows.append({**base, 'field_key': 'travel.daylight_saving', 'value': dst_val, 'value_num': None, 'unit': None, 'note': None})

    if cc in supported:
        wk = sorted(holidays.country_holidays(cc, years=YEARS[0]).weekend)
        if wk:
            names = [DAYS[i] for i in wk]
            hol_rows.append({'entity_id': eid, 'period': str(YEARS[0]), 'as_of': retrieved, 'source_id': 'public-holidays', 'license_id': 'mit',
                             'method': 'derived', 'retrieved_at': retrieved, 'release': f"python-holidays {holidays.__version__}",
                             'url': 'https://github.com/vacanza/holidays', 'field_key': 'travel.weekend_days',
                             'value': {'text': ' and '.join(names)}, 'value_num': None, 'unit': None,
                             'note': 'The usual weekly days off for offices and schools. Some regions or sectors differ.'})
        kw = {'subdiv': SUBDIV[cc][0]} if cc in SUBDIV else {}
        weekend, cal_days = calendar_for(cc, kw)
        if cal_days:
            calendars[eid] = {'entity_id': eid, 'iso2': cc, 'subdivision': f"{cc}-{SUBDIV[cc][0]}" if cc in SUBDIV else None,
                              'weekend': [i + 1 for i in weekend], 'years': CAL_YEARS, 'status': 'predicted',
                              'source_id': 'public-holidays', 'license_id': 'mit', 'release': f"python-holidays {holidays.__version__}",
                              'url': 'https://github.com/vacanza/holidays', 'as_of': retrieved,
                              'notices': {str(y): notice_json(n) for y in CAL_YEARS if (n := notice_for(eid, y))}, 'days': cal_days}
            subs = subdivisions_for(eid, cc, kw, weekend, cal_days)
            if subs:
                subdivisions[eid] = {'entity_id': eid, 'iso2': cc, 'national': calendars[eid]['subdivision'], 'years': CAL_YEARS, 'status': 'predicted',
                                     'source_id': 'public-holidays', 'license_id': 'mit', 'release': f"python-holidays {holidays.__version__}",
                                     'url': 'https://github.com/vacanza/holidays', 'as_of': retrieved, 'subdivisions': subs}
        for y in YEARS:
            try:
                h = holidays.country_holidays(cc, years=y, language='en_US', **kw)
            except (NotImplementedError, KeyError):
                h = holidays.country_holidays(cc, years=y, **kw)
            # The holiday list is the library's, with the same corrections as the calendar.
            items = sorted(h.items())
            fixes = [c for c in corrections_for(cc, None) if y in c['years']]
            for c in fixes:
                items = [(d, n) for d, n in items if d.isoformat() not in c['remove']]
                items += [(date.fromisoformat(a['date']), a['name']) for a in c['add'] if a['date'].startswith(str(y))]
            items.sort()
            if not items:
                continue
            by_date = {}
            for d, n in items:
                by_date.setdefault(d, []).append(n)
            lst = [f"{d.day} {MONTHS[d.month - 1]} ({DAYS[d.weekday()]}): {'; '.join(ns)}" for d, ns in sorted(by_date.items())]
            lunar = any(LUNAR_RE.search(n) for _, n in items)
            counted = {d for d, n in items if 'observed' not in n.lower()}
            n_sub = len(subdivisions.get(eid, {}).get('subdivisions', []))
            regional = f' Regional holidays for {n_sub} states, provinces or regions are on the holiday page and in the business-day API.' if n_sub else ''
            notes = [SUBDIV[cc][1] + regional] if cc in SUBDIV else [('National public holidays only.' + regional) if regional else 'National public holidays only; regional holidays are not included.']
            if lunar:
                notes.append('Holidays that follow a lunar calendar are calculated in advance and can move by a day when the government announces them.')
            notice = notice_for(eid, y)
            if notice:
                ref = f"{notice['publisher']}: {notice['title_en']}" + (f" ({notice['number']})" if notice.get('number') else '')
                notes.append(f"Checked against the official list ({ref}).")
                if notice.get('note'):
                    notes.append(notice['note'])
                official_rows.append({'entity_id': eid, 'period': str(y), 'as_of': notice['checked'], 'source_id': OFFICIAL_SRC, 'license_id': 'facts-cited',
                                      'method': 'reported', 'retrieved_at': notice['checked'], 'release': ref, 'url': notice['url'],
                                      'field_key': 'travel.calendar_status', 'value': {'text': f"Confirmed by {ref}"}, 'value_num': None, 'unit': None, 'note': None})
            if fixes:
                notes.append('Dates the library had wrong were corrected: ' + ' '.join(c['reason'] for c in fixes))
            base = {'entity_id': eid, 'period': str(y), 'as_of': retrieved, 'source_id': 'public-holidays', 'license_id': 'mit',
                    'method': 'derived', 'retrieved_at': retrieved, 'release': f"python-holidays {holidays.__version__}",
                    'url': 'https://github.com/vacanza/holidays'}
            hol_rows.append({**base, 'field_key': 'travel.public_holidays', 'value': {'list': lst, 'ordered': True}, 'value_num': None, 'unit': None,
                             'note': ' '.join(notes),
                             })
            hol_rows.append({**base, 'field_key': 'travel.public_holiday_count', 'value': len(counted), 'value_num': len(counted), 'unit': 'days',
                             'note': 'Dates in the year that are public holidays. Two holidays on one date count once; substitute days for holidays that fall on a weekend are not counted.'})
            if cal_days:
                wd = working_days(y, weekend, cal_days)
                hol_rows.append({**base, 'field_key': 'travel.working_days_count', 'value': wd, 'value_num': wd, 'unit': 'days',
                                 'note': 'Weekdays outside the usual weekend, minus public holidays, observed substitute days and swapped days off, plus make-up working days. ' + ('The dates match the official list for the year.' if notice else 'Predicted from holiday rules; official notices can change it.')})
                mk = [r['date'] for r in cal_days if r['kind'] == 'makeup_workday' and r['date'].startswith(str(y))]
                if mk:
                    lst = [f"{int(x[8:])} {MONTHS[int(x[5:7]) - 1]} ({DAYS[date.fromisoformat(x).weekday()]})" for x in mk]
                    hol_rows.append({**base, 'field_key': 'travel.makeup_workdays', 'value': {'list': lst, 'ordered': True}, 'value_num': len(mk), 'unit': 'days',
                                     'note': 'Weekend days that are working days, to make up for a weekday given off next to a holiday.'})

json.dump({'tz': tz_rows, 'holidays': hol_rows, 'official': official_rows, 'calendars': calendars, 'subdivisions': subdivisions, 'meta': {'tz_version': TZ_VERSION, 'holidays_version': holidays.__version__, 'years': YEARS}},
          sys.stdout, default=str, ensure_ascii=False)
