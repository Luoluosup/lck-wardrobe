{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';

const TYPE_ZH = {Tee:'T 恤', Outer:'外套', Sweatshirt:'大學 T', Hoodie:'帽 T', Shirt:'襯衫', Pans:'褲子',
  Accessories:'飾品', Shoes:'鞋子', Others:'其他', Knitwear:'針織衣', Pajamas:'睡衣'};
const typeZh = t => TYPE_ZH[t] || t || '其他';
// Display order of types (user's order; 帽 T / 睡衣 / 鞋子 slotted next to their closest neighbours)
const TYPE_ORDER = ['Outer', 'Tee', 'Sweatshirt', 'Hoodie', 'Shirt', 'Knitwear', 'Pans', 'Pajamas', 'Shoes', 'Accessories', 'Others'];
const typeRank = t => { const n = TYPE_ORDER.indexOf(t || 'Others'); return n < 0 ? TYPE_ORDER.length - 1 : n; };
const cmp = (x, y) => (x || '').localeCompare(y || '', 'zh-Hant', {sensitivity: 'base'});
const byTypeThenItem = (a, b) => typeRank(a.type) - typeRank(b.type)
  || (!a.brand - !b.brand) || cmp(a.brand, b.brand) || cmp(a.item || a.name, b.item || b.name);

// Simple line drawing shown when an item has no picture yet
const SHAPES = {
  Tee:'M30 18l14-8h12l14 8 14 12-10 12-8-6v52H24V36l-8 6L6 30z',
  Outer:'M30 16l14-6 6 10 6-10 14 6 16 14-8 14-8-6v54H22V38l-8 6-8-14zM50 20v76',
  Pans:'M28 10h44l6 88H56L50 44l-6 54H22z',
  Shoes:'M8 66l10-26 20 8 14 14 30 8c8 2 10 8 10 14H8z',
  Accessories:'M50 22a28 28 0 1 0 .1 0zM50 30a20 20 0 1 1-.1 0z',
};
const shape = t => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SHAPES[t] || SHAPES[t==='Hoodie'||t==='Sweatshirt'||t==='Knitwear'||t==='Shirt'||t==='Pajamas'?'Tee':t] || SHAPES.Tee}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`;
const ph = t => `<div class="ph">${shape(t)}</div>`;

// Colour filter: the Notion 顏色 field when filled, otherwise guessed from the Chinese name, then the product name
const COLORS = [
  ['黑', '#1d1d1d', /黑|\bblack\b|블랙|검정/i],
  ['白', '#f7f5ef', /白|\bwhite\b|화이트|흰/i],
  ['米／卡其', '#d9c7a3', /米白|米色|奶油|卡其|ivory|cream|beige|khaki|아이보리|카키|베이지/i],
  ['灰', '#8c8c8c', /灰(?!狐)|\bgr[ae]y\b|charcoal|melange|그레이|차콜|회색/i],
  ['藍', '#3d63a8', /藍|\bblue\b|navy|indigo|네이비|블루(?!종)/i],
  ['綠', '#4f7a4a', /綠|\bgreen\b|\bmint\b|그린|민트/i],
  ['紅', '#a8323a', /紅|\bred\b|burgundy|레드|버건디/i],
  ['棕', '#7a5233', /棕|咖啡色|\bbrown\b|camel|브라운/i],
  ['粉', '#e7a3b6', /粉|\bpink\b|핑크/i],
  ['黃', '#e2b93b', /黃|\byellow\b|옐로/i],
];
const findColors = t => {
  let hit = COLORS.filter(c => c[2].test(t || '')).map(c => c[0]);
  if (/米白/.test(t)) hit = hit.filter(c => c !== '白');
  return hit;
};
const colorsOf = i => [i.color, i.name, i.item].map(findColors).find(c => c.length) || [];
const swatch = name => (COLORS.find(c => c[0] === name) || [])[1];

let DATA = {players:[], items:[]};
const cover = i => i.img[0] || i.src[0] || '';
let filter = 'all', cfilter = 'all';
const blobs = new Map();
// Images come from packs/<name>.json (data URIs, needed inside the claude.ai viewer); img/ files are the fallback.
const packs = {};
const pack = name => packs[name] ??= fetch(`packs/${name}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({}));
const fromFile = u => {
  if (!blobs.has(u)) blobs.set(u, fetch(u).then(r => r.ok ? r.blob() : Promise.reject()).then(b => URL.createObjectURL(b)));
  return blobs.get(u);
};
function loadImgs(root, name) {
  for (const im of root.querySelectorAll('img[data-src]')) {
    const u = im.dataset.src; im.removeAttribute('data-src');
    pack(name).then(m => m[u] || fromFile(u)).then(b => { im.src = b; }).catch(() => { im.replaceWith(Object.assign(document.createElement('div'), {className: 'ph'})); });
  }
}

function lobby() {
  const {players, items} = DATA;
  const rows = (DATA.rows || [players.map(p => p.name)])
    .map(r => r.map(n => players.find(p => p.name === n)).filter(Boolean));
  $('lobbyStats').textContent = '挑一座衣櫃，看看選手下班後穿什麼。';
  const card = p => {
    const mine = items.filter(i => i.player === p.name);
    const peek = mine.filter(cover).slice(0, 6);
    const inside = peek.length ? peek.map((i, n) => `<img data-src="${esc(cover(i))}" alt=""${n ? '' : ' class="on"'}>`).join('')
                               : mine.slice(0, 1).map(i => ph(i.type)).join('');
    return `<a class="wardrobe" href="#${esc(slug(p.name))}" aria-label="${esc(p.name)} 的衣櫃，${mine.length} 件">
      <div class="cab"><span class="plate"><span>${esc(p.name)}</span></span>
        <div class="inside">${inside}</div>
        <div class="doors"><span class="door l"></span><span class="door r"></span></div>
      </div>
      </a>`;
  };
  $('wardrobes').innerHTML = rows.map(r => `<div class="row">${r.map(card).join('')}</div>`).join('');
  loadImgs($('wardrobes'), 'covers');
  // While a wardrobe is hovered, its clothes take turns in front, one large picture at a time
  for (const w of $('wardrobes').querySelectorAll('.wardrobe')) {
    let timer;
    const pics = [...w.querySelectorAll('.inside img')];
    const show = n => pics.forEach((im, k) => im.classList.toggle('on', k === n));
    const start = () => {
      if (timer || pics.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let n = 0;
      timer = setInterval(() => show(n = (n + 1) % pics.length), 1800);
    };
    const stop = () => { clearInterval(timer); timer = null; show(0); };
    w.addEventListener('mouseenter', start); w.addEventListener('focus', start);
    w.addEventListener('mouseleave', stop); w.addEventListener('blur', stop);
  }
}

function closet(p) {
  const mine = DATA.items.filter(i => i.player === p.name);
  const types = [...new Set(mine.map(i => i.type).filter(Boolean))].sort((a, b) => typeRank(a) - typeRank(b));
  if (filter !== 'all' && !types.includes(filter)) filter = 'all';
  const colors = COLORS.map(c => c[0]).filter(c => mine.some(i => i.colors.includes(c)));
  if (cfilter !== 'all' && !colors.includes(cfilter)) cfilter = 'all';
  $('closetName').innerHTML = `<span>${esc(p.name)} 的場外裝備欄</span>`;
  $('chips').innerHTML = [['all', '全部'], ...types.map(t => [t, typeZh(t)])]
    .map(([v, l]) => `<button class="chip" type="button" data-type="${esc(v)}" aria-pressed="${v === filter}">${esc(l)}</button>`).join('');
  $('colorChips').innerHTML = colors.length ? [['all', '所有顏色'], ...colors.map(c => [c, c])]
    .map(([v, l]) => `<button class="dot${v === 'all' ? ' all' : ''}" type="button" data-color="${esc(v)}" aria-pressed="${v === cfilter}" aria-label="${esc(l)}" title="${esc(l)}"${v === 'all' ? '' : ` style="--c:${swatch(v)}"`}></button>`).join('')
    + `<span class="dot-label">${esc(cfilter === 'all' ? '所有顏色' : '顏色：' + cfilter)}</span>` : '';
  const shown = mine.filter(i => (filter === 'all' || i.type === filter) && (cfilter === 'all' || i.colors.includes(cfilter)));
  $('rack').innerHTML = shown.length ? shown.map(i => `
    <button class="garment" type="button" data-id="${esc(i.id)}">
      <div class="pic">${cover(i) ? `<img data-src="${esc(cover(i))}" alt="${esc(i.name)}">` : ph(i.type)}</div>
      <div class="cap"><b>${esc(i.brand || '品牌確認中')}</b><small>${esc(i.item || i.name)}</small></div>
    </button>`).join('') : '<p class="empty">這個條件下還沒有收錄，換個篩選看看？</p>';
  loadImgs($('rack'), slug(p.name));
}

function openItem(id) {
  const i = DATA.items.find(x => x.id === id);
  if (!i) return;
  const shots = (list, t) => list.length ? list.map(s => `<img data-src="${esc(s)}" alt="">`).join('') : ph(t);
  $('dSrc').innerHTML = shots(i.src, i.type);
  $('dImg').innerHTML = shots(i.img, i.type);
  $('dPlayer').textContent = i.player;
  $('dName').textContent = i.name;
  const facts = [['品牌', i.brand], ['款式', i.item], ['顏色', i.color], ['類型', typeZh(i.type)],
    ['出處', i.origin || i.srcType], ['出處日期', i.srcDate], ['備註', i.note]].filter(f => f[1]);
  $('dFacts').innerHTML = facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const links = [['看來源', safeUrl(i.srcUrl)], ['看整理貼文', safeUrl(i.post)]].filter(l => l[1]);
  $('dLinks').innerHTML = links.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a>`).join('');
  loadImgs($('detail'), slug(i.player));
  $('detail').showModal();
}

function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  const p = DATA.players.find(x => slug(x.name) === h);
  const about = h === 'about';
  $('lobby').hidden = !!p || about;
  $('closet').hidden = !p;
  $('about').hidden = !about;
  if (p) closet(p); else if (!about) lobby();
  scrollTo(0, 0);
}

$('chips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  filter = b.dataset.type; route();
});
$('colorChips').addEventListener('click', e => {
  const b = e.target.closest('[data-color]'); if (!b) return;
  cfilter = b.dataset.color; route();
});
addEventListener('scroll', () => { $('toTop').hidden = scrollY < 600; }, {passive: true});
$('toTop').addEventListener('click', () => scrollTo({top: 0, behavior: 'smooth'}));
$('rack').addEventListener('click', e => {
  const g = e.target.closest('.garment'); if (g) openItem(g.dataset.id);
});
document.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
  else if (e.target.tagName === 'DIALOG') e.target.close();   // click on backdrop
});
addEventListener('hashchange', () => { filter = 'all'; cfilter = 'all'; route(); });
addEventListener('claude:export', e => e.detail.setRows('#rack', DATA.items.map(i => ({
  選手: i.player, 名稱: i.name, 品牌: i.brand, 款式: i.item, 類型: typeZh(i.type), 出處: i.srcType, 日期: i.srcDate}))));

fetch('data.json', {cache: 'no-cache'}).then(r => r.json()).then(d => { d.items.forEach(i => { i.colors = colorsOf(i); }); d.items.sort(byTypeThenItem); DATA = d; route(); })
  .catch(() => { $('lobbyStats').textContent = '衣櫃資料讀取失敗，請重新整理。'; });
}
