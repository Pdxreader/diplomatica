// Live clocks for the world clock pages. Any element with data-clock gets the current
// time in its data-zone (an IANA name or "UTC"), formatted by data-show:
//   hms    14:05:09          hm      14:05          date   Thursday, 17 December 2026
//   wdhm   Thu 14:05 (wd: Thursday)        offset  UTC+9          diff   +9:00 against data-ref (default: the browser's zone)
//   iso    2026-12-17T14:05:09Z      unix   1797516309      doy   351      week   51
//   local  the browser's own zone name (data-zone is ignored). Without data-zone, a clock shows the browser's own zone.
// The page's language (<html lang>) picks the format; data-h12 on <html> switches to a 12-hour clock.
const lang = document.documentElement.lang || 'en';
const here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const fmts = new Map();
const fmt = (zone, opts) => {
  const key = `${zone}|${JSON.stringify(opts)}`;
  if (!fmts.has(key)) fmts.set(key, new Intl.DateTimeFormat(lang, { timeZone: zone, ...opts }));
  return fmts.get(key);
};
export function offsetMin(zone, d = new Date()) {
  if (zone === 'UTC') return 0;
  const t = fmt(zone, { timeZoneName: 'longOffset' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value || '';
  const m = t.match(/([+-−])(\d\d):(\d\d)/);
  return m ? (m[1] === '+' ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}
export const offsetText = (mins) => {
  const a = Math.abs(mins), h = Math.floor(a / 60), m = a % 60;
  return `UTC${mins < 0 ? '−' : '+'}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
};
export const diffText = (mins) => {
  const a = Math.abs(mins);
  return `${mins === 0 ? '±' : mins < 0 ? '−' : '+'}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
};
const h12 = () => document.documentElement.hasAttribute('data-h12');
const hour = () => (h12() ? { hour: 'numeric', hour12: true } : { hour: '2-digit', hourCycle: 'h23' });

function isoWeek(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}

function render(el, now) {
  const zone = el.dataset.show === 'local' || !el.dataset.zone ? here : el.dataset.zone;
  let text;
  try {
    switch (el.dataset.show) {
      case 'hm': text = fmt(zone, { ...hour(), minute: '2-digit' }).format(now); break;
      case 'wdhm': text = fmt(zone, { weekday: 'short', ...hour(), minute: '2-digit' }).format(now); break;
      case 'wd': text = fmt(zone, { weekday: 'long' }).format(now); break;
      case 'date': text = fmt(zone, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now); break;
      case 'offset': text = offsetText(offsetMin(zone, now)); break;
      case 'diff': text = diffText(offsetMin(zone, now) - offsetMin(el.dataset.ref || here, now)); break;
      case 'iso': text = now.toISOString().replace(/\.\d{3}Z$/, 'Z'); break;
      case 'unix': text = String(Math.floor(now.getTime() / 1000)); break;
      case 'doy': text = String(Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 1)) / 86400000) + 1); break;
      case 'week': text = String(isoWeek(now)); break;
      case 'local': text = here.replace(/_/g, ' '); break;
      default: text = fmt(zone, { ...hour(), minute: '2-digit', second: '2-digit' }).format(now);
    }
  } catch { text = ''; }
  if (el.textContent !== text) el.textContent = text;
  // Night or day in that place, for styling (06:00 to 18:00 is day).
  if (el.hasAttribute('data-daynight')) {
    const h = Number(fmt(zone, { hour: '2-digit', hourCycle: 'h23' }).format(now));
    el.closest('[data-clock-card]')?.setAttribute('data-night', String(h < 6 || h >= 18));
  }
}

export function tickAll() {
  const now = new Date();
  document.querySelectorAll('[data-clock]').forEach((el) => render(el, now));
}
export function startClocks() {
  tickAll();
  document.querySelectorAll('[data-clock-hide]').forEach((el) => { el.hidden = true; });
  // Line the ticks up with the start of each second.
  setTimeout(() => { tickAll(); setInterval(tickAll, 1000); }, 1000 - (Date.now() % 1000));
}
