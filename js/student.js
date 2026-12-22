{
const { call, LIVE, CFG } = window.RC;
const $ = s => document.querySelector(s);
const MIN = Object.assign({ quote: 10, scene: 40, career: 80 }, CFG.MIN || {});
const DRAFT = (CFG.STORAGE_PREFIX || 'rc') + '-draft';
const WHO = (CFG.STORAGE_PREFIX || 'rc') + '-who';
const TEXT = ['id', 'code', 'title', 'author', 'publisher', 'page', 'quote', 'scene', 'career'];
let photoData = '', paste = 0, open = true;

$('#classLabel').textContent = CFG.CLASS_LABEL || '';
$('#demoBanner').hidden = LIVE;
if (!LIVE) { const a = document.createElement('a'); a.href = 'teacher.html'; a.textContent = '교사 화면 체험하기'; a.style.color = 'var(--link)'; document.querySelector('footer').append(' ', a); }
if (!CFG.USE_CODE) document.querySelectorAll('.code-only').forEach(e => { e.hidden = true; });

/* 탭 */
function tab(which) {
  const mine = which === 'mine';
  $('#submitView').hidden = mine; $('#mineView').hidden = !mine;
  $('#tabSubmit').setAttribute('aria-selected', String(!mine));
  $('#tabMine').setAttribute('aria-selected', String(mine));
  if (mine) { if (!$('#mId').value) $('#mId').value = $('#id').value; if (!$('#mCode').value) $('#mCode').value = $('#code').value; }
}
$('#tabSubmit').addEventListener('click', () => tab('submit'));
$('#tabMine').addEventListener('click', () => tab('mine'));

/* 글자 수와 임시 저장 */
const counters = [...document.querySelectorAll('.count')];
function updateCount() {
  counters.forEach(c => {
    const n = $('#' + c.dataset.for).value.trim().length, min = MIN[c.dataset.min];
    c.textContent = n >= min ? `${n}자` : `${n}자 / ${min}자 이상`;
    c.classList.toggle('ok', n >= min);
  });
}
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 공간이 없으면 넘어감 */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* 넘어감 */ } }
};
function saveDraft() { store.set(DRAFT, Object.fromEntries(TEXT.map(k => [k, $('#' + k).value]))); }
function loadDraft() {
  const d = store.get(DRAFT) || store.get(WHO) || {};
  TEXT.forEach(k => { if (d[k] && !$('#' + k).value) $('#' + k).value = d[k]; });
}
['scene', 'career'].forEach(k => $('#' + k).addEventListener('paste', () => { paste++; }));
$('#form').addEventListener('input', () => { updateCount(); saveDraft(); });

/* 사진: 긴 변 1600px JPEG로 줄여서 보냄 */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}
$('#photo').addEventListener('change', async e => {
  const f = e.target.files[0];
  photoData = ''; $('#preview').hidden = true;
  if (!f) return;
  say('사진을 준비하는 중이에요.');
  try {
    const url = await shrink(f);
    photoData = url.split(',')[1];
    $('#preview').src = url; $('#preview').hidden = false;
    say('');
  } catch (err) { say('이 사진은 열 수 없어요. 다른 사진으로 다시 올려 주세요. (아이폰은 설정 > 카메라 > 포맷 > 높은 호환성)', true); }
});

function say(t, err, el) { const m = el || $('#msg'); m.textContent = t; m.classList.toggle('err', !!err); }

function check(d) {
  if (!/^\d{5}$/.test(d.id)) return ['id', '학번은 숫자 5자리로 써 주세요.'];
  if (CFG.USE_CODE && !d.code) return ['code', '선생님께 받은 확인 코드를 써 주세요.'];
  if (!d.title) return ['title', '책 제목을 써 주세요.'];
  if (!d.author) return ['author', '저자를 써 주세요.'];
  if (!(+d.page >= 1)) return ['page', '구절이 있는 쪽수를 써 주세요.'];
  if (d.quote.length < MIN.quote) return ['quote', `구절을 책에 있는 그대로 ${MIN.quote}자 이상 써 주세요.`];
  if (!photoData) return ['photo', '구절이 있는 쪽 사진을 올려 주세요.'];
  if (d.scene.length < MIN.scene) return ['scene', `장면 설명을 ${MIN.scene}자 이상 써 주세요.`];
  if (d.career.length < MIN.career) return ['career', `진로 연결 글을 ${MIN.career}자 이상 써 주세요.`];
  return null;
}

const newSid = id => id + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
let pendingSid = '';

$('#form').addEventListener('submit', async e => {
  e.preventDefault();
  if (!open) { say('지금은 제출을 받지 않아요.', true); return; }
  const d = Object.fromEntries(TEXT.map(k => [k, $('#' + k).value.trim()]));
  const bad = check(d);
  if (bad) { say(bad[1], true); $('#' + bad[0]).focus(); return; }
  const btn = $('#submit');
  btn.disabled = true; say('올리는 중이에요. 화면을 닫지 말고 기다려 주세요.');
  pendingSid = pendingSid || newSid(d.id); // 다시 눌러도 같은 번호로 보내 중복 저장을 막음
  try {
    const res = await call('student.submit', Object.assign({}, d, { page: Number(d.page), paste, photo: photoData, submissionId: pendingSid }));
    $('#doneText').textContent = `${d.id} 학생의 '${d.title}' ${d.page}쪽 구절이 제출됐어요.` + (res.count ? ` 지금까지 낸 책은 ${res.count}건이에요.` : '');
    store.set(WHO, { id: d.id, code: d.code });
    store.del(DRAFT);
    pendingSid = '';
    $('#form').hidden = true; $('#done').hidden = false;
    window.scrollTo(0, 0);
  } catch (err) {
    say(err.message || '제출하지 못했어요. 잠시 뒤 다시 눌러 주세요.', true);
  } finally { btn.disabled = false; }
});
// 내용을 고치면 새 제출로 봄
$('#form').addEventListener('input', () => { pendingSid = ''; });

$('#again').addEventListener('click', () => {
  const id = $('#id').value, code = $('#code').value;
  $('#form').reset(); $('#id').value = id; $('#code').value = code;
  photoData = ''; paste = 0; $('#preview').hidden = true;
  $('#done').hidden = true; $('#form').hidden = false; say(''); updateCount(); $('#title').focus();
});
$('#toMine').addEventListener('click', () => { tab('mine'); $('#mineForm').requestSubmit(); });

/* 내 제출 확인 */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#mineForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = $('#mId').value.trim(), code = $('#mCode').value.trim();
  if (!/^\d{5}$/.test(id)) { say('학번은 숫자 5자리로 써 주세요.', true, $('#mMsg')); return; }
  const btn = $('#mineBtn'); btn.disabled = true; say('불러오는 중이에요.', false, $('#mMsg'));
  try {
    const res = await call('student.mine', { id, code });
    say(res.items.length ? '' : '아직 제출한 책이 없어요.', false, $('#mMsg'));
    $('#mineList').innerHTML = res.items.map(x => `<li><b>'${esc(x.title)}' (${esc(x.author)}) ${esc(x.page)}쪽</b>
      <span class="st${x.status === '보완 요청' ? ' warn' : ''}">${esc(x.status)}</span> <span style="color:var(--soft);font-size:14px">· 제출 ${esc(x.at)}</span>
      ${x.message ? `<div class="note">선생님: ${esc(x.message)}</div>` : ''}</li>`).join('');
    store.set(WHO, { id, code });
  } catch (err) { say(err.message, true, $('#mMsg')); $('#mineList').innerHTML = ''; }
  finally { btn.disabled = false; }
});

/* 시작: 제출을 받는 중인지 확인 */
loadDraft(); updateCount();
call('ping').then(r => {
  open = r.open !== false;
  $('#closedBanner').hidden = open;
  $('#submit').disabled = !open;
}).catch(() => { /* 연결 확인 실패는 제출할 때 다시 알려 줌 */ });
}
