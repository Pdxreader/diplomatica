// Diplomatica Factbook MCP server (Model Context Protocol, Streamable HTTP, stateless).
// Read-only tools over the static JSON API in /v1/. Every fact returned carries its
// source, license, period and a citation string, so agents can name where it came from.
//
// Runs as a Cloudflare Pages Function (functions/mcp.js). `loadJson(path)` reads a
// file of the built site, e.g. loadJson('/v1/entities.json'); tests pass one that reads dist/.

export const SERVER_INFO = { name: 'diplomatica-factbook', title: 'Diplomatica Factbook', version: '1.1.0', websiteUrl: 'https://diplomatica.io', icons: [{ src: 'https://diplomatica.io/icon-512.png', mimeType: 'image/png', sizes: ['512x512'] }, { src: 'https://diplomatica.io/favicon.svg', mimeType: 'image/svg+xml', sizes: ['any'] }] };
export const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SITE = 'https://diplomatica.io';

const INSTRUCTIONS = `Diplomatica Factbook: cited facts about 261 countries, territories and oceans, the open successor to the CIA World Factbook (discontinued February 2026).
Start with search_countries to get a country id, then get_country or get_facts. Use list_fields to find field keys (format category.field_name, e.g. people.population, economy.gdp_nominal). recent_changes lists what changed lately (new leaders, travel advisories, data refreshes).
When you use a fact, quote its period (most values are estimates for a given year) and cite it with its "cite" string or link its "url".`;

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export const TOOLS = [
  {
    name: 'search_countries',
    title: 'Search countries',
    description: 'Find countries, territories and oceans by name (in English, Spanish, Chinese, Japanese, Korean, Arabic, French, Portuguese or German), ISO code or region. Returns ids to use with the other tools, plus capital and population.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Name, ISO 2 or 3 letter code, or region, e.g. "japan", "DE", "West Africa". Leave empty to list all.' }, limit: { type: 'integer', minimum: 1, maximum: 261, default: 10, description: 'Most places to return (1-261, default 10).' } } },
    annotations: { title: 'Search countries', ...READ_ONLY },
  },
  {
    name: 'get_country',
    title: 'Get a country profile',
    description: 'Facts about one country, grouped by category. Without "categories" it returns a short profile of key facts; pass categories (intro, geography, people, environment, government, economy, energy, communications, transportation, military, space, terrorism, transnational) for everything in them.',
    inputSchema: { type: 'object', required: ['country'], properties: { country: { type: 'string', description: 'Country id, name or ISO code, e.g. "japan", "Japan", "JPN".' }, categories: { type: 'array', items: { type: 'string' }, description: 'Categories to return in full.' } } },
    annotations: { title: 'Get a country profile', ...READ_ONLY },
  },
  {
    name: 'get_facts',
    title: 'Get specific facts',
    description: 'One or more facts (by field key) for one or more countries, each with value, period, source, license and citation. Use it to compare countries.',
    inputSchema: { type: 'object', required: ['countries', 'fields'], properties: { countries: { type: 'array', items: { type: 'string' }, maxItems: 20, description: 'Up to 20 country ids, names or ISO codes, e.g. ["japan", "DE"].' }, fields: { type: 'array', items: { type: 'string' }, maxItems: 20, description: 'Field keys from list_fields, e.g. ["people.population", "government.capital"].' } } },
    annotations: { title: 'Get specific facts', ...READ_ONLY },
  },
  {
    name: 'rank_countries',
    title: 'Rank countries',
    description: 'Rank sovereign states by a numeric field (highest first, or lowest first with order "asc"). Use list_fields with rankable_only to find fields.',
    inputSchema: { type: 'object', required: ['field'], properties: { field: { type: 'string', description: 'Field key, e.g. "people.population".' }, order: { type: 'string', enum: ['desc', 'asc'], default: 'desc', description: '"desc" for highest first (default), "asc" for lowest first.' }, limit: { type: 'integer', minimum: 1, maximum: 200, default: 10, description: 'How many countries to return (1-200, default 10).' } } },
    annotations: { title: 'Rank countries', ...READ_ONLY },
  },
  {
    name: 'list_fields',
    title: 'List fields',
    description: 'The field catalog: keys, labels, units and categories. Filter by category, by words in the label, or to rankable (numeric) fields.',
    inputSchema: { type: 'object', properties: { category: { type: 'string', description: 'Only fields in this category, e.g. "economy" or "people".' }, query: { type: 'string', description: 'Words to match in the label or key, e.g. "gdp".' }, rankable_only: { type: 'boolean', default: false, description: 'true to return only numeric fields that rank_countries can use.' } } },
    annotations: { title: 'List fields', ...READ_ONLY },
  },
  {
    name: 'recent_changes',
    title: 'Recent changes (World Monitor)',
    description: 'What changed recently in the country data, newest first: changes of head of state or government, US and UK travel advisory changes, sanctions updates, new sources and data refreshes. Each event lists the changes behind it with both values, periods, sources and licenses. Filter by country or event type.',
    inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'Only events for this country (id, name or ISO code). Data refreshes that include it count.' }, type: { type: 'string', enum: ['leader', 'advisory', 'sanctions', 'source', 'update'], description: 'Only this kind of event.' }, limit: { type: 'integer', minimum: 1, maximum: 50, default: 10, description: 'Most events to return (1-50, default 10).' } } },
    annotations: { title: 'Recent changes', ...READ_ONLY },
  },
];

const KEY_FIELDS = ['intro.background', 'government.capital', 'government.country_name', 'government.government_type', 'government.executive_branch', 'people.population', 'geography.area', 'people.languages', 'people.religions', 'government.leaders', 'economy.gdp_nominal', 'economy.gdp_ppp', 'economy.gdp_per_capita_ppp', 'economy.gdp_growth_real', 'economy.exchange_rates', 'geography.location', 'geography.land_boundaries', 'derived.population_density'];

class ToolError extends Error {}

// Letters of every script count, so names in Japanese, Arabic or Korean match too.
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// A fact in the compact shape agents need.
function slim(f, rank) {
  const out = { field: f.field, label: f.label, value: f.value };
  if (f.value_num != null) out.value_num = f.value_num;
  if (f.unit) out.unit = f.unit;
  if (f.period) out.period = f.period;
  if (rank) out.rank = rank;
  out.source = f.source?.name ?? f.source?.id;
  out.license = f.license?.name ?? f.license?.id;
  out.cite = f.cite;
  out.url = f.url;
  return out;
}

export function createServer(loadJson) {
  const cache = new Map();
  const get = (p) => { if (!cache.has(p)) cache.set(p, loadJson(p)); return cache.get(p); };
  const entities = async () => (await get('/v1/entities.json')).data;
  const fields = async () => (await get('/v1/fields.json')).data;

  async function findEntity(q) {
    const list = await entities();
    const n = norm(q);
    // Names in other languages ("日本", "Alemania", "ألمانيا") match too.
    const local = (e) => Object.values(e.names ?? {}).map(norm);
    const hit = list.find((e) => e.id === q || norm(e.id) === n || norm(e.name) === n || (e.iso3 && e.iso3.toLowerCase() === n) || (e.iso2 && e.iso2.toLowerCase() === n))
      ?? (n ? list.find((e) => local(e).includes(n)) : undefined)
      ?? list.find((e) => norm(e.name).startsWith(n));
    if (!hit) throw new ToolError(`No country matches "${q}". Use search_countries to find its id.`);
    return hit;
  }
  async function findField(q) {
    const list = await fields();
    const f = list.find((x) => x.key === q || (x.aliases ?? []).includes(q)) ?? list.find((x) => norm(x.label) === norm(q));
    if (!f) throw new ToolError(`No field "${q}". Use list_fields to find field keys.`);
    if (f.tier === 'premium') throw new ToolError(`Field "${q}" is not in the free API.`);
    return f;
  }
  async function entityFacts(id) {
    const body = await get(`/v1/entities/${id}.json`);
    return { body, all: Object.values(body.facts).flat() };
  }

  const tools = {
    async search_countries({ query = '', limit = 10 }) {
      const n = norm(query);
      const list = await entities();
      const score = (e) => {
        if (!n) return 1;
        const name = norm(e.name);
        const local = Object.values(e.names ?? {}).map(norm);
        if (name === n || e.id === n || e.iso3?.toLowerCase() === n || e.iso2?.toLowerCase() === n || local.includes(n)) return 4;
        if (name.startsWith(n) || local.some((x) => x.startsWith(n))) return 3;
        if (name.includes(n)) return 2;
        if (norm(e.region).includes(n) || norm(e.capital).includes(n)) return 1;
        return 0;
      };
      const hits = list.map((e) => [score(e), e]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, Math.min(limit, 261)).map(([, e]) => e);
      return { count: hits.length, results: hits.map(({ api, names, ...e }) => e) };
    },
    async get_country({ country, categories }) {
      const e = await findEntity(country);
      const { body, all } = await entityFacts(e.id);
      let facts;
      if (categories?.length) {
        facts = Object.fromEntries(categories.map((c) => [c, (body.facts[c] ?? []).map((f) => slim(f))]));
      } else {
        const byKey = new Map(all.map((f) => [f.field, f]));
        facts = KEY_FIELDS.map((k) => byKey.get(k)).filter(Boolean).map((f) => slim(f));
      }
      return { country: { id: e.id, name: e.name, kind: e.kind, region: e.region, iso3: e.iso3 }, url: body.url, facts, more: categories?.length ? undefined : 'Pass "categories" for full sections, or use get_facts for specific fields.' };
    },
    async get_facts({ countries = [], fields: keys = [] }) {
      if (!countries.length || !keys.length) throw new ToolError('Give at least one country and one field.');
      const fs = await Promise.all(keys.slice(0, 20).map(findField));
      const results = [];
      for (const c of countries.slice(0, 20)) {
        const e = await findEntity(c);
        const { all } = await entityFacts(e.id);
        const byKey = new Map(all.map((f) => [f.field, f]));
        results.push({ country: e.name, id: e.id, facts: fs.map((f) => (byKey.has(f.key) ? slim(byKey.get(f.key)) : { field: f.key, label: f.label, value: null, note: 'No value for this country.' })) });
      }
      return { results };
    },
    async rank_countries({ field, order = 'desc', limit = 10 }) {
      const f = await findField(field);
      if (!f.rankable) throw new ToolError(`Field "${f.key}" is not numeric, so it cannot be ranked. Use list_fields with rankable_only.`);
      const r = await get(`/v1/fields/${f.key}/ranking.json`);
      const rows = order === 'asc' ? [...r.data].reverse() : r.data;
      return { field: f.key, label: f.label, unit: f.unit, scope: r.scope, of: r.count, order, url: `${SITE}/rank/${f.key}/`, results: rows.slice(0, Math.min(limit, 200)).map((x) => ({ country: x.entity, ...slim(x, x.rank) })) };
    },
    async recent_changes({ country, type, limit = 10 }) {
      const m = await get('/v1/monitor.json');
      const e = country ? await findEntity(country) : null;
      const list = m.data.filter((ev) => (!type || ev.type === type) && (!e || ev.entity?.id === e.id || ev.changes.some((c) => c.entity === e.id)));
      const pick = (ev) => {
        const changes = e ? ev.changes.filter((c) => c.entity === e.id) : ev.changes.slice(0, 5);
        return {
          date: ev.date, type: ev.type, title: ev.title, summary: ev.summary, places: ev.places, changes_total: ev.changes_total,
          changes: changes.map((c) => ({ country: c.name, field: c.field, label: c.label, previous: { value: c.previous.value, period: c.previous.period, source: c.previous.source.name, license: c.previous.license.name ?? c.previous.license.id }, current: { value: c.current.value, period: c.current.period, source: c.current.source.name, license: c.current.license.name ?? c.current.license.id }, url: c.url })),
          url: ev.url, cite: ev.cite,
        };
      };
      return { since: m.since, page: m.pages.main, rss: m.feeds.rss, count: list.length, results: list.slice(0, Math.min(limit, 50)).map(pick) };
    },
    async list_fields({ category, query, rankable_only = false }) {
      const n = norm(query);
      const list = (await fields()).filter((f) => f.tier !== 'premium' && (!category || f.category === category) && (!rankable_only || f.rankable) && (!n || norm(`${f.label} ${f.key}`).includes(n)));
      return { count: list.length, fields: list.map((f) => ({ key: f.key, label: f.label, category: f.category, unit: f.unit, rankable: f.rankable })) };
    },
  };

  async function handle(msg) {
    const { id, method, params = {} } = msg;
    const ok = (result) => ({ jsonrpc: '2.0', id, result });
    const fail = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
    if (msg?.jsonrpc !== '2.0' || typeof method !== 'string') return fail(-32600, 'Invalid request');
    if (id === undefined) return null; // notification: nothing to answer
    switch (method) {
      case 'initialize': {
        const v = PROTOCOL_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOL_VERSIONS[0];
        return ok({ protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS });
      }
      case 'ping': return ok({});
      case 'tools/list': return ok({ tools: TOOLS });
      case 'tools/call': {
        const fn = tools[params.name];
        if (!fn) return fail(-32602, `Unknown tool: ${params.name}`);
        try {
          const data = await fn(params.arguments ?? {});
          return ok({ content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError: false });
        } catch (err) {
          if (err instanceof ToolError) return ok({ content: [{ type: 'text', text: err.message }], isError: true });
          return ok({ content: [{ type: 'text', text: 'The Diplomatica data could not be read. Try again shortly.' }], isError: true });
        }
      }
      case 'resources/list': return ok({ resources: [] });
      case 'prompts/list': return ok({ prompts: [] });
      default: return fail(-32601, `Method not found: ${method}`);
    }
  }

  return { handle, tools };
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};
const json = (body, status = 200) => new Response(body == null ? null : JSON.stringify(body), { status, headers: { ...CORS, ...(body == null ? {} : { 'Content-Type': 'application/json' }) } });

// HTTP entry point: POST JSON-RPC in, JSON out. No sessions, no server-sent events.
export async function handleRequest(request, loadJson) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ name: SERVER_INFO.title, description: 'MCP server (Streamable HTTP). Connect an MCP client to this URL; it accepts JSON-RPC over POST.', docs: `${SITE}/mcp-server/` }), { status: 405, headers: { ...CORS, Allow: 'POST, OPTIONS', 'Content-Type': 'application/json' } });
  }
  let msg;
  try { msg = await request.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  const server = createServer(loadJson);
  if (Array.isArray(msg)) {
    const out = (await Promise.all(msg.map(server.handle))).filter(Boolean);
    return out.length ? json(out) : json(null, 202);
  }
  const out = await server.handle(msg);
  return out ? json(out) : json(null, 202);
}
