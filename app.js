// AI Assembled, temporary site. Reads window.BH from data.js and draws every page.
{
const B = window.BH;
const app = document.getElementById('app');
const nav = document.getElementById('nav');
const seek = document.getElementById('seek');

/* ---------- small helpers ---------- */
const ESC = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
const url = u => /^https?:\/\//.test(u) ? esc(u) : '#sources';
const uniq = a => [...new Set(a)];
const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const date = d => {
  if (!d) return 'Date not recorded';
  const [y, m, day] = d.split('-');
  return m ? `${MON[m - 1].slice(0, 3)} ${day ? `${+day}, ` : ''}${y}` : y;
};
const power = mw => mw >= 1000 ? `${(mw / 1000).toFixed(1).replace(/\.0$/, '')} GW` : `${mw} MW`;
const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------- lookups ---------- */
const T = new Map(B.things.map(t => [t.id, t]));
const SIG = new Map(B.signals.map(s => [s.id, s]));
const isC = id => T.get(id)?.k === 'c';
const name = id => B.names[id] || T.get(id)?.n || id;
const href = id => `#${isC(id) ? 'c' : 't'}-${id}`;
const companies = B.things.filter(t => t.k === 'c').sort((a, b) => a.n.localeCompare(b.n));
const parts = B.things.filter(t => t.k !== 'c');
const from = id => B.links.filter(l => l.f === id);
const to = id => B.links.filter(l => l.t === id);
const NEED = new Set(['depends_on', 'made_from']);
// Every edge runs the way goods move: from the input to the thing that uses it.
const EDGES = [
  ...B.links.filter(l => NEED.has(l.r) && !isC(l.f) && !isC(l.t)).map(l => ({a:l.t, z:l.f, l})),
  ...B.overview.via.map(([a, z]) => ({a, z, l:null})),
];
const makers = id => uniq(to(id).filter(l => l.r === 'makes').map(l => l.f));
const makes = id => uniq(from(id).filter(l => l.r === 'makes').map(l => l.t));
const signalsOn = id => B.signals.filter(s => s.th.includes(id));
const newsOn = id => B.news.filter(n => n.c.includes(id));
const sitesOf = id => B.sites.map(s => ({s, roles:[['ow','Owner'],['rb','Runs it'],['us','Uses it'],['en','Power'],['bu','Builder']]
  .flatMap(([k, r]) => (s[k] || []).filter(x => x[1] === id).map(x => r + (x[2] ? (x[2] === 'likely' ? ' (likely)' : ' (unsure)') : '')))}))
  .filter(x => x.roles.length);
const thesisWho = ['amazon', 'stmicroelectronics'];

/* ---------- areas you can cycle through ---------- */
const AREAS = [
  {id:'all', n:'Whole chain', h:B.headline[0], p:B.headline[1]},
  {id:'chips', n:'Chips and memory', h:'Chips and memory', p:'The processors that do the work and the memory that feeds them. A few factories make nearly all of the leading ones, using machines and materials that few others can make.'},
  {id:'packaging', n:'Packaging and materials', h:'Packaging and materials', p:'A finished chip still has to be joined to its memory and mounted on a base. This is where our signals show the most strain today.'},
  {id:'optics', n:'Optics and networking', h:'Optics and networking', p:'Thousands of chips have to act as one computer. Light carries the data between them, so lasers and the rare wafers they grow on matter.'},
  {id:'servers', n:'Servers and cooling', h:'Servers and cooling', p:'Chips become racks here, with boards, power supplies and liquid cooling. Each rack now draws so much power that air alone can’t cool it.'},
  {id:'power', n:'Power', h:'Power', p:'A data center can go up faster than its electricity can arrive. Transformers and gas turbines are built to order, and new factories take years.'},
  {id:'datacenters', n:'Data centers', h:'Data centers', p:'Where everything above ends up: a building with chips, cooling and a power connection. A gap in any one of them holds up the rest.'},
];
const areaOf = id => AREAS.find(a => a.id === id) || AREAS[0];
// The part each map opens on.
const START = {all:B.lead || 'circuit-board-and-substrate-machines', chips:'hbm', packaging:'package-substrates', optics:'data-center-lasers', servers:'ai-server-racks', power:'power-transformers', datacenters:'data-centers'};
let area = 'all', focus = '';

/* ---------- evidence ---------- */
const TAGS = {q:['q','Quote checked in the source'], h:['h','Headline only, article not read'], u:['u','Background, not checked'], j:['u','Our read']};
const tag = k => `<span class="tag ${TAGS[k][0]}">${TAGS[k][1]}</span>`;
const srcLink = id => { const s = B.src[id]; return s ? `<a href="${url(s.u)}" target="_blank" rel="noopener">${esc(s.p || 'Source')}</a>${s.d ? `<span>${date(s.d)}</span>` : ''}` : ''; };
const proof = l => l && l.q
  ? `<details><summary>See the proof</summary><blockquote><q>${esc(l.q)}</q></blockquote><p class="meta">${srcLink(l.src)} ${tag('q')}</p></details>`
  : `<p class="meta">${tag('u')}</p>`;
const STATE = { being_built: 'Being built', planned: 'Planned', paused: 'Paused', closed: 'Closed' };
const real = f => f.st && !f.s.toLowerCase().includes(STATE[f.st].toLowerCase()) ? `<b>${STATE[f.st]}.</b> ` : '';
const FX = [['capacity', 'How much it can make'], ['plan', 'Plans'], ['customer', 'Who it sells to'], ['supplier', 'Who it buys from'], ['money', 'Money'], ['ownership', 'Who owns it'], ['risk', 'What it says could go wrong'], ['history', 'What happened before'], ['makes', 'More on what it makes']];
const fact = f => `<details><summary>See the proof</summary><blockquote><q>${esc(f.q)}</q></blockquote>${f.en ? `<p class="small">In English: “${esc(f.en)}”</p>` : ''}<p class="meta"><a href="${url(f.u)}" target="_blank" rel="noopener">${esc(f.p)}</a>${f.d ? `<span>${date(f.d)}</span>` : ''} ${tag('q')}</p></details>`;
const chip = (id, cls = '') => `<a class="chip ${isC(id) ? 'co' : ''} ${cls}" href="${href(id)}">${esc(name(id))}</a>`;
const chips = ids => `<div class="chips">${ids.map(i => chip(i)).join('')}</div>`;
const squeezeBox = id => { const q = B.squeeze[id]; return q ? `<div class="squeeze ${q.s === 'short' ? '' : 'ok'}"><b>${esc(q.l)}</b><p>${esc(q.w)}</p><p class="small">${q.s === 'short' ? 'Looks squeezed. This is our read, not a reported fact.' : 'This is our read of the signals.'}</p></div>` : ''; };

const newsRow = n => `<li class="item"><span class="when">${date(n.d)}</span><a class="t" href="${url(n.u)}" target="_blank" rel="noopener">${esc(n.t)}</a>
  <p class="meta">${n.c.map(c => `<a href="${href(c)}">${esc(name(c))}</a>`).join('')}<span>${n.c.some(c => T.get(c).n === n.p || name(c) === n.p) ? 'Company announcement' : esc(n.p)}</span></p></li>`;
const newsList = (ns, none) => ns.length ? `<ul class="rows">${ns.map(newsRow).join('')}</ul><p class="meta" style="margin-top:10px">${tag('h')}</p>` : `<p class="guess">${none}</p>`;
const signalRow = s => `<li class="item"><span class="when">${date(s.d)}</span><h3>${esc(s.h)}</h3>
  <div><p>${esc(s.w)}</p><p class="meta"><span>From ${esc(s.by.replace(/^Unnamed/, 'unnamed'))}</span>${s.th.map(i => `<a href="${href(i)}">${esc(name(i))}</a>`).join('')}</p>
  <details><summary>See the proof, and what was left unsaid</summary>${s.ev.map(([id, q]) => `<blockquote><q>${esc(q)}</q></blockquote><p class="meta">${srcLink(id)}</p>`).join('')}
  ${s.gain ? `<p class="quote"><b>Who gains from saying it.</b> ${esc(s.gain)}</p>` : ''}${s.un ? `<p class="quote"><b>Left unsaid.</b> ${esc(s.un)}</p>` : ''}</details></div></li>`;

const MAXMW = Math.max(...B.sites.map(s => Math.max(s.mx, s.mw)));
const who = a => a.map(([n, id, sure]) => `${id && T.has(id) ? `<a href="${href(id)}">${esc(n)}</a>` : esc(n)}${sure ? ` <span class="dim">(${sure})</span>` : ''}`).join(', ');
const siteRow = (s, roles) => `<li><div class="site r"><div><b>${esc(s.n)}</b><p class="meta"><span>${esc(s.co)}${s.st ? `, ${esc(s.st)}` : ''}</span>${roles ? `<span>${roles.join(', ')}</span>` : ''}${s.ow.length && !roles?.some(r => r.startsWith('Owner')) ? `<span>Owned by ${who(s.ow)}</span>` : ''}${s.rb && !roles?.some(r => r.startsWith('Runs')) ? `<span>Run by ${who(s.rb)}</span>` : ''}</p></div>
  <div><div class="bar" aria-hidden="true"><i style="width:${s.mw / MAXMW * 100}%"></i></div><p class="small">${s.mw ? `${power(s.mw)} running` : 'Nothing running yet'}${s.mx > s.mw ? `, ${power(s.mx)} planned` : ''}</p></div></div>
  <details><summary>Who is involved and how it is going</summary><p class="meta">${s.us.length ? `<span>Used by ${who(s.us)}</span>` : ''}${s.en.length ? `<span>Power from ${who(s.en)}</span>` : ''}${s.bu.length ? `<span>Built by ${who(s.bu)}</span>` : ''}${s.ch ? `<span>Chips${s.pl ? ' planned' : ''}: ${esc(s.ch)}</span>` : ''}</p>
  <ul class="tl">${s.tl.map(([d, mw, t]) => `<li class="${d > B.asof ? 'later' : ''}"><b>${date(d)}</b>${d > B.asof ? ' <span class="dim">(projection)</span>' : ''}<br>${esc(t)}${mw ? ` ${power(mw)}.` : ''}</li>`).join('')}</ul></details></li>`;

/* ---------- the map ---------- */
const nodeState = id => { const q = B.squeeze[id]; return q ? (q.s === 'short' ? 'short' : 'adding') : signalsOn(id).length ? 'news' : ''; };
const node = id => { const q = B.squeeze[id]; return `<button class="node ${nodeState(id)}" data-node="${id}" aria-pressed="false">${esc(name(id))}${q ? `<small>${esc(q.l)}</small>` : ''}</button>`; };

function graph(a) {
  let ids, cols = [], also = [];
  if (a === 'all') {
    ids = [...Object.keys(B.overview.nodes), B.overview.end];
    for (const id of ids) (cols[(B.overview.nodes[id] || 5) - 1] ||= []).push(id);
  } else {
    ids = parts.filter(t => t.b.includes(a)).map(t => t.id);
    if (a === 'datacenters') ids = uniq([...ids, 'ai-server-racks', 'network-switches', 'optical-transceivers', 'chillers', 'power-transformers', 'gas-turbines', 'switchgear', 'fuel-cells', 'enterprise-ssds']).filter(i => T.has(i));
    const linked = () => new Set(EDGES.filter(e => ids.includes(e.a) && ids.includes(e.z)).flatMap(e => [e.a, e.z]));
    // Bring in up to three neighbours from other areas when they connect parts that would sit alone.
    for (let n = 0; n < 3; n++) {
      const on = linked(), gain = {};
      for (const e of EDGES) for (const [x, y] of [[e.a, e.z], [e.z, e.a]])
        if (ids.includes(x) && !on.has(x) && !ids.includes(y)) (gain[y] ||= new Set()).add(x);
      const best = Object.entries(gain).sort((p, q) => q[1].size - p[1].size)[0];
      if (!best) break;
      ids.push(best[0]);
    }
    const on = linked();
    also = ids.filter(i => !on.has(i));
    ids = ids.filter(i => on.has(i));
  }
  const seen = new Set();
  const edges = EDGES.filter(e => ids.includes(e.a) && ids.includes(e.z) && !seen.has(e.a + e.z) && seen.add(e.a + e.z));
  if (a !== 'all') {
    // Each part can sit anywhere between its earliest and latest column. Put it in the emptiest one.
    const asap = {}, tail = {};
    const reach = (memo, id, k, o, path) => memo[id] ??= path.has(id) ? 0 : Math.max(0, ...edges.filter(e => e[k] === id && !path.has(e[o])).map(e => 1 + reach(memo, e[o], k, o, new Set([...path, id]))));
    ids.forEach(i => { reach(asap, i, 'z', 'a', new Set()); reach(tail, i, 'a', 'z', new Set()); });
    const last = Math.max(...Object.values(asap)), put = {};
    const slack = i => last - tail[i] - asap[i];
    cols = Array.from({length:last + 1}, () => []);
    for (const i of [...ids].sort((x, y) => slack(x) - slack(y))) {
      const lo = Math.max(asap[i], ...edges.filter(e => e.z === i && e.a in put).map(e => put[e.a] + 1));
      const hi = Math.min(last - tail[i], ...edges.filter(e => e.a === i && e.z in put).map(e => put[e.z] - 1));
      let best = Math.max(0, Math.min(last, hi));
      for (let c = Math.min(hi, last); c >= lo; c--) if (cols[c].length < cols[best].length) best = c;
      put[i] = best; cols[best].push(i);
    }
    cols = cols.filter(Boolean);
    // Order each column by where its neighbours sit.
    for (let pass = 0; pass < 6; pass++) {
      const pos = {}; cols.forEach(c => c.forEach((id, i) => pos[id] = (i + .5) / c.length));
      cols.forEach(c => { const key = {}; c.forEach(id => { const n = edges.filter(e => e.a === id || e.z === id).map(e => pos[e.a === id ? e.z : e.a]); key[id] = n.reduce((s, x) => s + x, 0) / (n.length || 1); }); c.sort((x, y) => key[x] - key[y]); c.forEach((id, i) => pos[id] = (i + .5) / c.length); });
    }
  }
  return {cols, edges, also};
}
const trace = (edges, id) => {
  const on = new Set([id]), hot = new Set();
  const walk = (x, k, o) => edges.filter(e => e[k] === x && !hot.has(e)).forEach(e => { hot.add(e); on.add(e[o]); walk(e[o], k, o); });
  walk(id, 'a', 'z'); walk(id, 'z', 'a');
  return {on, hot};
};

let G = null;
function wires() {
  const stage = document.getElementById('stage');
  const svg = stage?.querySelector('.wires');
  if (!svg || !G) return;
  const box = stage.getBoundingClientRect(), {on, hot} = focus ? trace(G.edges, focus) : {on:new Set(), hot:new Set()};
  const rect = id => stage.querySelector(`[data-node="${id}"]`).getBoundingClientRect();
  const path = e => {
    const a = rect(e.a), z = rect(e.z), y1 = a.top + a.height / 2 - box.top, y2 = z.top + z.height / 2 - box.top;
    const back = z.left < a.right, x1 = (back ? a.right : a.right) - box.left, x2 = (back ? z.right : z.left) - box.left;
    const m = back ? Math.max(x1, x2) + 22 : (x1 + x2) / 2;
    return `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`;
  };
  const line = (e, c) => `<path class="${c} ${e.l?.q ? '' : 'g'}" d="${path(e)}"/>`;
  svg.innerHTML = G.edges.filter(e => !hot.has(e)).map(e => line(e, '')).join('') + [...hot].map(e => line(e, 'on')).join('') + [...hot].map(e => `<path class="dot" d="${path(e)}"/>`).join('');
  stage.classList.toggle('focus', !!focus);
  document.querySelectorAll('#map [data-node]').forEach(b => { b.classList.toggle('on', on.has(b.dataset.node)); b.setAttribute('aria-pressed', b.dataset.node === focus); });
}
const redraw = new ResizeObserver(() => wires());

function infoPanel(id) {
  const t = T.get(id), ins = uniq(EDGES.filter(e => e.z === id).map(e => e.a)), outs = uniq(EDGES.filter(e => e.a === id).map(e => e.z)), mk = makers(id);
  const row = (h, ids) => ids.length ? `<div><dt>${h}</dt><dd>${chips(ids)}</dd></div>` : '';
  const hard = to(id).find(l => l.h);
  return `<div class="what"><h3>${esc(name(id))}</h3><p>${esc(t.d)}</p>${squeezeBox(id)}</div><dl>${row(T.get(id).k === 'site' ? 'Who runs or builds it' : 'Who makes it', mk.slice(0, 9))}${row('What it needs', ins.slice(0, 8))}${ins.length > 8 ? `<p class="small dim">And ${ins.length - 8} more on its page.</p>` : ''}${row('What it goes into', outs)}
    ${hard ? `<div><dt>How hard is it to replace?</dt><dd>${hard.h === 'very_hard' ? 'Very hard.' : 'Slow.'} ${esc(hard.hw)}</dd></div>` : ''}</dl>
    <a class="btn" href="${href(id)}">Everything on this</a>`;
}
const cycleBar = () => `<div class="cycle"><button class="arrow" data-step="-1" aria-label="Previous area"><svg viewBox="0 0 20 20"><path d="M13 3L6 10l7 7"/></svg></button>
  <div class="tabs" role="group" aria-label="Areas of the industry">${AREAS.map(a => `<button data-area="${a.id}" aria-pressed="${a.id === area}">${a.n}</button>`).join('')}</div>
  <button class="arrow" data-step="1" aria-label="Next area"><svg viewBox="0 0 20 20"><path d="M7 3l7 7-7 7"/></svg></button></div>`;

function mapPage(a) {
  area = areaOf(a).id;
  const A = areaOf(area); G = graph(area);
  const nodes = G.cols.flat();
focus = nodes.find(i => i === START[area]) || nodes[0] || '';
  const all = area === 'all', inA = id => T.get(id).b.includes(area);
  const sig = B.signals.filter(s => all || s.b === area || s.th.some(i => !isC(i) && inA(i))).slice(0, 4);
  const cs = companies.filter(c => all ? c.g : inA(c.id)), set = new Set(cs.map(c => c.id));
  const deals = B.news.filter(n => n.ty === 'deal' && n.c.some(c => set.has(c)) && n.d).slice(0, 5);
  const build = B.news.filter(n => (n.ty === 'build' || n.ty === 'supply') && n.c.some(c => set.has(c)) && n.d).slice(0, 5);
  return `<section class="band blue" id="map"><div class="in">${cycleBar()}
    <div class="maphead"><h1 tabindex="-1">${esc(A.h)}</h1><p>${esc(A.p)}</p></div>
    <div class="work ${G.cols.length > 6 ? 'long' : ''}"><div><div class="stage" id="stage" style="--n:${G.cols.length}"><svg class="wires" aria-hidden="true"></svg>${G.cols.map(c => `<div class="col">${c.map(node).join('')}</div>`).join('')}</div>
    ${G.also.length ? `<div class="also"><span>Also in this area, with no link recorded yet</span>${G.also.map(node).join('')}</div>` : ''}
    <div class="key"><span><i class="a"></i>Looks squeezed (our read)</span><span><i class="b"></i>In our signals</span><span><i></i>No signal yet</span><span><i class="c"></i>Link not checked yet</span></div></div>
    <aside class="info" id="info" aria-live="polite">${focus ? infoPanel(focus) : ''}</aside></div></div></section>
  ${all ? `<section class="band coral"><div class="in grid two"><h2>${esc(B.doubt.title)}</h2><div><p>${esc(B.doubt.text)}</p><p style="margin-top:12px"><b>Our answer.</b> ${esc(B.doubt.answer)}</p></div></div></section>` : ''}
  <section class="band"><div class="in"><div class="head"><h2>${all ? 'Latest signals' : `Signals in ${A.n.toLowerCase()}`}</h2><a class="btn" href="#signals">All signals</a></div>
    ${sig.length ? `<ul class="rows">${sig.map(signalRow).join('')}</ul>` : `<p class="guess">We have no checked signals in this area yet. So far they cover packaging, optics and power. The deals and headlines below are the best view for now.</p>`}</div></section>
  ${area === 'datacenters' ? `<section class="band soft"><div class="in"><div class="head"><h2>The biggest AI sites</h2><a class="btn" href="#data-centers">All ${B.sites.length} sites</a></div><ul class="rows">${B.sites.slice(0, 5).map(s => siteRow(s)).join('')}</ul></div></section>` : ''}
  <section class="band ${area === 'datacenters' ? '' : 'soft'}"><div class="in grid two"><div><div class="head"><h2>Deals</h2><a href="#deals">All deals</a></div>${newsList(deals, 'No dated deals recorded here yet.')}</div>
    <div><div class="head"><h2>Factories and supply</h2><a href="#deals-build">All building news</a></div>${newsList(build, 'No dated building news recorded here yet.')}</div></div></section>
  <section class="band"><div class="in"><div class="head"><h2>${all ? 'Pick a company' : `Companies in ${A.n.toLowerCase()}`}</h2><a class="btn" href="#companies">All companies</a></div>
    ${all ? B.groups.map(g => `<div style="margin-top:20px"><h3 style="margin-bottom:9px">${esc(g)}</h3>${chips(cs.filter(c => c.g === g).map(c => c.id))}</div>`).join('') : dir(cs)}</div></section>
  ${all ? `<section class="band blue"><div class="in"><div class="head"><h2>Where separate stories meet</h2><a class="btn" href="#thesis-stories">Read all ${B.stories.length}</a></div><div class="grid three">${B.stories.slice(0, 3).map(story).join('')}</div></div></section>` : ''}`;
}
const story = s => `<article class="story"><h3>${esc(s.title)}</h3><div class="path">${s.cols.map(c => `<span>${c.map(i => `<a class="chip" style="border-color:#ffffff80" href="${href(i)}">${esc(name(i))}</a>`).join('')}</span>`).join('')}</div><p>${esc(s.text)}</p></article>`;
const dir = cs => `<ul class="dir">${cs.map(c => `<li><a href="#c-${c.id}"><b>${esc(c.n)}</b><span>${esc(c.mk || c.d)}</span></a></li>`).join('')}</ul>`;

/* ---------- companies ---------- */
let cq = '', cg = '';
const companyRows = () => {
  const q = cq.trim().toLowerCase();
  const hit = companies.filter(c => (!cg || (cg === 'other' ? !c.g : c.g === cg)) && (!q || `${c.n} ${c.was || ''} ${c.mk} ${c.hq} ${makes(c.id).map(name).join(' ')}`.toLowerCase().includes(q)));
  if (!hit.length) return `<p class="guess">No company matches that. Try a shorter word, or choose “Every group”.</p>`;
  return [...B.groups, ''].map(g => { const cs = hit.filter(c => (c.g || '') === g); return cs.length ? `<section style="margin-top:34px"><h2 style="margin-bottom:14px">${esc(g || 'Others on the map')}</h2>${dir(cs)}</section>` : ''; }).join('');
};
const companiesPage = () => `<section class="band"><div class="in"><h1 tabindex="-1">Companies</h1><p class="lede">All 100 on the watch list, plus ${companies.filter(c => !c.g).length} more that supply them. Open one to see what it makes, what it leans on, where it is and what it has signed.</p>
  <div class="filters"><label class="grow">Find a company<input id="cq" type="search" placeholder="Name, product or place" value="${esc(cq)}"></label>
  <label>Group<select id="cg"><option value="">Every group</option>${B.groups.map(g => `<option${g === cg ? ' selected' : ''}>${esc(g)}</option>`).join('')}<option value="other"${cg === 'other' ? ' selected' : ''}>Others on the map</option></select></label></div>
  <div id="crows">${companyRows()}</div></div></section>`;

function companyPage(id) {
  const c = T.get(id), mk = makes(id), needs = from(id).filter(l => l.r === 'depends_on');
  const upstream = mk.flatMap(m => EDGES.filter(e => e.z === m).map(e => ({t:e.a, via:m, l:e.l}))).filter(x => !mk.includes(x.t) && !needs.some(n => n.t === x.t));
  const inputs = [...needs.map(l => ({t:l.t, l})), ...uniq(upstream.map(x => x.t)).map(t => upstream.find(x => x.t === t))];
  const rank = x => B.squeeze[x.t]?.s === 'short' ? 0 : B.squeeze[x.t] ? 1 : x.l?.h === 'very_hard' ? 2 : 3;
  inputs.sort((a, b) => rank(a) - rank(b));
  const sup = to(id).filter(l => l.r === 'supplies'), cust = from(id).filter(l => l.r === 'supplies');
  const rivals = uniq(mk.flatMap(makers)).filter(x => x !== id);
  const news = newsOn(id), by = (...t) => news.filter(n => t.includes(n.ty)), sg = signalsOn(id), ss = sitesOf(id);
  const own = B.links.filter(l => ['owns', 'located_at'].includes(l.r) && (l.f === id || l.t === id));
  const inThesis = thesisWho.includes(id), st = B.stories.filter(s => s.cols.flat().some(x => x === id || mk.includes(x)));
  const group = companies.filter(x => (x.g || '') === (c.g || '')), at = group.indexOf(c), prev = group[(at - 1 + group.length) % group.length], next = group[(at + 1) % group.length];
  const bnode = i => `<a class="node ${nodeState(i)}" href="${href(i)}">${esc(name(i))}${B.squeeze[i] ? `<small>${esc(B.squeeze[i].l)}</small>` : ''}</a>`;
  const gaps = [
    !news.length && 'We haven’t found a headline for this company in the sources we may read.',
    !sg.length && 'No checked signal names it yet.',
    !sup.some(l => l.q) && 'We have no quoted source naming one of its suppliers.',
    !news.some(n => n.ty === 'deal') && news.length && 'No deals are recorded yet.',
    'We don’t have its filings or earnings calls yet.',
  ].filter(Boolean);
  const secs = [['makes', 'What it makes'], ['supply', 'Supply'], ['places', 'Places'], ...(c.fx ? [['read', 'What we’ve read']] : []), ['deals-list', 'Deals'], ['building', 'Building and news'], ['reads', 'Signals'], ['gaps', 'What’s missing']];
  const linkRow = (l, other) => `<li class="sup">${`<b><a href="${href(other)}" style="color:inherit">${esc(name(other))}</a></b>`}${l.s ? `<p>${esc(l.s)}</p>` : ''}${proof(l)}</li>`;
  const inputRow = x => { const m = makers(x.t).filter(y => y !== id), h = x.l?.h ? x.l : to(x.t).find(l => l.h); return `<li class="grid two" style="gap:10px 34px"><div class="sup"><b><a href="${href(x.t)}" style="color:inherit">${esc(name(x.t))}</a></b><p>${esc(x.l?.s || T.get(x.t).d)}</p>${x.via ? `<p class="small dim">Needed for ${esc(name(x.via).toLowerCase().replace(/\bai\b/g, 'AI'))}.</p>` : ''}${proof(x.l)}</div><div class="sup">${B.squeeze[x.t] ? squeezeBox(x.t) : ''}${m.length ? `<p class="small dim">Who makes it</p>${chips(m.slice(0, 8))}` : ''}${h ? `<p>${h.h === 'very_hard' ? '<span class="hard">Very hard to replace</span>' : '<b>Slow to replace.</b>'} ${esc(h.hw)}</p>` : ''}</div></li>`; };
  return `<section class="band blue"><div class="in"><div class="chead"><div><p style="margin-bottom:10px"><a href="#companies">${esc(c.g || 'Others on the map')}</a></p><h1 tabindex="-1">${esc(c.n)}</h1>${c.was ? `<p style="margin-top:6px">Formerly ${esc(c.was)}</p>` : ''}<p class="lede">${esc(c.mk || c.d)}</p></div>
    <div class="facts">${c.hq ? `<p>Based in ${esc(c.hq)}</p>` : ''}<p>${[news.length && count(news.length, 'headline', 'headlines'), ss.length && count(ss.length, 'AI site', 'AI sites'), sg.length && count(sg.length, 'signal', 'signals')].filter(Boolean).join(', ') || 'Nothing in our sources yet'}</p></div></div>
    <div class="flow" style="margin-top:34px"><div><h3>What it leans on</h3><div class="box">${inputs.length ? inputs.slice(0, 5).map(x => bnode(x.t)).join('') : `<p class="none">${esc(c.nd)}</p>`}</div></div><div class="pipe" aria-hidden="true"></div><div class="me">${esc(c.n)}</div><div class="pipe" aria-hidden="true"></div>
    <div><h3>What comes out</h3><div class="box">${mk.length ? mk.slice(0, 5).map(bnode).join('') + (mk.length > 5 ? `<p class="small">And ${mk.length - 5} more below</p>` : '') : `<p class="none">${esc(c.d || c.mk)}</p>`}</div></div></div></div></section>
  <div class="sub"><div class="in">${secs.map(([k, n]) => `<button data-jump="${k}">${n}</button>`).join('')}</div></div>
  <section class="band" id="makes"><div class="in"><h2>What it makes</h2><div class="grid two" style="margin-top:18px"><div><p class="big">${esc(c.mk || c.d)}</p>${c.mq ? fact(c.mq) : `<p class="meta" style="margin-top:8px">${tag('u')}</p>`}</div>
    <div>${mk.length ? `<ul class="rows">${mk.map(m => { const l = from(id).find(x => x.r === 'makes' && x.t === m); return linkRow(l, m); }).join('')}</ul>` : '<p class="guess">Nothing it makes is drawn on our map yet.</p>'}</div></div>
    ${rivals.length ? `<h3 style="margin:28px 0 10px">Others making the same things</h3>${chips(rivals)}` : ''}</div></section>
  <section class="band soft" id="supply"><div class="in"><h2>Supply</h2><p class="lede">${esc(c.nd ? `It leans on ${/^(EUV|US|UK|AI|GPU|HBM|TSMC|[A-Z][a-z]+(ese|ish|an)?\b)/.test(c.nd) ? c.nd : c.nd[0].toLowerCase() + c.nd.slice(1)}` : 'We have not written down what it leans on yet.')}</p><p class="meta" style="margin-top:6px">${c.nd ? tag('u') : ''}</p>
    ${inputs.length ? `<h3 style="margin:28px 0 10px">What could hold it up</h3><ul class="rows">${inputs.slice(0, 6).map(inputRow).join('')}</ul>${inputs.length > 6 ? `<details style="margin-top:12px"><summary>Show ${inputs.length - 6} more</summary><ul class="rows" style="margin-top:10px">${inputs.slice(6).map(inputRow).join('')}</ul></details>` : ''}` : ''}
    <div class="grid two" style="margin-top:32px"><div><h3 style="margin-bottom:10px">Named suppliers</h3>${sup.length ? `<ul class="rows">${sup.map(l => linkRow(l, l.f)).join('')}</ul>` : '<p class="guess">None recorded yet.</p>'}</div><div><h3 style="margin-bottom:10px">Named customers</h3>${cust.length ? `<ul class="rows">${cust.map(l => linkRow(l, l.t)).join('')}</ul>` : '<p class="guess">None recorded yet.</p>'}</div></div></div></section>
  <section class="band" id="places"><div class="in"><h2>Places</h2><div class="grid two" style="margin-top:18px"><div><h3 style="margin-bottom:8px">Offices, plants and sites</h3>${c.wq ? `<ul class="rows">${c.wq.map(w => `<li>${real(w)}${esc(w.s)}${fact(w)}</li>`).join('')}</ul>` : ''}${c.wh?.length ? `<ul class="rows"${c.wq ? ' style="margin-top:18px"' : ''}>${c.wh.map(w => `<li>${esc(w)}</li>`).join('')}</ul><p class="meta" style="margin-top:8px">${tag('u')}</p>` : c.wq ? '' : '<p class="guess">None written down yet.</p>'}</div>
    <div>${own.length ? `<h3 style="margin-bottom:8px">Sites and businesses on our map</h3><ul class="rows">${own.map(l => linkRow(l, l.f === id ? l.t : l.f)).join('')}</ul>` : '<p class="guess">No sourced site link yet.</p>'}</div></div>
    ${ss.length ? `<h3 style="margin:30px 0 8px">AI data centers it is part of</h3><p class="dim small">Bars show the power running now against the largest plan we track.</p><ul class="rows" style="margin-top:10px">${ss.slice(0, 8).map(x => siteRow(x.s, x.roles)).join('')}</ul>${ss.length > 8 ? `<p style="margin-top:14px"><a class="btn" href="#data-centers" data-owner="${id}">See all ${ss.length}</a></p>` : ''}<p class="small dim" style="margin-top:10px">Records from Epoch AI, CC BY.</p>` : ''}</div></section>
  ${c.fx ? `<section class="band blue" id="read"><div class="in"><h2>What we’ve read about it</h2><div class="grid two" style="margin-top:18px;--line:#ffffff55;--link:#fff;--dim:#dfe6fa">${FX.filter(([k]) => c.fx.some(f => f.k === k)).map(([k, n]) => `<div><h3 style="margin-bottom:8px">${n}</h3><ul class="rows">${c.fx.filter(f => f.k === k).map(f => `<li>${real(f)}${esc(f.s)}${fact(f)}</li>`).join('')}</ul></div>`).join('')}</div></div></section>` : ''}
  <section class="band soft" id="deals-list"><div class="in"><h2>Deals</h2><div style="margin-top:18px">${newsList(by('deal'), 'No deals recorded yet.')}</div></div></section>
  <section class="band" id="building"><div class="in"><h2>Building and news</h2><div class="grid two" style="margin-top:18px"><div><h3 style="margin-bottom:10px">Factories and supply</h3>${newsList(by('build', 'supply'), 'No building or supply news recorded yet.')}</div><div><h3 style="margin-bottom:10px">Products</h3>${newsList(by('product'), 'No product news recorded yet.')}</div></div></div></section>
  <section class="band blue" id="reads"><div class="in"><h2>Signals and our thinking</h2>${inThesis ? `<p class="lede">This company is at the center of our first thesis: <a href="#thesis">${esc(B.thesis.thesis.title)}</a>.</p>` : ''}
    ${sg.length ? `<ul class="rows" style="margin-top:18px;--line:#ffffff55;--link:#fff;--dim:#dfe6fa">${sg.map(signalRow).join('')}</ul>` : '<p class="lede">No checked signal names this company yet.</p>'}
    ${st.length ? `<h3 style="margin:28px 0 14px">Stories it is part of</h3><div class="grid two">${st.map(story).join('')}</div>` : ''}</div></section>
  <section class="band" id="gaps"><div class="in"><h2>What’s missing</h2><ul style="margin:14px 0 30px;display:grid;gap:6px;list-style:disc;padding-left:22px">${gaps.map(g => `<li>${g}</li>`).join('')}</ul>
    <div class="pn"><a class="btn" href="#c-${prev.id}">Previous: ${esc(prev.n)}</a><a class="btn" href="#c-${next.id}">Next: ${esc(next.n)}</a></div></div></section>`;
}

/* ---------- a part, material or place ---------- */
function thingPage(id) {
  const t = T.get(id), ins = EDGES.filter(e => e.z === id), outs = EDGES.filter(e => e.a === id), mk = to(id).filter(l => l.r === 'makes'), sg = signalsOn(id);
  const use = to(id).filter(l => isC(l.f) && l.r === 'depends_on'), oth = B.links.filter(l => ['owns', 'located_at', 'supplies'].includes(l.r) && (l.f === id || l.t === id));
  const st = B.stories.filter(s => s.cols.flat().includes(id));
  const rows = (es, k) => es.length ? `<ul class="rows">${es.map(e => `<li class="sup"><b><a href="${href(e[k])}" style="color:inherit">${esc(name(e[k]))}</a></b><p>${esc(e.l?.s || T.get(e[k]).d)}</p>${e.l?.h ? `<p>${e.l.h === 'very_hard' ? '<span class="hard">Very hard to replace</span>' : '<b>Slow to replace.</b>'} ${esc(e.l.hw)}</p>` : ''}${proof(e.l)}</li>`).join('')}</ul>` : '<p class="guess">Nothing recorded yet.</p>';
  const cl = (ls, k) => rows(ls.map(l => ({x:l[k] === id ? l[k === 'f' ? 't' : 'f'] : l[k], l})), 'x');
  const a = AREAS.find(x => t.b.includes(x.id));
  return `<section class="band blue"><div class="in"><p style="margin-bottom:10px"><a href="#map-${a?.id || 'all'}">${esc(a?.n || 'The map')}</a></p><h1 tabindex="-1">${esc(name(id))}</h1>${name(id) !== t.n ? `<p style="margin-top:6px">Known in the industry as ${esc(t.n)}</p>` : ''}<p class="lede">${esc(t.d)}</p>${B.squeeze[id] ? `<div style="max-width:640px;margin-top:22px">${squeezeBox(id)}</div>` : ''}</div></section>
  <section class="band"><div class="in grid two"><div><h2 style="margin-bottom:16px">What it needs</h2>${rows(ins, 'a')}</div><div><h2 style="margin-bottom:16px">What it goes into</h2>${rows(outs, 'z')}</div></div></section>
  <section class="band soft"><div class="in"><h2 style="margin-bottom:16px">${t.k === 'site' ? 'Who runs or builds it' : 'Who makes it'}</h2>${cl(mk, 'f')}${use.length ? `<h2 style="margin:36px 0 16px">Companies that depend on it</h2>${cl(use, 'f')}` : ''}${oth.length ? `<h2 style="margin:36px 0 16px">Who is behind it</h2>${cl(oth, 'f')}` : ''}</div></section>
  ${sg.length ? `<section class="band"><div class="in"><h2 style="margin-bottom:16px">Signals</h2><ul class="rows">${sg.map(signalRow).join('')}</ul></div></section>` : ''}
  ${st.length ? `<section class="band blue"><div class="in"><h2 style="margin-bottom:18px">Stories it is part of</h2><div class="grid two">${st.map(story).join('')}</div></div></section>` : ''}`;
}

/* ---------- deals ---------- */
const KINDS = [['deal', 'Deals'], ['build', 'Building'], ['supply', 'Supply'], ['product', 'Products']];
let dk = 'deal', dc = '', dn = 25;
const dealRows = () => { const ns = B.news.filter(n => n.ty === dk && (!dc || n.c.includes(dc))); return newsList(ns.slice(0, dn), 'Nothing recorded for that company here yet.') + (ns.length > dn ? `<p style="margin-top:18px"><button class="btn" data-more="deals">Show ${Math.min(25, ns.length - dn)} more</button></p>` : ''); };
const dealsPage = k => { dk = KINDS.some(x => x[0] === k) ? k : 'deal'; dn = 25; dc = '';
  const cs = companies.filter(c => B.news.some(n => n.c.includes(c.id)));
  return `<section class="band plain"><div class="in"><h1 tabindex="-1">Deals and headlines</h1><p class="lede">Who signed with whom, what is being built and what is running short. These are headlines with links. We haven’t read or checked the articles, so treat them as leads.</p>
  <div class="filters"><div class="tabs grow" role="group" aria-label="Kind of headline" style="align-self:end">${KINDS.map(([i, n]) => `<button data-kind="${i}" aria-pressed="${i === dk}">${n}</button>`).join('')}</div>
  <label>Company<select id="dc"><option value="">Every company</option>${cs.map(c => `<option value="${c.id}">${esc(c.n)}</option>`).join('')}</select></label></div><div id="drows">${dealRows()}</div></div></section>`; };

/* ---------- data centers ---------- */
let so = '', sw = '', sn = 20, pick = '';
const siteRows = () => {
  const has = s => !so || ['ow', 'rb', 'us', 'en', 'bu'].some(k => s[k]?.some(x => x[1] === so));
  const ok = s => sw === 'run' ? s.mw > 0 : sw === 'grow' ? s.mx > s.mw * 1.1 : sw === 'plan' ? !s.mw : true;
  const ss = B.sites.filter(s => has(s) && ok(s)).sort((a, b) => (b.n === pick) - (a.n === pick));
  return ss.length ? `<ul class="rows">${ss.slice(0, sn).map(s => s.n === pick ? siteRow(s).replace('<details>', '<details open>') : siteRow(s)).join('')}</ul>${ss.length > sn ? `<p style="margin-top:18px"><button class="btn" data-more="sites">Show ${Math.min(20, ss.length - sn)} more</button></p>` : ''}` : '<p class="guess">No site matches both choices. Try “Any stage”.</p>';
};
const sitesPage = () => { sn = 20; const cs = uniq(B.sites.flatMap(s => [...s.ow, ...(s.rb || []), ...s.us, ...s.en, ...s.bu]).map(x => x[1]).filter(Boolean)).sort((a, b) => name(a).localeCompare(name(b)));
  return `<section class="band"><div class="in"><h1 tabindex="-1">AI data centers</h1><p class="lede">${B.sites.length} of the largest sites, who owns and uses them, and how the building is going. The bar shows the power running now against the largest plan we track. Open a site for its history.</p>
  <div class="filters"><label>Company<select id="so"><option value="">Any company</option>${cs.map(c => `<option value="${c}"${c === so ? ' selected' : ''}>${esc(name(c))}</option>`).join('')}</select></label>
  <label>Stage<select id="sw"><option value="">Any stage</option><option value="run">Running now</option><option value="grow">Still growing</option><option value="plan">Nothing running yet</option></select></label></div><div id="srows">${siteRows()}</div>
  <p class="small dim" style="margin-top:20px">Records from <a href="https://epoch.ai/data/data-centers" target="_blank" rel="noopener">Epoch AI, Frontier Data Centers</a>, CC BY. Epoch works partly from satellite images and permits, so owners and dates can be estimates. Dates after today are its projections.</p></div></section>`; };

/* ---------- signals ---------- */
let sb = '';
const signalsPage = () => { const areas = AREAS.filter(a => B.signals.some(s => s.b === a.id)), ss = B.signals.filter(s => !sb || s.b === sb);
  return `<section class="band plain"><div class="in"><h1 tabindex="-1">Signals</h1><p class="lede">Physical facts we have checked against the source: a factory order, a longer wait, a plant opening. Each one shows who said it, what they gain, and what they left out.</p>
  <div class="tabs" role="group" aria-label="Area" style="margin:22px 0"><button data-sig="" aria-pressed="${!sb}">Every area</button>${areas.map(a => `<button data-sig="${a.id}" aria-pressed="${a.id === sb}">${a.n}</button>`).join('')}</div>
  <ul class="rows">${ss.map(signalRow).join('')}</ul></div></section>`; };

/* ---------- thesis ---------- */
function thesisPage() {
  const {thesis:t, checks, past_case:p, why} = B.thesis, base = t.signal_ids.map(i => SIG.get(i)).filter(Boolean);
  const label = id => SIG.get(id)?.h || t.chain.find(c => c.id === id)?.short || id;
  const lev = {}; t.chain.forEach(c => lev[c.id] = 1 + Math.max(0, ...c.rests_on.map(r => lev[r] || 0)));
  const layers = []; t.chain.forEach(c => (layers[lev[c.id] - 1] ||= []).push(c));
  const STR = {strong:'Strong step', medium:'Medium step', weak:'Weak step', guess:'This is a guess'};
  return `<section class="band blue"><div class="in"><h1 tabindex="-1">${esc(t.title)}</h1><p class="lede">${esc(t.summary)}</p>
    <h2 style="margin:40px 0 6px">What we know</h2><p style="margin-bottom:14px">Solid blocks are facts with a source.</p>
    <div class="tower"><div class="layer" style="--c:${base.length}">${base.map(s => `<div class="fact"><b>${esc(s.h)}</b><p>${esc(s.w)}</p><p class="small">${date(s.d)}, <a href="${url(B.src[s.ev[0]?.[0]]?.u || '')}" target="_blank" rel="noopener">${esc(B.src[s.ev[0]?.[0]]?.p || 'source')}</a></p></div>`).join('')}</div>
    <h2 style="margin:26px 0 0">What we think follows</h2><p>Outlined blocks are our reasoning. Dashed ones are the shakiest.</p>
    ${layers.map(l => `<div class="layer" style="--c:${l.length}">${l.map(c => `<div class="step ${c.strength}"><b>${esc(c.short)}</b><p>${esc(c.claim)}</p><p class="small"><b style="font-size:inherit">${STR[c.strength] || esc(c.strength)}.</b> ${esc(c.why_this_strength)}</p><p class="small">Rests on: ${esc(list(c.rests_on.map(r => `“${label(r)}”`)))}.</p></div>`).join('')}</div>`).join('')}</div>
    <p style="margin-top:20px;max-width:70ch"><b>Where we stop.</b> ${esc(t.stops_because)}</p></div></section>
  <section class="band coral"><div class="in grid two"><div><h2>The best case against it</h2><p style="margin-top:14px">${esc(t.against.argument)}</p></div><div><h3>A simpler explanation</h3><p>${esc(t.against.simpler_explanation)}</p><h3 style="margin-top:18px">Our answer</h3><p>${esc(t.against.our_answer)}</p></div></div></section>
  <section class="band"><div class="in grid two"><div><h2>What would prove us wrong</h2><ul class="rows" style="margin-top:16px">${t.wrong_if.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
    <div><h2>What we expect next</h2><ul class="rows" style="margin-top:16px">${checks.map(c => `<li><p>${esc(c.we_expect)}</p><p class="dim small" style="margin-top:4px">Check by ${date(c.look_by)}. Too early to say.</p></li>`).join('')}</ul></div></div></section>
  <section class="band soft"><div class="in grid two"><div><h2>Who it touches</h2><ul class="rows" style="margin-top:16px">${t.touched.map(x => `<li><b>${esc(x.who)}</b>, probably ${x.effect === 'helped' ? 'helped' : x.effect === 'hurt' ? 'hurt' : esc(x.effect)}<p>${esc(x.why)}</p></li>`).join('')}</ul></div>
    <div><h2>What changed when we argued</h2><ul class="rows" style="margin-top:16px">${t.debate.map(d => `<li><b>${esc(d.objection)}</b><p>${esc(d.what_changed)}</p></li>`).join('')}</ul></div></div>
    ${p?.found ? `<div class="in" style="margin-top:40px"><h2>Has this happened before?</h2><div class="grid two" style="margin-top:14px"><p>${esc(p.what_happened)} ${esc(p.how_it_ended)}</p><div><p><b>Why it is alike.</b> ${esc(p.why_similar)}</p><p style="margin-top:10px"><b>Why it isn’t.</b> ${esc(p.why_different)}</p></div></div></div>` : ''}</section>
  <section class="band blue" id="stories"><div class="in"><h2>Where separate stories meet</h2><p class="lede" style="margin-bottom:28px">Places where two parts of the industry lean on the same thing. These come from the map, and they aren’t full theses yet.</p><div class="grid two">${B.stories.map(story).join('')}</div></div></section>`;
}

/* ---------- how to read this ---------- */
const sourcesPage = () => { const q = B.links.filter(l => l.q).length, pubs = {}; Object.values(B.src).forEach(s => pubs[s.p] = (pubs[s.p] || 0) + 1);
  const quiet = companies.filter(c => c.g && !newsOn(c.id).length);
  return `<section class="band"><div class="in"><h1 tabindex="-1">How to read this site</h1><p class="lede">Not everything here is equally solid. Three labels tell you how far to trust a line.</p>
  <ul class="rows" style="margin-top:26px"><li><h3>${tag('q')}</h3><p>We copied a short quote and confirmed that it appears on the page. This covers all ${B.signals.length} signals and ${q} of the ${B.links.length} links on the map.</p></li><li><h3>${tag('h')}</h3><p>All ${B.news.length} deals and headlines. ${B.news.filter(n => n.o).length} came from our own daily collection, and the newest of those are sorted by simple rules, so an odd one may slip in. The other ${B.news.filter(n => !n.o).length} came from web searches.</p></li><li><h3>${tag('u')}</h3><p>“Leans on” lines, and any company description or place without a “See the proof” link, are written from general knowledge. So are the ${B.links.length - q} dashed links on the map. Check these before you rely on them. ${companies.filter(c => c.mq).length} of ${companies.length} descriptions have a source so far, and ${companies.filter(c => c.wq).length} companies have at least one sourced place.</p></li><li><h3>${tag('j')}</h3><p>Coral means a part looks squeezed. That is our judgment from the signals, and one signal may be all there is.</p></li></ul></div></section>
  <section class="band soft"><div class="in grid two"><div><h2>What isn’t here yet</h2><ul style="margin-top:14px;display:grid;gap:8px;list-style:disc;padding-left:22px"><li>Company filings and earnings calls.</li><li>Checked signals for chips, servers and data center buildings.</li><li>Water, land, grid connections and permits.</li><li>Headlines for ${esc(list(quiet.map(c => c.n)))}.</li><li>Automatic checking. New headlines arrive after each daily collection, but the map, signals and thesis change only when someone updates them. Last refreshed ${date(B.asof)}.</li></ul></div>
  <div><h2>New names</h2><ul class="rows" style="margin-top:14px">${companies.filter(c => c.was).map(c => `<li><a href="${href(c.id)}">${esc(c.n)}</a> was ${esc(c.was)}</li>`).join('')}</ul></div></div></section>
  <section class="band"><div class="in"><h2>Where the checked quotes come from</h2><p style="margin:12px 0 18px;max-width:65ch">We use short quotes and links, and we skip sites whose terms don’t allow it.</p><ul class="chips">${Object.entries(pubs).sort((a, b) => b[1] - a[1]).map(([p, n]) => `<li class="chip">${esc(p)}, ${count(n, 'page', 'pages')}</li>`).join('')}</ul>
  <p style="margin-top:22px;max-width:75ch">Data center records are from <a href="https://epoch.ai/data/data-centers" target="_blank" rel="noopener">Epoch AI, Frontier Data Centers</a>, used under CC BY. We trimmed and reworded them.</p><p style="margin-top:14px;max-width:75ch">Many company descriptions and places quote <a href="https://en.wikipedia.org/" target="_blank" rel="noopener">Wikipedia</a>, used under CC BY-SA 4.0. Each quote links to its article. Anyone can edit Wikipedia, so treat those lines as good background, not as proof for a thesis.</p></div></section>`; };

/* ---------- routing ---------- */
const NAV = [['map', 'Map'], ['companies', 'Companies'], ['deals', 'Deals'], ['data-centers', 'Data centers'], ['signals', 'Signals'], ['thesis', 'Thesis'], ['sources', 'How to read this']];
let shown = '';
function go() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'map';
  let html, on = h.split('-')[0], title = '';
  redraw.disconnect();
  const id = h.slice(2);
  if (h.startsWith('c-') && isC(id)) { html = companyPage(id); on = 'companies'; title = T.get(id).n; }
  else if (h.startsWith('t-') && T.has(id) && !isC(id)) { html = thingPage(id); on = 'map'; title = name(id); }
  else if (h === 'companies') html = companiesPage();
  else if (on === 'deals') html = dealsPage(h.slice(6));
  else if (h === 'data-centers') { html = sitesPage(); on = h; }
  else if (h === 'signals') html = signalsPage();
  else if (on === 'thesis') html = thesisPage();
  else if (h === 'sources') html = sourcesPage();
  else { html = mapPage(h.startsWith('map-') ? h.slice(4) : 'all'); on = 'map'; }
  app.innerHTML = html;
  nav.innerHTML = NAV.map(([k, n]) => `<a href="#${k}"${k === on ? ' aria-current="page"' : ''}>${n}</a>`).join('');
  slide(nav, nav.querySelector('[aria-current]'));
  slide(app.querySelector('.tabs'), app.querySelector('.tabs [aria-pressed=true]'));
  const stage = document.getElementById('stage');
  if (stage) { redraw.observe(stage); wires(); }
  const cycling = shown.startsWith('map') && h.startsWith('map');
  if (h === 'thesis-stories') document.getElementById('stories').scrollIntoView();
  else if (!cycling) scrollTo(0, 0);
  if (shown && !cycling) app.querySelector('h1').focus({preventScroll:true});
  document.title = `${title || NAV.find(n => n[0] === on)?.[1] || 'Map'} - AI Assembled`;
  shown = h;
}
const slide = (box, el) => { if (box && el) box.scrollLeft = el.offsetLeft - box.offsetLeft - (box.clientWidth - el.clientWidth) / 2; };
const step = n => { const i = AREAS.findIndex(a => a.id === area); location.hash = `map-${AREAS[(i + n + AREAS.length) % AREAS.length].id}`; };

/* ---------- search ---------- */
const INDEX = [...companies.map(c => ({n:c.n, k:c.g || 'Company', u:`#c-${c.id}`, w:`${c.n} ${c.was || ''}`, x:c.mk})), ...parts.map(p => ({n:name(p.id), k:'Part or material', u:`#t-${p.id}`, w:`${name(p.id)} ${p.n}`, x:p.d})),
  ...B.sites.map(s => ({n:s.n, k:'Data center', u:'#data-centers', w:s.n, x:`${s.co} ${s.tl.map(t => t[2]).join(' ')}`, s}))];
const hits = document.getElementById('hits'), q = document.getElementById('q');
function find() {
  const v = q.value.trim().toLowerCase();
  const r = v ? INDEX.map(i => { const w = i.w.toLowerCase(); return [w.startsWith(v) ? 0 : w.split(/\W+/).some(x => x.startsWith(v)) ? 1 : w.includes(v) ? 2 : ` ${(i.x || '').toLowerCase()}`.includes(` ${v}`) ? 3 : 9, i]; }).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 14) : [];
  hits.innerHTML = r.map(([, i]) => `<a href="${i.u}"${i.s ? ` data-site="${esc(i.n)}"` : ''}><b>${esc(i.n)}</b><span>${esc(i.k)}</span></a>`).join('') || (v ? '<p class="dim">Nothing matches that yet. Try a shorter word.</p>' : '');
}
const openSeek = () => { q.value = ''; find(); seek.showModal(); q.focus(); };

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-node],[data-area],[data-step],[data-jump],[data-kind],[data-more],[data-sig],[data-owner],#find,#hits a,#skip');
  if (!el) { if (e.target === seek) seek.close(); return; }
  const d = el.dataset;
  if (el.id === 'find') openSeek();
  else if (el.id === 'skip') { e.preventDefault(); app.focus(); }
  else if (el.closest('#hits')) { if ('site' in d) { pick = d.site; so = sw = ''; if (location.hash === '#data-centers') go(); } seek.close(); }
  else if (d.node) {
    focus = d.node; wires();
    const info = document.getElementById('info'); info.innerHTML = infoPanel(focus);
    if (matchMedia('(max-width:1019px)').matches || document.querySelector('.work.long')) info.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block:'nearest'});
  }
  else if (d.area) location.hash = `map-${d.area}`;
  else if (d.step) step(+d.step);
  else if (d.jump) { const s = document.getElementById(d.jump), bar = app.querySelector('.sub'); scrollTo({top:s.getBoundingClientRect().top + scrollY - bar.offsetHeight - parseFloat(getComputedStyle(bar).top) + 2}); }
  else if (d.kind) { dk = d.kind; dn = 25; el.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el)); document.getElementById('drows').innerHTML = dealRows(); }
  else if (d.more === 'deals') { dn += 25; document.getElementById('drows').innerHTML = dealRows(); }
  else if (d.more === 'sites') { sn += 20; document.getElementById('srows').innerHTML = siteRows(); }
  else if ('sig' in d) { sb = d.sig; app.innerHTML = signalsPage(); app.querySelector('.tabs [aria-pressed=true]').focus({preventScroll:true}); }
  else if (d.owner) { so = d.owner; sw = pick = ''; }
});
document.addEventListener('input', e => {
  const i = e.target.id, v = e.target.value;
  if (i === 'q') find();
  else if (i === 'cq' || i === 'cg') { if (i === 'cq') cq = v; else cg = v; document.getElementById('crows').innerHTML = companyRows(); }
  else if (i === 'dc') { dc = v; dn = 25; document.getElementById('drows').innerHTML = dealRows(); }
  else if (i === 'so' || i === 'sw') { if (i === 'so') so = v; else sw = v; sn = 20; pick = ''; document.getElementById('srows').innerHTML = siteRows(); }
});
document.addEventListener('keydown', e => {
  if (e.target.matches('input,select') || seek.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); openSeek(); }
  else if (document.getElementById('stage') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) step(e.key === 'ArrowRight' ? 1 : -1);
});
let touch = null;
document.addEventListener('touchstart', e => { const t = e.touches[0]; touch = e.target.closest('#map') && !e.target.closest('.tabs') ? [t.clientX, t.clientY] : null; }, {passive:true});
document.addEventListener('touchend', e => { if (!touch) return; const t = e.changedTouches[0], dx = t.clientX - touch[0], dy = t.clientY - touch[1]; touch = null; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2.2) step(dx < 0 ? 1 : -1); }, {passive:true});
addEventListener('hashchange', go);
document.getElementById('asof').textContent = `, refreshed ${date(B.asof)}`;
document.fonts?.ready.then(() => wires());
go();
}
