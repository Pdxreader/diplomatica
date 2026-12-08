#!/usr/bin/env python3
"""Time zones, daylight saving and public holidays for every country, as observation rows.

Prints JSON {"tz": [...rows], "holidays": [...rows], "meta": {...}} on stdout; the Node wrapper
scripts/refresh/time-holidays.mjs writes the dataset files. Run it through `npm run refresh:time`.

- Time zones come from the IANA tz database (public domain), read from the pinned `tzdata`
  package rather than the machine's own copy, so every run uses the same release.
- Public holidays come from the `holidays` package (MIT). National public holidays only, no
  regional ones; holidays that follow a lunar calendar are marked "(estimated)" by the package
  and stay marked on the site.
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


tz_rows, hol_rows = [], []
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
        for y in YEARS:
            kw = {'subdiv': SUBDIV[cc][0]} if cc in SUBDIV else {}
            try:
                h = holidays.country_holidays(cc, years=y, language='en_US', **kw)
            except (NotImplementedError, KeyError):
                h = holidays.country_holidays(cc, years=y, **kw)
            items = sorted(h.items())
            if not items:
                continue
            by_date = {}
            for d, n in items:
                by_date.setdefault(d, []).append(n)
            lst = [f"{d.day} {MONTHS[d.month - 1]} ({DAYS[d.weekday()]}): {'; '.join(ns)}" for d, ns in sorted(by_date.items())]
            lunar = any(LUNAR_RE.search(n) for _, n in items)
            counted = {d for d, n in items if 'observed' not in n.lower()}
            notes = [SUBDIV[cc][1]] if cc in SUBDIV else ['National public holidays only; regional holidays are not included.']
            if lunar:
                notes.append('Holidays that follow a lunar calendar are calculated in advance and can move by a day when the government announces them.')
            base = {'entity_id': eid, 'period': str(y), 'as_of': retrieved, 'source_id': 'public-holidays', 'license_id': 'mit',
                    'method': 'derived', 'retrieved_at': retrieved, 'release': f"python-holidays {holidays.__version__}",
                    'url': 'https://github.com/vacanza/holidays'}
            hol_rows.append({**base, 'field_key': 'travel.public_holidays', 'value': {'list': lst, 'ordered': True}, 'value_num': None, 'unit': None,
                             'note': ' '.join(notes),
                             })
            hol_rows.append({**base, 'field_key': 'travel.public_holiday_count', 'value': len(counted), 'value_num': len(counted), 'unit': 'days',
                             'note': 'Dates in the year that are public holidays. Two holidays on one date count once; substitute days for holidays that fall on a weekend are not counted.'})

json.dump({'tz': tz_rows, 'holidays': hol_rows, 'meta': {'tz_version': TZ_VERSION, 'holidays_version': holidays.__version__, 'years': YEARS}},
          sys.stdout, default=str, ensure_ascii=False)
