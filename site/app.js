{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';

const TYPE_ZH = {Tee:'T 恤', Outer:'外套', Sweatshirt:'大學 T', Hoodie:'帽 T', Shirt:'襯衫', Pans:'褲子',
  Accessories:'飾品', Shoes:'鞋子', Others:'其他', Knitwear:'針織', Pajamas:'睡衣'};
const typeZh = t => TYPE_ZH[t] || t || '其他';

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

let DATA = {players:[], items:[]};
const cover = i => i.img[0] || i.src[0] || '';
let filter = 'all';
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
  const shown = rows.flat();
  const total = items.filter(i => shown.some(p => p.name === i.player)).length;
  $('lobbyStats').textContent = `${shown.length} 位選手的衣櫃，共 ${total} 件同款。把滑鼠移到衣櫃上偷看，點進去逛逛。`;
  const card = p => {
    const mine = items.filter(i => i.player === p.name);
    const peek = mine.filter(cover).slice(0, 3);
    const inside = peek.length ? peek.map(i => `<img data-src="${esc(cover(i))}" alt="">`).join('')
                               : mine.slice(0, 3).map(i => ph(i.type)).join('');
    return `<a class="wardrobe" href="#${esc(slug(p.name))}" aria-label="${esc(p.name)} 的衣櫃，${mine.length} 件">
      <div class="cab"><span class="plate"><span>${esc(p.name)}</span></span>
        <div class="inside">${inside}</div>
        <div class="doors"><span class="door l"></span><span class="door r"></span></div>
      </div>
      <p class="count">${mine.length} 件</p></a>`;
  };
  $('wardrobes').innerHTML = rows.map(r => `<div class="row">${r.map(card).join('')}</div>`).join('');
  loadImgs($('wardrobes'), 'covers');
}

function closet(p) {
  const mine = DATA.items.filter(i => i.player === p.name);
  const types = [...new Set(mine.map(i => i.type).filter(Boolean))];
  if (filter !== 'all' && !types.includes(filter)) filter = 'all';
  $('closetName').innerHTML = `<span>${esc(p.name)}</span><small>的衣櫃</small>`;
  const brands = new Set(mine.map(i => i.brand).filter(Boolean)).size;
  $('closetStats').textContent = `${mine.length} 件同款，來自 ${brands} 個品牌`;
  $('chips').innerHTML = [['all', '全部'], ...types.map(t => [t, typeZh(t)])]
    .map(([v, l]) => `<button class="chip" type="button" data-type="${esc(v)}" aria-pressed="${v === filter}">${esc(l)}</button>`).join('');
  const shown = mine.filter(i => filter === 'all' || i.type === filter);
  $('rack').innerHTML = shown.length ? shown.map(i => `
    <button class="garment" type="button" data-id="${esc(i.id)}">
      <div class="pic">${cover(i) ? `<img data-src="${esc(cover(i))}" alt="${esc(i.name)}">` : ph(i.type)}</div>
      ${i.status && i.status !== '可購買' ? `<span class="tag">${esc(i.status)}</span>` : ''}
      <div class="cap"><b>${esc(i.brand || '品牌待查')}</b><small>${esc(i.item || i.name)}</small></div>
    </button>`).join('') : '<p class="empty">這個分類還沒有衣服。</p>';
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
  const facts = [['品牌', i.brand], ['款式', i.item], ['類型', typeZh(i.type)], ['販售狀態', i.status],
    ['出處', i.srcType], ['出處日期', i.srcDate], ['備註', i.note]].filter(f => f[1]);
  $('dFacts').innerHTML = facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const links = [['看來源', safeUrl(i.srcUrl)], ['看整理貼文', safeUrl(i.post)]].filter(l => l[1]);
  $('dLinks').innerHTML = links.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a>`).join('');
  loadImgs($('detail'), slug(i.player));
  $('detail').showModal();
}

function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  const p = DATA.players.find(x => slug(x.name) === h);
  $('lobby').hidden = !!p;
  $('closet').hidden = !p;
  if (p) closet(p); else lobby();
  scrollTo(0, 0);
}

$('chips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  filter = b.dataset.type; route();
});
$('rack').addEventListener('click', e => {
  const g = e.target.closest('.garment'); if (g) openItem(g.dataset.id);
});
document.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
  else if (e.target.tagName === 'DIALOG') e.target.close();   // click on backdrop
});
$('submitBtn').addEventListener('click', () => $('submitDlg').showModal());
addEventListener('hashchange', () => { filter = 'all'; route(); });
addEventListener('claude:export', e => e.detail.setRows('#rack', DATA.items.map(i => ({
  選手: i.player, 名稱: i.name, 品牌: i.brand, 款式: i.item, 類型: typeZh(i.type), 狀態: i.status, 出處: i.srcType, 日期: i.srcDate}))));

fetch('data.json').then(r => r.json()).then(d => { DATA = d; route(); })
  .catch(() => { $('lobbyStats').textContent = '衣櫃資料讀取失敗，請重新整理。'; });
}
