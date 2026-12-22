{
const { call, LIVE, CFG } = window.RC;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VERDICTS = ['확인', '보완 요청', '추가 질문 필요'];
const PASS = (CFG.STORAGE_PREFIX || 'rc') + '-teacher';
let pass = '', data = [], roster = [], picked = [];

$('#classLabel').textContent = CFG.CLASS_LABEL || '';
$('#demoBanner').hidden = LIVE;

function say(t, err, el) { const m = el || $('#tMsg'); m.textContent = t; m.classList.toggle('err', !!err); }
const T = (action, extra) => call(action, Object.assign({ pass }, extra || {}));

/* 로그인: 암호는 이 탭이 열려 있는 동안만 기억 */
async function enter(p) {
  pass = p;
  const res = await T('teacher.list');
  try { sessionStorage.setItem(PASS, p); } catch (e) { /* 넘어감 */ }
  $('#login').hidden = true; $('#app').hidden = false;
  apply(res);
}
$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  const b = $('#loginBtn'); b.disabled = true; say('확인하는 중이에요.', false, $('#lMsg'));
  try { await enter($('#pass').value.trim()); say('', false, $('#lMsg')); }
  catch (err) { say(err.message, true, $('#lMsg')); }
  finally { b.disabled = false; }
});

function apply(res) {
  data = res.rows || []; roster = res.roster || [];
  $('#open').checked = !!res.open;
  render();
}
async function reload() {
  say('불러오는 중이에요.');
  try { apply(await T('teacher.list')); say(''); } catch (err) { say(err.message, true); }
}

/* 요약 */
function renderStats() {
  const ids = new Set(data.map(x => x.id));
  const s = [
    [data.length, '제출 건수'],
    [roster.length ? `${[...ids].filter(i => roster.includes(i)).length}/${roster.length}` : ids.size, roster.length ? '제출한 학생/명단' : '제출한 학생'],
    [data.filter(x => x.verdict === '확인').length, '확인 완료'],
    [data.filter(x => x.verdict === '보완 요청').length, '보완 요청'],
    [data.filter(x => !x.verdict).length, '아직 판정 안 함'],
    [data.filter(x => x.target).length, '추가 질문 대상']
  ];
  $('#stats').innerHTML = s.map(([n, l]) => `<div><b>${esc(n)}</b><span>${esc(l)}</span></div>`).join('');
  const miss = roster.filter(i => !ids.has(i));
  $('#missing').hidden = !roster.length;
  $('#missing').innerHTML = miss.length ? `<b>아직 안 낸 학번 ${miss.length}명:</b> ${miss.map(esc).join(', ')}` : '<b>명단의 학생이 모두 한 권 이상 냈어요.</b>';
}

/* 제출 카드 */
function card(x) {
  const search = 'https://www.aladin.co.kr/search/wsearchresult.aspx?SearchTarget=Book&SearchWord=' + encodeURIComponent(x.title);
  return `<article class="card${x.target ? ' target' : ''}" data-sid="${esc(x.sid)}">
    <h3>${esc(x.id)} · ${esc(x.title)}${x.verdict ? `<span class="badge${x.verdict === '확인' ? ' ok' : ''}">${esc(x.verdict)}</span>` : ''}${x.paste ? `<span class="badge">붙여넣기 ${esc(x.paste)}회</span>` : ''}${x.again ? `<span class="badge soft">재제출 ${esc(x.again)}</span>` : ''}</h3>
    <div class="meta">${esc(x.author)}${x.publisher ? ' · ' + esc(x.publisher) : ''} · 제출 ${esc(x.at)}</div>
    <div class="lbl">${esc(x.page)}쪽 구절</div>
    <blockquote>${esc(x.quote)}</blockquote>
    <div class="lbl">장면 설명</div><p>${esc(x.scene)}</p>
    <div class="lbl">진로 연결</div><p>${esc(x.career)}</p>
    <div class="links">${x.photoId ? `<button type="button" data-photo="${esc(x.photoId)}">사진 보기</button>` : '<span style="color:var(--soft)">사진 없음(체험용 예시)</span>'}<a href="${esc(search)}" target="_blank" rel="noopener">서점 목차 검색</a></div>
    <div class="shot"></div>
    ${x.target ? `<div class="lbl">추가 질문(제안)</div><div class="qs">${esc(x.questions)}</div>` : ''}
    <div class="check">
      <div class="f"><label>판정</label><select data-k="verdict"><option value="">선택</option>${VERDICTS.map(v => `<option${v === x.verdict ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="f"><label>학생에게 보낼 말 <span class="hint">학생의 [내 제출 확인]에 보여요</span></label><textarea data-k="message" style="min-height:70px">${esc(x.message)}</textarea></div>
      <div class="f"><label>추가 질문 결과</label><textarea data-k="result" style="min-height:70px">${esc(x.result)}</textarea></div>
      <div class="f"><label>교사 메모 <span class="hint">학생에게 안 보여요</span></label><textarea data-k="memo" style="min-height:70px">${esc(x.memo)}</textarea></div>
    </div>
    <button class="btn alt" type="button" data-save>저장</button>
  </article>`;
}

function renderList() {
  const f = $('#filter').value, q = $('#q').value.trim();
  const list = data.filter(x =>
    (f === 'all' || (f === 'todo' && !x.verdict) || (f === 'fix' && x.verdict === '보완 요청') || (f === 'target' && x.target) || (f === 'paste' && x.paste > 0) || (f === 'again' && x.again)) &&
    (!q || x.id.includes(q) || x.title.includes(q)));
  $('#list').innerHTML = list.length ? list.slice().reverse().map(card).join('') : '<p style="color:var(--soft)">보여 줄 제출이 없어요.</p>';
  $('#sampleNote').hidden = LIVE || !data.some(x => /^예시 도서/.test(x.title));
}

/* 세특용 책 목록 */
function bookRows() {
  const by = {};
  data.filter(x => x.verdict === '확인').forEach(x => {
    const b = `'${x.title.trim()}(${x.author.trim()})'`;
    (by[x.id] = by[x.id] || []);
    if (!by[x.id].includes(b)) by[x.id].push(b);
  });
  return Object.keys(by).sort().map(id => [id, by[id].join(', '), by[id].length]);
}
function renderBooks() {
  const rows = bookRows();
  $('#books').innerHTML = rows.length ? rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${r[2]}</td></tr>`).join('') : '<tr><td colspan="3" style="color:var(--soft)">아직 확인 완료한 책이 없어요.</td></tr>';
}
$('#copyBooks').addEventListener('click', async () => {
  const text = ['학번\t확인된 책\t권수', ...bookRows().map(r => r.join('\t'))].join('\n');
  try { await navigator.clipboard.writeText(text); say('복사했어요. 시트 칸에 붙여 넣으세요.'); }
  catch (e) { say('복사하지 못했어요. 표를 직접 끌어 선택해 복사해 주세요.', true); }
});

function renderPicked() {
  $('#picked').innerHTML = picked.length ? `<div class="picked"><h2>이번에 뽑힌 ${picked.length}명</h2><ol>${picked.map(x => `<li>${esc(x.id)} · '${esc(x.title)}' ${esc(x.page)}쪽</li>`).join('')}</ol><p style="margin:8px 0 0;color:var(--soft);font-size:14px">학생별 질문 3개는 빨간 테두리 카드와 시트의 '추가 질문(제안)' 칸에 있어요.</p></div>` : '';
}

function render() { renderStats(); renderList(); renderBooks(); }

/* 동작 */
function tab(which) {
  const b = which === 'books';
  $('#listView').hidden = b; $('#booksView').hidden = !b;
  $('#tabList').setAttribute('aria-selected', String(!b)); $('#tabBooks').setAttribute('aria-selected', String(b));
}
$('#tabList').addEventListener('click', () => tab('list'));
$('#tabBooks').addEventListener('click', () => tab('books'));
$('#filter').addEventListener('change', renderList);
$('#q').addEventListener('input', renderList);
$('#reload').addEventListener('click', reload);
$('#open').addEventListener('change', async e => {
  const want = e.target.checked;
  e.target.disabled = true;
  try { const r = await T('teacher.setOpen', { open: want }); e.target.checked = r.open; say(r.open ? '이제 학생 제출을 받아요.' : '학생 제출을 막았어요.'); }
  catch (err) { e.target.checked = !want; say(err.message, true); }
  finally { e.target.disabled = false; }
});
$('#pickBtn').addEventListener('click', async () => {
  const b = $('#pickBtn'); b.disabled = true;
  try {
    picked = (await T('teacher.pick', { n: Number($('#pickN').value) || 5 })).picked;
    say(picked.length ? '' : '새로 뽑을 학생이 없어요. 제출한 학생이 모두 이미 추가 질문 대상이에요.');
    renderPicked();
    apply(await T('teacher.list'));
  } catch (err) { say(err.message, true); }
  finally { b.disabled = false; }
});
$('#list').addEventListener('click', async e => {
  const art = e.target.closest('.card'); if (!art) return;
  const x = data.find(r => r.sid === art.dataset.sid); if (!x) return;
  if (e.target.dataset.photo) {
    const box = art.querySelector('.shot'); box.textContent = '사진을 불러오는 중이에요.';
    try {
      const r = await T('teacher.photo', { fileId: e.target.dataset.photo });
      box.textContent = '';
      if (!r.src) { box.textContent = '사진이 없어요.'; return; }
      const img = new Image(); img.alt = x.page + '쪽 사진'; img.src = r.src; box.append(img);
    } catch (err) { box.textContent = err.message; }
  }
  if (e.target.hasAttribute('data-save')) {
    const o = { submissionId: x.sid };
    art.querySelectorAll('[data-k]').forEach(el => { o[el.dataset.k] = el.value; });
    e.target.disabled = true; e.target.textContent = '저장 중';
    try {
      await T('teacher.save', o);
      Object.assign(x, o);
      renderStats(); renderBooks();
      e.target.textContent = '저장했어요';
    } catch (err) { e.target.textContent = '저장'; say(err.message, true); }
    finally { e.target.disabled = false; }
  }
});

/* 시작: 이 탭에서 이미 들어온 적이 있으면 바로 열기 */
let saved = '';
try { saved = sessionStorage.getItem(PASS) || ''; } catch (e) { /* 넘어감 */ }
if (saved) enter(saved).catch(() => { try { sessionStorage.removeItem(PASS); } catch (e) { /* 넘어감 */ } });
}
