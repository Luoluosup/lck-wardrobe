{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';

// ---- Language: 中文 / English. Choice is remembered; first visit follows ?lang= or the browser language.
const STRINGS = {
  zh: {
    title: 'LCK 同款衣櫃', brand: 'LCK 同款衣櫃', submit: '提供同款線索', switchTo: 'EN', switchLabel: 'Switch to English',
    eyebrow: 'OFF-DUTY LOCKER', hall: 'LCK 場外裝備欄', loading: '正在整理衣櫃…', lead: '挑一座衣櫃，看看選手下班後穿什麼。',
    loadFail: '衣櫃資料讀取失敗，請重新整理。', back: '← 回衣櫃大廳', closet: n => `${n} 的場外裝備欄`,
    wardrobeLabel: (n, k) => `${n} 的衣櫃，${k} 件`, typeFilter: '依品項類型篩選', colorFilter: '依顏色篩選',
    all: '全部', allColors: '所有顏色', colorIs: c => '顏色：' + c, brandTbc: '品牌確認中',
    empty: '這個條件下還沒有收錄，換個篩選看看？', spotted: '來源畫面', item: '同款單品',
    fBrand: '品牌', fStyle: '款式', fColor: '顏色', fType: '類型', fSource: '出處', fDate: '出處日期', fNote: '備註',
    viewSource: '看來源', viewPost: '看整理貼文', share: '分享這件', copied: '已複製連結', close: '關閉', toTop: '回到頁面頂部',
    search: 'LCK 職業選手日常穿搭的同款資料庫網站。首頁是一座擺滿衣櫃的大廳，每個衣櫃掛著選手名牌，點進去可以看該選手穿過的衣服，再點單品就能看到來源畫面對照、品牌、款式與出處。類似時尚型錄、明星同款圖鑑。',
    foot: '不定期更新選手私服資訊，由粉絲非營利整理，資料與圖片僅供同款參考，有誤也歡迎指正。', disclaimer: '免責聲明', contact: '聯繫我們：Threads',
  },
  en: {
    title: 'LCK Wardrobe', brand: 'LCK Wardrobe', submit: 'Share a find', switchTo: '中文', switchLabel: '切換成中文',
    eyebrow: 'OFF-DUTY LOCKER', hall: 'LCK Off-Duty Locker', loading: 'Tidying up the wardrobes…', lead: 'Pick a wardrobe and see what the players wear off duty.',
    loadFail: "Couldn't load the wardrobes. Please refresh the page.", back: '← Back to the lobby', closet: n => `${n}'s Off-Duty Locker`,
    wardrobeLabel: (n, k) => `${n}'s wardrobe, ${k} items`, typeFilter: 'Filter by type', colorFilter: 'Filter by colour',
    all: 'All', allColors: 'All colours', colorIs: c => 'Colour: ' + c, brandTbc: 'Brand TBC',
    empty: 'Nothing here yet. Try another filter?', spotted: 'Source photo', item: 'The matching item',
    fBrand: 'Brand', fStyle: 'Style', fColor: 'Colour', fType: 'Type', fSource: 'Source', fDate: 'Date', fNote: 'Note',
    viewSource: 'View source', viewPost: 'View the write-up', share: 'Share this item', copied: 'Link copied', close: 'Close', toTop: 'Back to top',
    search: "A fan-made catalogue of the off-duty outfits LCK pro players wear. The home page is a lobby of wardrobes, one per player with a nameplate; open one to browse that player's clothes, then open an item to compare the source photo with the matching product, its brand, style and source.",
    foot: "Players' off-duty outfits, updated now and then by fans on a non-profit basis. Info and pictures are for reference only; corrections are always welcome.", disclaimer: 'Disclaimer', contact: 'Contact: Threads',
  },
};
const TYPE_NAMES = {
  zh: {Tee:'T 恤', Outer:'外套', Sweatshirt:'大學 T', Hoodie:'帽 T', Shirt:'襯衫', Pans:'褲子',
       Accessories:'飾品', Shoes:'鞋子', Others:'其他', Knitwear:'針織衣', Pajamas:'睡衣'},
  en: {Tee:'Tees', Outer:'Outerwear', Sweatshirt:'Sweatshirts', Hoodie:'Hoodies', Shirt:'Shirts', Pans:'Pants',
       Accessories:'Accessories', Shoes:'Shoes', Others:'Other', Knitwear:'Knitwear', Pajamas:'Pajamas'},
};
const COLOR_EN = {'黑':'Black', '白':'White', '米／卡其':'Beige / Khaki', '灰':'Grey', '藍':'Blue', '綠':'Green',
  '紅':'Red', '棕':'Brown', '粉':'Pink', '黃':'Yellow'};
const SOURCE_EN = {'直播':'Livestream', '選手社群':"Player's social media", '官方社群':'Official social media',
  '官方影片':'Official video', '官方活動':'Official event', '飯拍':'Fan photo',
  '會員內容':'Members-only content', '線下活動':'Offline event'};
const pickLang = () => {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'zh') return q;
  try { const saved = localStorage.getItem('lang'); if (saved === 'en' || saved === 'zh') return saved; } catch (e) {}
  return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
};
let lang = pickLang();
let loadFailed = false;
const T = () => STRINGS[lang];
const typeZh = t => TYPE_NAMES[lang][t] || t || TYPE_NAMES[lang].Others;
const colorName = c => lang === 'en' ? (COLOR_EN[c] || c) : c;
const sourceName = s => lang === 'en' ? (SOURCE_EN[s] || s) : s;
// Colour field (Notion 顏色) holds English words; the Chinese view shows them in Chinese, the English view as written
const COLOR_ZH = {black:'黑色', white:'白色', gray:'灰色', grey:'灰色', ivory:'象牙白', beige:'米色', cream:'奶油色',
  khaki:'卡其色', navy:'深藍色', blue:'藍色', 'sky blue':'天空藍', green:'綠色', mint:'薄荷綠', red:'紅色', burgundy:'酒紅色',
  brown:'棕色', camel:'駝色', pink:'粉色', yellow:'黃色', orange:'橘色', purple:'紫色', charcoal:'炭灰色', silver:'銀色', gold:'金色'};
const colorField = c => !c ? '' : lang === 'en' ? c
  : c.split(/\s*[,/、]\s*/).map(w => COLOR_ZH[w.trim().toLowerCase()] || w.trim()).join('、');
// English view never shows Chinese product names: keep the English words, brand names and style codes
// already in 品項名稱; when nothing usable is left, fall back to brand + type
const HAN = /[\u3400-\u4dbf\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;
const COLOR_WORDS = /^(black|white|gr[ae]y|ivory|beige|cream|khaki|navy|blue|green|red|brown|pink|yellow|charcoal|mint|burgundy)$/i;
const enItem = i => {
  const raw = i.item || '';
  if (raw && !HAN.test(raw)) return raw;
  const words = raw.replace(/T\s*恤/g, ' ').replace(new RegExp(HAN.source, 'g'), ' ')
    .split(/[\s_\[\]()]+/).map(w => w.replace(/^[-.,:;]+|[-.,:;]+$/g, ''))
    .filter(w => w.length > 1 && !/^\d{1,2}$/.test(w));
  // usable only if a real English word survives (3+ letters, no digits, not just a colour); codes like GN0751 alone don't count
  const useful = words.some(w => !COLOR_WORDS.test(w) && /[A-Za-z]{3}/.test(w) && !/\d/.test(w));
  return useful ? words.join(' ') : [enBrand(i.brand), TYPE_NAMES.en[i.type] || TYPE_NAMES.en.Others].filter(Boolean).join(' ');
};
// Brand names written with Chinese in Notion: English view shows the English form (data stays as is)
const BRAND_EN = {'山本耀司': 'Yohji Yamamoto'};
const enBrand = b => !b || !HAN.test(b) ? b : b
  .replace(new RegExp(Object.keys(BRAND_EN).join('|'), 'g'), m => BRAND_EN[m])
  .replace(/\s*[(（][^)）]*[)）]/g, m => HAN.test(m) ? '' : m)
  .replace(new RegExp(HAN.source, 'g'), '').replace(/\s+/g, ' ').trim();
const brandOf = i => lang === 'en' ? enBrand(i.brand) : i.brand;
const cardSub = i => lang === 'en' ? enItem(i) : (i.item || i.name);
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

// Brass badges on each wardrobe's right door: solid silhouettes, details cut out through a mask
// Each entry: [filled shapes, holes cut out of them]
const leaf = 'M12 10.4C9.8 8.9 8.5 7.5 8.5 5.8c0-1.3 1-2.2 2.1-2.2.7 0 1.1.3 1.4.8.3-.5.7-.8 1.4-.8 1.1 0 2.1.9 2.1 2.2 0 1.7-1.3 3.1-3.5 4.6z';
const BADGES = {
  Zeus: ['<path d="M14.2 1.8 4.6 13.6h6.2L9.2 22.2l10.2-12.4h-6.3z"/>', ''],
  Oner: [[45, 135, 225, 315].map(r => `<path d="${leaf}" transform="rotate(${r} 12 12)"/>`).join('')
        + '<path d="M11.3 13.6h1.4c0 3.2.6 5.6 2.1 7.4l-1 .9c-1.8-2.1-2.5-4.8-2.5-8.3z"/>', ''],
  Faker: ['<path d="M6.2 8.4c0-2 1-3.5 2.4-4.2.6.8 1.3 1.2 2.1 1.2.3-1.1.8-1.8 1.3-2.2.5.4 1 1.1 1.3 2.2.8 0 1.5-.4 2.1-1.2 1.4.7 2.4 2.2 2.4 4.2 0 3.2-2.6 5.4-5.8 5.4s-5.8-2.2-5.8-5.4z"/>'
        + '<path d="M11.3 13.4h1.4V22h-1.4z"/><path d="M11.6 18.2c-2.6.2-4.3-.9-5-2.9 2.6-.3 4.3.8 5 2.9z"/><path d="M12.4 16.8c2.4.1 4-1 4.6-2.8-2.4-.2-4 .9-4.6 2.8z"/>',
        '<path d="M12.5 8.8c-.2-.7-1.2-.9-1.8-.4-.7.6-.5 1.8.5 2.2 1.1.4 2.4-.2 2.7-1.3.3-1.2-.6-2.5-2.1-2.6-1.5 0-2.7 1-2.9 2.4" fill="none" stroke="#000" stroke-width="1" stroke-linecap="round"/><path d="M7.4 11.2c1.3.7 2.8 1 4.6 1s3.3-.3 4.6-1" fill="none" stroke="#000" stroke-width=".9" stroke-linecap="round"/>'],
  Peyz: ['<path d="M12 3.2c1.6 0 2.7.9 3.6 2.4l4.6 7.9c1.8 3.1.1 6.7-3.5 6.7H7.3c-3.6 0-5.3-3.6-3.5-6.7l4.6-7.9c.9-1.5 2-2.4 3.6-2.4z"/>', '<path d="M8.6 20.4v-7.2h6.8v7.2z"/>'],
  Keria: ['<path d="M12 21.2S3.2 15.9 3.2 9.4A5 5 0 0 1 12 6.3a5 5 0 0 1 8.8 3.1c0 6.5-8.8 11.8-8.8 11.8z"/>', ''],
  Doran: ['<path d="M11.2 2.2h1.6v3h-1.6z"/><path d="M4 10.6C4 6.8 7.5 4.4 12 4.4s8 2.4 8 6.2z"/><path d="M5.6 11.9h12.8c0 5-2.9 9-6.4 10.3-3.5-1.3-6.4-5.3-6.4-10.3z"/>', ''],
  Peanut: ['<g transform="rotate(-30 12 12)"><path d="M12 1.8c3.2 0 5.3 2.3 5.3 5.1 0 2-2 3-2 5.1s2 3.1 2 5.1c0 2.8-2.1 5.1-5.3 5.1s-5.3-2.3-5.3-5.1c0-2 2-3 2-5.1s-2-3.1-2-5.1c0-2.8 2.1-5.1 5.3-5.1z"/></g>',
          '<g transform="rotate(-30 12 12)" fill="none" stroke="#000" stroke-width="1.1" stroke-linecap="round"><path d="M10.4 5.4l1 1.4M13 7.2l.8 1.2M10.6 15.4l1 1.4M13.2 17l.8 1.2"/></g>'],
  Gumayusi: ['<circle cx="6.4" cy="6.6" r="3.2"/><circle cx="17.6" cy="6.6" r="3.2"/><circle cx="12" cy="13.4" r="7.6"/>',
            '<circle cx="9" cy="11.6" r="1"/><circle cx="15" cy="11.6" r="1"/><circle cx="12" cy="16" r="3" fill="none" stroke="#000" stroke-width="1"/><path d="M10.7 14.6h2.6L12 16.2z"/>'],
};
const badge = name => {
  const b = BADGES[name]; if (!b) return '';
  const id = 'badge-' + slug(name);
  return `<span class="door-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><defs><mask id="${id}"><rect width="24" height="24" fill="#fff"/><g fill="#000">${b[1]}</g></mask></defs><g mask="url(#${id})">${b[0]}</g></svg></span>`;
};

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
  $('lobbyStats').textContent = T().lead;
  const card = p => {
    const mine = items.filter(i => i.player === p.name);
    const peek = mine.filter(cover).slice(0, 6);
    // The row is written twice so the leftward scroll can loop without a seam
    const strip = peek.map(i => `<img data-src="${esc(cover(i))}" alt="">`).join('');
    const inside = peek.length ? `<div class="track" style="--dur:${peek.length * 2.8}s">${strip}${strip}</div>`
                               : mine.slice(0, 3).map(i => ph(i.type)).join('');
    return `<a class="wardrobe" href="#${esc(slug(p.name))}" aria-label="${esc(T().wardrobeLabel(p.name, mine.length))}">
      <div class="cab"><span class="plate"><span>${esc(p.name)}</span></span>
        <div class="inside">${inside}</div>
        <div class="doors"><span class="door l"></span><span class="door r">${badge(p.name)}</span></div>
      </div>
      </a>`;
  };
  $('wardrobes').innerHTML = rows.map(r => `<div class="row">${r.map(card).join('')}</div>`).join('');
  loadImgs($('wardrobes'), 'covers');
}

function closet(p) {
  const mine = DATA.items.filter(i => i.player === p.name);
  const types = [...new Set(mine.map(i => i.type).filter(Boolean))].sort((a, b) => typeRank(a) - typeRank(b));
  if (filter !== 'all' && !types.includes(filter)) filter = 'all';
  const colors = COLORS.map(c => c[0]).filter(c => mine.some(i => i.colors.includes(c)));
  if (cfilter !== 'all' && !colors.includes(cfilter)) cfilter = 'all';
  $('closetName').innerHTML = `<span>${esc(T().closet(p.name))}</span>`;
  $('chips').innerHTML = [['all', T().all], ...types.map(t => [t, typeZh(t)])]
    .map(([v, l]) => `<button class="chip" type="button" data-type="${esc(v)}" aria-pressed="${v === filter}">${esc(l)}</button>`).join('');
  $('colorChips').innerHTML = colors.length ? [['all', T().allColors], ...colors.map(c => [c, colorName(c)])]
    .map(([v, l]) => `<button class="dot${v === 'all' ? ' all' : ''}" type="button" data-color="${esc(v)}" aria-pressed="${v === cfilter}" aria-label="${esc(l)}" title="${esc(l)}"${v === 'all' ? '' : ` style="--c:${swatch(v)}"`}></button>`).join('')
    + `<span class="dot-label">${esc(cfilter === 'all' ? T().allColors : T().colorIs(colorName(cfilter)))}</span>` : '';
  const shown = mine.filter(i => (filter === 'all' || i.type === filter) && (cfilter === 'all' || i.colors.includes(cfilter)));
  $('rack').innerHTML = shown.length ? shown.map(i => `
    <button class="garment" type="button" data-id="${esc(i.id)}">
      <div class="pic">${cover(i) ? `<img data-src="${esc(cover(i))}" alt="${esc(i.name)}">` : ph(i.type)}</div>
      <div class="cap"><b>${esc(brandOf(i) || T().brandTbc)}</b><small>${esc(cardSub(i))}</small></div>
    </button>`).join('') : `<p class="empty">${esc(T().empty)}</p>`;
  loadImgs($('rack'), slug(p.name));
}

// Each item has its own address, #<player>/<last 8 characters of its id>, so it can be shared
// and the phone's Back button closes the item instead of leaving the wardrobe.
const itemKey = i => i.id.slice(-8);
const parseHash = () => {
  let h = location.hash.slice(1);
  try { h = decodeURIComponent(h); } catch (e) {}
  const [page, key] = h.split('/');
  const player = DATA.players.find(x => slug(x.name) === page);
  return {page, player, item: player && key ? DATA.items.find(i => i.player === player.name && itemKey(i) === key) : undefined};
};
function syncItem() {
  const {item} = parseHash();
  if (item) openItem(item);
  else if ($('detail').open) $('detail').close();
}

// Share one item: the system share sheet on phones, otherwise copy its link. Never touches the page's own address.
const itemUrl = i => `${location.origin}${location.pathname}?lang=${lang}#${slug(i.player)}/${itemKey(i)}`;
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
  // Older browsers: copy from a hidden field, placed inside the open dialog because the page behind it is inert
  const box = Object.assign(document.createElement('textarea'), {value: text, readOnly: true});
  box.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  const back = document.activeElement;
  $('detail').append(box); box.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) {}
  box.remove(); if (back) back.focus({preventScroll: true});
  return ok;
}
async function shareItem(btn) {
  const i = DATA.items.find(x => x.id === btn.dataset.share); if (!i) return;
  const url = itemUrl(i);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({title: $('dName').textContent, url}); return; }
    catch (e) { if (e.name === 'AbortError') return; }   // cancelled by the visitor: nothing to do
  }
  if (!await copyText(url)) { prompt(T().share, url); return; }
  btn.textContent = T().copied;
  clearTimeout(btn.timer);
  btn.timer = setTimeout(() => { btn.textContent = T().share; }, 1800);
}

function openItem(i) {
  const shots = (list, t) => list.length ? list.map(s => `<img data-src="${esc(s)}" alt="">`).join('') : ph(t);
  $('dSrc').innerHTML = shots(i.src, i.type);
  $('dImg').innerHTML = shots(i.img, i.type);
  $('dPlayer').textContent = i.player;
  // The player's name is already shown above, so drop it from the start of the item name
  const short = i.name.replace(new RegExp('^\\s*' + i.player.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+', 'i'), '').trim();
  const t = T(), en = lang === 'en';
  // English view: the product name (usually English already) is the title; notes show only when an English one exists
  $('dName').textContent = en ? enItem(i) : (short || i.name);
  const facts = [[t.fBrand, brandOf(i)], [t.fStyle, en ? '' : i.item],
    [t.fColor, colorField(i.color)], [t.fType, typeZh(i.type)],
    [t.fSource, i.origin || sourceName(i.srcType)], [t.fDate, i.srcDate], [t.fNote, en ? i.noteEn : i.note]].filter(f => f[1]);
  $('dFacts').innerHTML = facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const links = [[t.viewSource, safeUrl(i.srcUrl)], [t.viewPost, safeUrl(i.post)]].filter(l => l[1]);
  $('dLinks').innerHTML = links.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a>`).join('')
    + `<button type="button" data-share="${esc(i.id)}">${esc(t.share)}</button>`;
  loadImgs($('detail'), slug(i.player));
  document.documentElement.classList.add('locked');   // keep the page behind still while the item is open
  if (!$('detail').open) $('detail').showModal();
  $('detail').scrollTop = 0;
}

// Text written in the page itself: elements carry data-t="key"; the disclaimer has one block per language
function applyLang() {
  const t = T();
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
  document.title = t.title;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t[el.dataset.t];
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t[el.dataset.tLabel]);
  for (const el of document.querySelectorAll('[data-lang]')) el.hidden = el.dataset.lang !== lang;
  $('langBtn').setAttribute('aria-label', t.switchLabel);
  if (loadFailed) $('lobbyStats').textContent = t.loadFail;
  const meta = document.querySelector('meta[name="claude:search"]');
  if (meta) meta.content = t.search;
}

let shownPage = '';   // the wardrobe on screen, '' for the lobby and the disclaimer
function route() {
  const {page, player: p} = parseHash();
  const about = page === 'about';
  shownPage = p ? page : '';
  $('lobby').hidden = !!p || about;
  $('closet').hidden = !p;
  $('about').hidden = !about;
  if (p) closet(p); else if (!about) lobby();
  scrollTo(0, 0);
  syncItem();
}

$('langBtn').addEventListener('click', () => {
  lang = lang === 'en' ? 'zh' : 'en';
  try { localStorage.setItem('lang', lang); } catch (e) {}
  applyLang();
  if (DATA.players.length) { const y = scrollY; route(); scrollTo(0, y); }
});
applyLang();

$('chips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  filter = b.dataset.type; route();
});
$('colorChips').addEventListener('click', e => {
  const b = e.target.closest('[data-color]'); if (!b) return;
  cfilter = b.dataset.color; route();
});
$('dLinks').addEventListener('click', e => {
  const b = e.target.closest('[data-share]'); if (b) shareItem(b);
});
addEventListener('scroll', () => { $('toTop').hidden = scrollY < 600; }, {passive: true});
$('toTop').addEventListener('click', () => scrollTo({top: 0, behavior: 'smooth'}));
$('rack').addEventListener('click', e => {
  const g = e.target.closest('.garment'); if (!g) return;
  const i = DATA.items.find(x => x.id === g.dataset.id); if (!i) return;
  history.pushState({item: true}, '', `#${slug(i.player)}/${itemKey(i)}`);
  openItem(i);
});
document.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
  else if (e.target.tagName === 'DIALOG') e.target.close();   // click on backdrop
});
$('detail').addEventListener('close', () => {
  document.documentElement.classList.remove('locked');
  const {page, item} = parseHash();
  if (!item) return;                                   // closed by Back: the address has already changed
  if (history.state && history.state.item) history.back();
  else history.replaceState(null, '', '#' + page);     // opened from a shared link: stay in this wardrobe
});
addEventListener('hashchange', () => {
  const {page, player} = parseHash();
  // Opening or closing an item in the same wardrobe keeps the filters and the scroll position
  if (player && page === shownPage) return syncItem();
  filter = 'all'; cfilter = 'all'; route();
});
addEventListener('claude:export', e => e.detail.setRows('#rack', DATA.items.map(i => ({
  選手: i.player, 名稱: i.name, 品牌: i.brand, 款式: i.item, 類型: typeZh(i.type), 出處: i.srcType, 日期: i.srcDate}))));

fetch('data.json', {cache: 'no-cache'}).then(r => r.json()).then(d => { d.items.forEach(i => { i.colors = colorsOf(i); }); d.items.sort(byTypeThenItem); DATA = d; route(); })
  .catch(() => { loadFailed = true; $('lobbyStats').textContent = T().loadFail; });
}
