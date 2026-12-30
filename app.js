/* みらいのわたし — はるか用。記録はこのスマホの中だけ（localStorage） */
'use strict';
const APP_VERSION = '1.2.0';
const KEY = 'mirai_v1'; // 変えると記録が消えるので変えない
const PER_DAY = 10;

/* ---------- 保存 ---------- */
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { s = {}; }
  s.days = s.days || {};
  s.aff = s.aff || window.DEFAULT_AFF.slice();
  s.goals = s.goals || window.DEFAULT_GOALS.slice();
  if (s.goalsVer !== window.GOALS_VER) { s.goals = window.DEFAULT_GOALS.slice(); s.goalsVer = window.GOALS_VER; }
  s.habits = s.habits || window.DEFAULT_HABITS.slice();
  s.help = s.help || window.DEFAULT_HELP.slice();
  s.alone = s.alone || window.DEFAULT_ALONE.slice();
  s.rate = s.rate || 0.8;
  s.gap = s.gap == null ? 4 : s.gap;
  s.cursor = s.cursor || 0;          // 今日の10個のはじまり
  s.cursorDate = s.cursorDate || '';
  return s;
}
let S = load();
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

/* ---------- 日付 ---------- */
function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function today() { return ymd(new Date()); }
function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
const WD = ['日', '月', '火', '水', '木', '金', '土'];
function jp(s) { const d = new Date(s + 'T12:00:00'); return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + WD[d.getDay()] + '）'; }
function day(s) { if (!S.days[s]) S.days[s] = {}; return S.days[s]; }
function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

/* ---------- 今日の10個（全部見終わった次の日に、続きへ進む） ---------- */
function todaySet() {
  const t = today(), n = S.aff.length;
  if (S.cursorDate !== t) {
    if (S.cursorDate && S.days[S.cursorDate] && S.days[S.cursorDate].affDone) S.cursor = (S.cursor + PER_DAY) % n;
    S.cursorDate = t; save();
  }
  if (S.cursor >= n) S.cursor = 0;
  const out = [];
  for (let i = 0; i < Math.min(PER_DAY, n); i++) out.push((S.cursor + i) % n);
  return out;
}

/* ---------- 読み上げ ---------- */
// iPhone は「声を指定する」「止めてすぐ話す」と無音になることがあるので、言葉（日本語）だけ指定する
let speakTimer = null;
function speak(text, onend) {
  if (!('speechSynthesis' in window)) { alert('このスマホでは読み上げが使えません'); return; }
  const ss = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(text.replace(/[「」]/g, ''));
  u.lang = 'ja-JP';
  u.rate = S.rate; u.pitch = 1; u.volume = 1;
  let ended = false;
  const done = () => { if (ended) return; ended = true; onend && onend(); };
  u.onend = done;
  u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') done(); };
  clearTimeout(speakTimer);
  if (ss.speaking || ss.pending) { ss.cancel(); speakTimer = setTimeout(() => ss.speak(u), 250); }
  else { ss.resume(); ss.speak(u); }
}
function stopSpeak() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }

/* ---------- 画面のしくみ ---------- */
const TABS = [
  ['asa', '🌅', '朝'], ['kotoba', '✨', 'ことば'], ['kimochi', '💗', '気持ち'], ['yoru', '🌙', '夜'], ['kiroku', '📅', '記録']
];
let tab = 'asa', sub = '', nightDate = null, cardIdx = 0, feel = null;
const $ = s => document.querySelector(s);
function esc(t) { return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([k, i, l]) =>
    `<button data-tab="${k}" class="${tab === k ? 'on' : ''}"><span>${i}</span>${l}</button>`).join('');
}
function render() {
  renderTabs();
  const f = { asa: vAsa, kotoba: vKotoba, kimochi: vKimochi, yoru: vYoru, kiroku: vKiroku }[tab];
  $('#app').innerHTML = f();
  window.scrollTo(0, 0);
  fitPages();
}
// 1枚のスライドに全部が入るよう、文字の大きさを自動で小さくする
function fitPages() {
  document.querySelectorAll('.page').forEach(p => {
    let fs = 18; p.style.setProperty('--fs', fs + 'px');
    while (p.scrollHeight > p.clientHeight + 1 && fs > 12) { fs -= 0.5; p.style.setProperty('--fs', fs + 'px'); }
  });
}
window.addEventListener('resize', () => fitPages());

/* ---------- 朝 ---------- */
const QUESTIONS = [
  '未来のわたしなら、今日なにを選ぶ？',
  '1年後のわたしが「やってよかった」と思う、今日の1つは？',
  '今日、望む未来に近づく1つは？',
  '迷ったら「望む未来に近づく？」で決める。今日いちばん大事なことは？',
  '年収10億円のわたしなら、今日どんな返事をする？'
];
function vAsa() {
  const t = today(), d = day(t);
  const q = QUESTIONS[hash(t) % QUESTIONS.length];
  const word = S.aff[hash(t + 'w') % S.aff.length];
  const done = S.habits.filter((_, i) => d.habits && d.habits[i]).length;
  return `
  <header class="top"><div class="date">${jp(t)}</div><h1>おはよう、はるか🌸</h1></header>
  <button class="btn note-btn" data-act="openSlides">📖 わたしのノートをひらく<small>目標3ページ・アファメーション</small></button>
  <button class="big-sun ${d.morning ? 'done' : ''}" data-act="sun">
    ${d.morning ? '✨ 今日もいいことが<br>たくさん起こる！ ✨' : '☀️ タップして言う<br><b>「今日もいいことが<br>たくさん起こる！」</b>'}
  </button>
  <section class="card">
    <h2>きょうの問い</h2>
    <p class="q">${esc(q)}</p>
    <input class="in" data-day="${t}" data-f="q" placeholder="ひとことでOK" value="${esc(d.q || '')}">
  </section>
  <section class="card">
    <h2>朝の習慣 <small>${done}/${S.habits.length}</small></h2>
    ${S.habits.map((h, i) => `<button class="chk ${d.habits && d.habits[i] ? 'on' : ''}" data-act="habit" data-i="${i}"><span class="box">${d.habits && d.habits[i] ? '✔' : ''}</span>${esc(h)}</button>`).join('')}
    ${done >= Math.ceil(S.habits.length / 2) ? '<p class="praise">🌷 半分できたら十分。今日のわたし、えらい！</p>' : ''}
  </section>
  <section class="card word">
    <h2>きょうのことば</h2>
    <p>${esc(word)}</p>
    <button class="btn soft" data-act="say" data-text="${esc(word)}">🔊 読み上げる</button>
  </section>
  <button class="btn main" data-tab="kotoba">✨ 今日の10個のことばへ</button>`;
}

/* ---------- ことば ---------- */
function vKotoba() {
  if (sub === 'slides') return vSlides();
  if (sub === 'goals') return vGoals();
  const set = todaySet(), d = day(today());
  if (cardIdx >= set.length) cardIdx = set.length - 1;
  const n = set[cardIdx];
  const seen = d.affSeen || 0;
  return `
  <header class="top"><h1>今日の10個のことば</h1>
    <div class="seg"><button data-act="slides">スライド</button><button class="on">今日の10個</button><button data-act="goals">目標</button></div></header>
  <div class="aff-card" data-act="next">
    <div class="aff-no">${cardIdx + 1} / ${set.length}　<small>（${n + 1}番）</small></div>
    <p class="aff-text">${esc(S.aff[n])}</p>
    <div class="aff-hint">タップで次へ</div>
  </div>
  <div class="row">
    <button class="btn soft" data-act="prev" ${cardIdx === 0 ? 'disabled' : ''}>◀ 前へ</button>
    <button class="btn soft" data-act="say" data-text="${esc(S.aff[n])}">🔊 読む</button>
    <button class="btn soft" data-act="next">次へ ▶</button>
  </div>
  <div class="dots">${set.map((_, i) => `<i class="${i <= Math.max(seen - 1, cardIdx) ? 'on' : ''}"></i>`).join('')}</div>
  ${d.affDone ? '<p class="praise center">🌸 今日の10個、ぜんぶ読めました。明日は続きの10個が出ます。</p>' : ''}
  <section class="card">
    <h2>🌙 聞きながら寝る</h2>
    <p class="note">画面を見なくて大丈夫。ゆっくり読み上げるので、心の中でくり返すだけ。そのまま寝てしまってもOKです。</p>
    <button class="btn main" data-act="sleep" data-mode="today">今日の10個を聞く</button>
    <button class="btn soft" data-act="sleep" data-mode="all">ぜんぶ（${S.aff.length}個）を聞く</button>
    <button class="btn soft" data-act="sleep" data-mode="goals">目標を聞く</button>
  </section>`;
}
/* ノートのスライド：目標3ページ → アファメーション */
function slidePages() {
  const groups = []; let cur = null;
  S.goals.forEach(g => {
    if (g.startsWith("##")) { cur = { title: g.replace(/^#+\s*/, ""), items: [] }; groups.push(cur); }
    else { if (!cur) { cur = { title: "目標", items: [] }; groups.push(cur); } cur.items.push({ t: g }); }
  });
  const pages = [], MAXG = 12, MARK = ["①", "②", "③", "④"];
  groups.forEach((g, gi) => {
    const parts = Math.max(1, Math.ceil(g.items.length / MAXG)), size = Math.ceil(g.items.length / parts);
    for (let k = 0; k < parts; k++) pages.push({ kind: "goal", title: g.title + (/♡/.test(g.title) ? "" : " ♡") + (parts > 1 ? " " + MARK[k] : ""), label: (gi + 1) + "枚目" + (parts > 1 ? MARK[k] : ""), items: g.items.slice(k * size, (k + 1) * size) });
  });
  const per = 7;
  for (let i = 0; i < S.aff.length; i += per) pages.push({ kind: "aff", title: "アファメーション " + (i + 1) + "〜" + Math.min(i + per, S.aff.length), label: "言葉" + (i + 1) + "〜", items: S.aff.slice(i, i + per).map((t, j) => ({ t, n: i + j + 1 })) });
  return pages;
}
const SEG_SLIDES = "<div class=\"seg\"><button class=\"on\">スライド</button><button data-act=\"cards\">今日の10個</button><button data-act=\"goals\">目標</button></div>";
function vSlides() {
  const pages = slidePages();
  return `
  <header class="top slim">${SEG_SLIDES}
    <div class="jump">${pages.map((p, i) => `<button data-act="jump" data-i="${i}">${p.label}</button>`).join('')}</div></header>
  <div class="slides" id="slides">${pages.map((p, i) => `
    <article class="page ${p.kind}">
      <div class="pno">${i + 1} / ${pages.length}</div>
      <h2>${esc(p.title)}</h2>
      <ul>${p.items.map(x => `<li>${x.n ? `<b>${x.n}</b>` : '・'}<span>${esc(x.t)}</span></li>`).join('')}</ul>
    </article>`).join('')}</div>
  <p class="note center">← 指で横にすべらせて、めくれます →</p>`;
}
function vGoals() {
  let html = '', open = false;
  S.goals.forEach(g => {
    if (g.startsWith('##')) { if (open) html += '</ul>'; html += `<h3>${esc(g.replace(/^#+\s*/, ''))}</h3><ul class="goals">`; open = true; }
    else { if (!open) { html += '<ul class="goals">'; open = true; } html += `<li>${esc(g)}</li>`; }
  });
  if (open) html += '</ul>';
  return `
  <header class="top"><h1>眺めながらニタニタする♡</h1>
    <div class="seg"><button data-act="slides">スライド</button><button data-act="cards">今日の10個</button><button class="on">目標</button></div></header>
  <section class="card goalsbox">${html}</section>
  <button class="btn soft" data-act="sleep" data-mode="goals">🔊 目標を聞く</button>`;
}

/* ---------- 聞きながら寝る ---------- */
let sleepList = [], sleepI = 0, sleepTimer = null, sleeping = false;
function startSleep(mode) {
  if (mode === 'today') sleepList = todaySet().map(i => S.aff[i]);
  else if (mode === 'all') sleepList = S.aff.slice();
  else sleepList = S.goals.filter(g => !g.startsWith('##'));
  sleepList = sleepList.concat(['今日も一日、ありがとう。1年後のわたしとして、今日をふり返ってみましょう。おやすみなさい。']);
  sleepI = 0; sleeping = true;
  const el = $('#sleep'); el.hidden = false;
  el.innerHTML = `<p id="sleep-text"></p><div id="sleep-count"></div><button class="btn dark" data-act="wake">とめる</button>`;
  if (mode === 'today') { const d = day(today()); d.affDone = true; d.affSeen = PER_DAY; save(); }
  playNext();
}
function playNext() {
  if (!sleeping) return;
  if (sleepI >= sleepList.length) { setTimeout(stopSleep, 1500); return; }
  const t = sleepList[sleepI];
  $('#sleep-text').textContent = t;
  $('#sleep-count').textContent = (sleepI + 1) + ' / ' + sleepList.length;
  speak(t, () => { sleepI++; sleepTimer = setTimeout(playNext, S.gap * 1000); });
}
function stopSleep() {
  sleeping = false; clearTimeout(sleepTimer); stopSpeak();
  $('#sleep').hidden = true; render();
}

/* ---------- 気持ち ---------- */
const FEELS = {
  '寂しい': ['寂しいって感じるのは、それだけ人を大切にしているから。', '今日は、わたしがわたしのいちばんの味方でいよう。'],
  '疲れた': ['それだけがんばってたんだよね。', 'ごはんは簡単でいい。掃除は明日でいい。ママが元気でいることが、いちばん大事。'],
  'イライラ': ['イライラするのは、余裕がなくなるくらいがんばっているサイン。', 'ゆっくり深呼吸を3回。どうにかなる、ちゃんとなる。'],
  '悲しい': ['悲しい気持ちも、ちゃんと受け止めていい。', 'これも何かの意味があって起こったこと。悪いことのあとには、必ずいいことが来る。'],
  '大事にされてない感じ': ['大事にされたいって思うのは、自然なことだよ。', 'まずは、わたしがわたしを大事にしよう。わたしは、愛され大切にされる人。'],
  '不安': ['どうにかなる、ちゃんとなる。', 'チャンスは必ず来る。わたしはラッキーで、強運。'],
  'うれしい': ['その気持ち、ちゃんと味わってね。', 'いいことは、まだまだたくさん起こる。']
};
function vKimochi() {
  if (sub === "bal") return vBalance();
  const msg = feel ? FEELS[feel] : null;
  const tip = feel ? (['疲れた', '寂しい', 'イライラ'].includes(feel) ? S.alone[hash(today() + feel) % S.alone.length] : null) : null;
  return `
  <header class="top"><h1>今の気持ちは？</h1><p class="note">責めなくていい。気づくだけで十分です。</p></header>
  <div class="feels">${Object.keys(FEELS).map(k => `<button class="feel ${feel === k ? 'on' : ''}" data-act="feel" data-k="${k}">${k}</button>`).join('')}</div>
  ${msg ? `<section class="card msg"><p>${esc(msg[0])}</p><p>${esc(msg[1])}</p>
    ${tip ? `<p class="tip">💡 ひとり時間に：${esc(tip)}</p>` : ''}
    ${feel === 'うれしい' ? '<button class="btn soft" data-act="toGood">🌙 今日の良かったことに書く</button>' : ''}
    <button class="btn soft" data-act="say" data-text="${esc(msg.join('。'))}">🔊 読み上げる</button></section>` : ''}
  <button class="btn main" data-act="balOpen">⚖️ 男性性・女性性バランスチェック</button>
  <section class="card mayou">
    <h2>迷った時は</h2>
    <p class="q">それは、望む未来に近づく？</p>
    <p class="note">損しないか・嫌われないかではなく、未来のわたしが選ぶほうへ。迷っている時間がいちばん高くつく。</p>
  </section>
  <section class="card">
    <h2>ひとり時間にやりたいこと</h2>
    <ul class="plain">${S.alone.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
  </section>
  <section class="card">
    <h2>「助けて」と言っていい</h2>
    <p class="note">押すと、頼み方と、そのまま送れる文が出ます。</p>
    ${S.help.map((a, i) => helpItem(a, i)).join('')}
    <p class="note">頼るのも、自分を大事にすること。</p>
  </section>`;
}


/* ---------- 男性性・女性性のバランスチェック（はるか式：1〜8＝男性性／9〜14＝女性性） ---------- */
const BAL_ITEMS = [
  "たくさん自分を褒めている", "食べたいものを食べている", "食べたくないものは食べない", "行きたい時にトイレに行く",
  "食べたいコンビニスイーツを全部買う", "やる気が起きない時は休憩する", "今日やるべき分が終わらなくても、眠かったら寝る",
  "1日何もしない、ぼーっとした日を（意識的に）作る",
  "ずっと見たかった映画を、1人で見に行く", "気になっていたカフェで、好きな本を読む", "今日の目標を決めて、実行してみる",
  "携帯を触らず、1人で楽しく過ごす", "夜寝る前に、今日できたことを書き出す", "深呼吸をして、落ち着く癖をつけている"
];
const MALE_N = 8;
function balResult(c) {
  const m = BAL_ITEMS.slice(0, MALE_N).filter((_, i) => c[i]).length;
  const f = BAL_ITEMS.slice(MALE_N).filter((_, i) => c[i + MALE_N]).length;
  const mr = m / MALE_N, fr = f / (BAL_ITEMS.length - MALE_N), diff = mr - fr;
  let type, title, text;
  if (Math.abs(diff) < 0.25) { type = "ok"; title = "バランス、ばっちりです🌸"; text = "男性性と女性性のバランスがとれています。この調子で、自分に無償の愛をあげ続けてくださいね。"; }
  else if (diff > 0) { type = "male"; title = "今は「男性性」が優位です"; text = "最初は「よっしゃやるぞ」となっても、途中で疲れて「あれ？なんのためにやってたんだっけ？」となりやすい状態です。9番から下の、できていないことを徹底してやってみてください👍"; }
  else { type = "female"; title = "今は「女性性」が優位です"; text = "自分をゆるめることは、とても上手にできています。ここに「やると決めたことをやる」力が加わると、もっと前に進めます。1〜8番の、できていないことをやってみてください👍"; }
  const todo = BAL_ITEMS.map((t, i) => ({ t, i })).filter(x => !c[x.i] && (type === "female" ? x.i < MALE_N : x.i >= MALE_N));
  return { m, f, mr, fr, type, title, text, todo };
}
function vBalance() {
  const d = day(today()); d.bal = d.bal || {};
  const c = d.bal, r = balResult(c);
  const last = Object.keys(S.days).sort().reverse().find(k => k !== today() && S.days[k].balDone);
  return `
  <header class="top"><button class="back" data-act="feelback">◀ 気持ちにもどる</button>
    <h1>男性性・女性性バランスチェック</h1>
    <p class="note">できていることを、タップしてください。</p></header>
  <section class="card">
    ${BAL_ITEMS.map((t, i) => `<button class="chk ${c[i] ? "on" : ""}" data-act="bal" data-i="${i}"><span class="box">${c[i] ? "✔" : ""}</span>${i + 1}. ${esc(t)}</button>`).join("")}
  </section>
  <button class="btn main" data-act="balShow">結果を見る</button>
  ${d.balDone ? `<section class="card msg" id="balres">
    <p>${r.title}</p>
    <div class="bars"><div><span>男性性</span><i style="width:${Math.round(r.mr * 100)}%"></i><b>${r.m}/${MALE_N}</b></div>
      <div><span>女性性</span><i class="f" style="width:${Math.round(r.fr * 100)}%"></i><b>${r.f}/${BAL_ITEMS.length - MALE_N}</b></div></div>
    <p class="tip">${esc(r.text)}</p>
    ${r.todo.length ? `<h2>まずはここから</h2><ul class="plain">${r.todo.map(x => `<li>${x.i + 1}. ${esc(x.t)}</li>`).join("")}</ul>` : ""}
  </section>` : ""}
  ${last ? `<p class="note center">前回（${jp(last)}）：${balResult(S.days[last].bal || {}).title}</p>` : ""}`;
}

/* ---------- 「助けて」の頼み方 ---------- */
let helpOpen = null;
const HELP_TIPS = [
  'ぜんぶ自分でやらなくていい。ママが元気でいることが、家族のいちばんの幸せ。',
  '「何を」「どのくらい」をはっきり言うと、相手も手伝いやすい（例：30分だけ、お風呂の間だけ）。',
  'してもらえたら「ありがとう、助かった！」と伝える。次も頼みやすくなります。'
];
function helpInfo(name) {
  if (/夫|だんな|旦那/.test(name)) return { lines: ['今日ちょっと疲れてて、30分だけ子どもたちを見てもらえる？', 'お風呂の間だけ、子どもたちをお願いしてもいい？', '話を聞いてほしいだけなんだけど、5分だけいい？', '今日の夜ごはん、簡単なものにしてもいいかな？'] };
  if (/ママ|パパ|母|父/.test(name)) return { lines: ['今週どこかで、子どもたちを2時間くらい見てもらえないかな？', '最近ちょっとバタバタで疲れてて…ごはんを食べに行ってもいい？', '少しだけ話を聞いてほしいな。今度電話してもいい？'] };
  if (/ファミリーサポート|ファミサポ/.test(name)) return {
    about: 'ファミリーサポートは、市や区がやっている「子育ての助け合い」のしくみです。登録しておくと、地域の方に子どもの送り迎えや、少しの時間の預かりをお願いできます（1時間あたり数百円〜千円くらいのところが多いです）。',
    steps: ['お住まいの市・区の「ファミリーサポートセンター」を調べる', '電話かホームページで、説明会・登録の日を聞く', '登録して、担当の方と顔合わせをする', '預けたい日が決まったら、センターに連絡して予約'],
    search: 'ファミリーサポートセンター 登録 方法',
    lines: ['ファミリーサポートの登録をしたいのですが、説明会や手続きの日を教えてください。'] };
  return { lines: ['ちょっと話を聞いてほしいことがあって…今度少し時間もらえる？', '最近ちょっといっぱいいっぱいで。少しだけ手伝ってもらえると、すごく助かります。'] };
}
function helpItem(name, i) {
  const open = helpOpen === name, h = helpInfo(name);
  return `<div class="help" id="help-${i}"><button class="help-name ${open ? 'on' : ''}" data-act="helpOpen" data-k="${esc(name)}" data-i="${i}">${esc(name)}<span>${open ? '▲' : '頼み方を見る ▼'}</span></button>
  ${open ? `<div class="help-body">
    ${h.about ? `<p>${esc(h.about)}</p>` : ''}
    ${h.steps ? `<h3>はじめ方</h3><ol>${h.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    ${h.search ? `<a class="btn soft" href="https://www.google.com/search?q=${encodeURIComponent(h.search)}" target="_blank" rel="noopener">🔍 調べる（市や区の名前を足すと早いです）</a>` : ''}
    <h3>そのまま送れる言葉</h3>
    ${h.lines.map(l => `<div class="say"><p>「${esc(l)}」</p><div class="row"><button class="btn soft" data-act="copy" data-text="${esc(l)}">コピー</button><a class="btn soft" href="https://line.me/R/share?text=${encodeURIComponent(l)}">LINEで送る</a></div></div>`).join('')}
    <h3>頼むときのコツ</h3><ul class="plain">${HELP_TIPS.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
  </div>` : ''}</div>`;
}

/* ---------- 夜 ---------- */
function vYoru() {
  const t = today(), dt = nightDate || t, d = day(dt);
  const y = addDays(t, -1);
  return `
  <header class="top"><h1>今日もおつかれさま🌙</h1>
    <div class="seg"><button class="${dt === t ? 'on' : ''}" data-act="night" data-d="${t}">今日</button><button class="${dt === y ? 'on' : ''}" data-act="night" data-d="${y}">昨日の分</button></div>
    <p class="note">寝落ちした日は、次の朝に「昨日の分」で大丈夫。<br>キーボードの🎤マイクを押して、話すだけでOKです。</p></header>
  ${[['good', '🌷 今日の良かったこと'], ['praise', '👏 自分ほめ'], ['thanks', '🙏 感謝']].map(([f, l]) => `
  <section class="card">
    <h2>${l}</h2>
    <textarea class="in" data-day="${dt}" data-f="${f}" rows="3" placeholder="ひとことでOK">${esc(d[f] || '')}</textarea>
  </section>`).join('')}
  <section class="card">
    <h2>布団の中で（画面は見なくてOK）</h2>
    <p class="note">1年後のわたしとして、今日をふり返る。<br>「あの日、あれを選んでよかった」と思い描くだけ。</p>
    <button class="btn main" data-act="sleep" data-mode="today">🌙 今日の10個を聞きながら寝る</button>
  </section>`;
}

/* ---------- 記録・設定 ---------- */
let calMonth = null;
function vKiroku() {
  if (sub === 'settings') return vSettings();
  const now = new Date(); if (!calMonth) calMonth = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
  const m = new Date(calMonth + 'T12:00:00'), Y = m.getFullYear(), M = m.getMonth();
  const first = new Date(Y, M, 1).getDay(), last = new Date(Y, M + 1, 0).getDate();
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<div></div>';
  for (let dd = 1; dd <= last; dd++) {
    const k = ymd(new Date(Y, M, dd)), d = S.days[k] || {};
    const night = d.good || d.praise || d.thanks;
    cells += `<div class="cell ${k === today() ? 'today' : ''}"><b>${dd}</b><span>${d.morning ? '☀️' : ''}${d.affDone || d.affSeen ? '✨' : ''}${night ? '🌙' : ''}</span></div>`;
  }
  const list = Object.keys(S.days).sort().reverse().filter(k => S.days[k].praise || S.days[k].good || S.days[k].thanks).slice(0, 30);
  return `
  <header class="top"><h1>わたしの記録</h1></header>
  <section class="card">
    <div class="calhead"><button data-act="cal" data-n="-1">◀</button><b>${Y}年${M + 1}月</b><button data-act="cal" data-n="1">▶</button></div>
    <div class="cal">${WD.map(w => `<div class="wd">${w}</div>`).join('')}${cells}</div>
    <p class="note">☀️ 朝の宣言　✨ ことば　🌙 夜の記録</p>
  </section>
  <section class="card">
    <h2>これまでの、わたし</h2>
    ${list.length ? list.map(k => { const d = S.days[k]; return `<div class="past"><div class="pd">${jp(k)}</div>
      ${d.good ? `<p>🌷 ${esc(d.good)}</p>` : ''}${d.praise ? `<p>👏 ${esc(d.praise)}</p>` : ''}${d.thanks ? `<p>🙏 ${esc(d.thanks)}</p>` : ''}</div>`; }).join('') : '<p class="note">夜に書いたことが、ここにたまっていきます。</p>'}
  </section>
  <button class="btn soft" data-act="settings">⚙️ 設定（ことば・目標・習慣を直す）</button>
  <p class="ver">ver.${APP_VERSION}</p>`;
}
function vSettings() {
  const ta = (k, label, note) => `<section class="card"><h2>${label}</h2><p class="note">${note}</p>
    <textarea class="in big" data-list="${k}" rows="8">${esc(S[k].join('\n'))}</textarea></section>`;
  return `
  <header class="top"><button class="back" data-act="back">◀ 記録にもどる</button><h1>設定</h1>
  <p class="note">1行に1つ書きます。書きかえると、すぐに保存されます。</p></header>
  <section class="card"><h2>読み上げ</h2>
    <label class="rng">はやさ <input type="range" min="0.5" max="1.2" step="0.05" value="${S.rate}" data-set="rate"> <span>${S.rate}</span></label>
    <label class="rng">1つごとの間（秒） <input type="range" min="1" max="10" step="1" value="${S.gap}" data-set="gap"> <span>${S.gap}</span></label>
    <button class="btn soft" data-act="say" data-text="私は無限の愛と豊かさに包まれています。">🔊 ためしに聞く</button></section>
  ${ta('aff', 'アファメーション', `今は${S.aff.length}個。1日10個ずつ順番に出ます。`)}
  ${ta('goals', '目標（眺めながらニタニタする♡）', '「## 」で始まる行は見出しになります。')}
  ${ta('habits', '朝の習慣', '')}
  ${ta('alone', 'ひとり時間にやりたいこと', '')}
  ${ta('help', '「助けて」と言える人・場所', '')}
  <button class="btn soft" data-act="restart">ことばを1番から出し直す</button>`;
}

/* ---------- 操作 ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tab],[data-act]');
  if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; sub = ''; feel = null; nightDate = null; stopSpeak(); render(); return; }
  const a = b.dataset.act, t = today();
  if (a === 'sun') { const d = day(t); d.morning = true; const hi = S.habits.findIndex(h => h.includes('いいことがたくさん')); if (hi >= 0) { d.habits = d.habits || {}; d.habits[hi] = true; } save(); speak('今日もいいことが、たくさん起こる！'); render(); }
  else if (a === 'habit') { const d = day(t); d.habits = d.habits || {}; d.habits[b.dataset.i] = !d.habits[b.dataset.i]; save(); render(); }
  else if (a === 'say') { speak(b.dataset.text); }
  else if (a === 'next' || a === 'prev') {
    const set = todaySet(), d = day(t);
    cardIdx = Math.max(0, Math.min(set.length - 1, cardIdx + (a === 'next' ? 1 : -1)));
    d.affSeen = Math.max(d.affSeen || 0, cardIdx + 1);
    if (d.affSeen >= set.length) d.affDone = true;
    save(); stopSpeak(); render();
  }
  else if (a === 'goals') { sub = 'goals'; render(); }
  else if (a === 'slides') { sub = 'slides'; render(); }
  else if (a === 'openSlides') { tab = 'kotoba'; sub = 'slides'; render(); }
  else if (a === 'jump') { const el = document.getElementById('slides'); if (el) el.scrollTo({ left: el.clientWidth * Number(b.dataset.i), behavior: 'smooth' }); }
  else if (a === 'helpOpen') { helpOpen = helpOpen === b.dataset.k ? null : b.dataset.k; render(); const el = document.getElementById('help-' + b.dataset.i); if (el) el.scrollIntoView({ block: 'center' }); }
  else if (a === 'copy') { const tx = b.dataset.text; (navigator.clipboard ? navigator.clipboard.writeText(tx) : Promise.reject()).then(() => { b.textContent = '✔ コピーしました'; }).catch(() => prompt('この文をコピーしてください', tx)); }
  else if (a === 'cards') { sub = ''; render(); }
  else if (a === 'sleep') { startSleep(b.dataset.mode); }
  else if (a === 'wake') { stopSleep(); }
  else if (a === 'balOpen') { sub = 'bal'; render(); }
  else if (a === 'feelback') { sub = ''; render(); }
  else if (a === 'bal') { const d = day(t); d.bal = d.bal || {}; d.bal[b.dataset.i] = !d.bal[b.dataset.i]; save(); const y = window.scrollY; render(); window.scrollTo(0, y); }
  else if (a === 'balShow') { day(t).balDone = true; save(); render(); const el = document.getElementById('balres'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }
  else if (a === 'feel') { feel = b.dataset.k; render(); }
  else if (a === 'toGood') { tab = 'yoru'; feel = null; render(); }
  else if (a === 'night') { nightDate = b.dataset.d; render(); }
  else if (a === 'cal') { const m = new Date(calMonth + 'T12:00:00'); m.setMonth(m.getMonth() + Number(b.dataset.n)); calMonth = ymd(m); render(); }
  else if (a === 'settings') { sub = 'settings'; render(); }
  else if (a === 'back') { sub = ''; render(); }
  else if (a === 'restart') { if (confirm('ことばを1番から出し直しますか？')) { S.cursor = 0; S.cursorDate = t; const d = day(t); d.affDone = false; d.affSeen = 0; cardIdx = 0; save(); alert('1番から出し直しました'); } }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.day) { day(el.dataset.day)[el.dataset.f] = el.value; save(); }
  else if (el.dataset.list) { S[el.dataset.list] = el.value.split('\n').map(x => x.trim()).filter(Boolean); if (!S[el.dataset.list].length) S[el.dataset.list] = window['DEFAULT_' + el.dataset.list.toUpperCase()].slice(); save(); }
  else if (el.dataset.set) { S[el.dataset.set] = Number(el.value); el.nextElementSibling.textContent = el.value; save(); }
});
// 左右のスワイプでカードをめくる
let sx = null;
document.addEventListener('touchstart', e => { if (e.target.closest('.aff-card')) sx = e.touches[0].clientX; }, { passive: true });
document.addEventListener('touchend', e => {
  if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
  if (Math.abs(dx) > 50) { const btn = document.querySelector(`.row [data-act="${dx < 0 ? 'next' : 'prev'}"]`); if (btn && !btn.disabled) btn.click(); }
});
// 日付が変わったら朝の画面へ
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sleeping) render(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__mirai = { S: () => S, todaySet };
render();
