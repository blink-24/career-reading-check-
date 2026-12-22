/*
 * 시트 웹앱과 주고받는 부분. WEBAPP_URL이 비어 있으면 체험 모드(가짜 서버)로 동작합니다.
 *
 * 보내는 방식: text/plain POST(브라우저가 사전 요청을 보내지 않는 단순 요청).
 * 이 방식이 막히는 환경이면 학생 조회는 JSONP(GET)로(교사 요청은 암호가 주소에 남지 않게 POST만), 제출은 no-cors POST 뒤 저장 여부를 JSONP로 다시 묻습니다.
 */
(function () {
  const CFG = window.RC_CONFIG || {};
  const LIVE = !!CFG.WEBAPP_URL;

  function jsonp(payload) {
    return new Promise((ok, no) => {
      const cb = 'rcjsonp_' + Math.random().toString(36).slice(2);
      const s = document.createElement('script');
      const t = setTimeout(() => { cleanup(); no(new Error('응답이 없어요. 인터넷 연결을 확인하세요.')); }, 30000);
      function cleanup() { clearTimeout(t); delete window[cb]; s.remove(); }
      window[cb] = res => { cleanup(); ok(res); };
      s.onerror = () => { cleanup(); no(new Error('시트에 연결하지 못했어요.')); };
      s.src = CFG.WEBAPP_URL + '?callback=' + cb + '&payload=' + encodeURIComponent(JSON.stringify(payload));
      document.head.append(s);
    });
  }

  async function post(payload, ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms || 30000);
    try {
      const res = await fetch(CFG.WEBAPP_URL, { method: 'POST', body: JSON.stringify(payload), signal: ctl.signal, redirect: 'follow' });
      return await res.json();
    } finally { clearTimeout(t); }
  }

  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function live(action, data) {
    const payload = Object.assign({ token: CFG.TOKEN, action }, data || {});
    let res;
    try {
      res = await post(payload, action === 'student.submit' ? 90000 : 30000);
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('응답이 너무 늦어요. 잠시 뒤 다시 해 주세요.');
      // CORS 등으로 응답을 못 읽은 경우
      if (action === 'student.submit') {
        await fetch(CFG.WEBAPP_URL, { method: 'POST', mode: 'no-cors', body: JSON.stringify(payload) }).catch(() => {});
        for (let i = 0; i < 4; i++) {
          await wait(2500 * (i + 1));
          const c = await jsonp({ token: CFG.TOKEN, action: 'check', submissionId: payload.submissionId }).catch(() => null);
          if (c && c.saved) return { ok: true, count: null };
        }
        throw new Error('제출이 저장됐는지 확인하지 못했어요. 잠시 뒤 [내 제출 확인]에서 보이는지 확인하세요.');
      }
      if (action.indexOf('teacher.') === 0) throw new Error('시트에 연결하지 못했어요. 인터넷 연결과 웹앱 주소를 확인하세요.');
      res = await jsonp(payload);
    }
    if (!res || !res.ok) throw new Error((res && res.error) || '처리하지 못했어요.');
    return res;
  }

  /* ---------- 체험 모드 ---------- */
  const Q = [
    '{p}쪽 구절 바로 앞과 뒤에 어떤 내용이 나왔는지 1분 동안 설명해 볼래?',
    '이 구절 말고, 책에서 기억나는 다른 사례나 장면 하나를 말해 줄래?',
    '저자가 책 전체에서 가장 하고 싶었던 말을 한 문장으로 하면 뭘까?',
    '목차에서 가장 흥미로웠던 장의 제목과 그 이유를 말해 줄래? (서점 목차와 대조)',
    '읽기 전과 읽은 뒤에 생각이 달라진 점이 하나 있다면?',
    '이 책을 친구에게 권한다면 어떤 친구에게, 어느 부분부터 읽으라고 할래?',
    '책에서 동의하기 어려웠던 주장이나 장면이 있었어? 왜 그렇게 생각했어?'
  ];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const now = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const D = {
    open: true,
    roster: ['20197', '20198', '20199'],
    photos: {},
    rows: [
      { row: 2, sid: 'demo-a', at: '12-22 09:10', id: '20199', title: '예시 도서: 도시를 읽는 데이터', author: '예시 저자', publisher: '예시 출판사', page: '87', quote: '숫자는 도시가 무엇을 말하지 않는지까지 보여 준다.', scene: '저자가 버스 노선 자료를 분석하다가, 승객이 적은 노선이 사실은 병원과 학교를 잇는 중요한 길이라는 것을 알게 되는 장면이다.', career: '도시계획 공무원이 되고 싶은데, 이용자가 적다는 숫자만 보고 노선을 줄이면 꼭 필요한 사람이 불편해질 수 있다는 점을 알게 되었다. 자료를 볼 때 숫자 뒤의 사람을 함께 보는 태도를 기르고 싶다.', paste: 0, again: '', verdict: '확인', message: '', target: false, questions: '', result: '', memo: '', photoId: '' },
      { row: 3, sid: 'demo-b', at: '12-22 09:24', id: '20198', title: '예시 도서: 마음을 듣는 간호', author: '예시 저자', publisher: '예시 출판사', page: '142', quote: '환자가 묻지 않은 질문에 답하는 것이 간호의 시작이다.', scene: '신규 간호사가 수술을 앞둔 환자의 침묵을 지나쳤다가, 선배가 그 침묵에서 두려움을 읽어 내는 모습을 보는 장면이다.', career: '간호학과에 가고 싶다. 몸의 상태를 재는 것만큼 말하지 못하는 마음을 알아차리는 일이 중요하다는 것을 배웠다. 봉사활동에서 어르신과 이야기할 때 먼저 묻는 연습을 해 보고 싶다.', paste: 2, again: '', verdict: '', message: '', target: false, questions: '', result: '', memo: '', photoId: '' }
    ]
  };
  const demoId = (id, code) => {
    if (!/^\d{5}$/.test(String(id || ''))) throw new Error('학번은 숫자 5자리로 써 주세요.');
    if (CFG.USE_CODE && String(code || '') !== '1234') throw new Error('확인 코드가 맞지 않아요. (체험 모드 코드: 1234)');
    return String(id);
  };
  const demoTeacher = pass => { if (String(pass || '') !== 'demo') throw new Error('교사 암호가 맞지 않아요. (체험 모드 암호: demo)'); };
  const demo = {
    ping: () => ({ ok: true, version: 'demo', open: D.open }),
    'student.submit': p => {
      if (!D.open) throw new Error('지금은 제출을 받지 않아요. 선생님께 문의하세요.');
      const id = demoId(p.id, p.code);
      const same = D.rows.filter(x => x.id === id && x.title === p.title).length;
      const fid = 'photo-' + p.submissionId;
      D.photos[fid] = 'data:image/jpeg;base64,' + p.photo;
      D.rows.push({ row: D.rows.length + 2, sid: p.submissionId, at: now(), id, title: p.title, author: p.author, publisher: p.publisher, page: String(p.page), quote: p.quote, scene: p.scene, career: p.career, paste: p.paste, again: same ? (same + 1) + '번째' : '', verdict: '', message: '', target: false, questions: '', result: '', memo: '', photoId: fid });
      return { ok: true, count: D.rows.filter(x => x.id === id).length };
    },
    'student.mine': p => {
      const id = demoId(p.id, p.code);
      const label = { '': '확인 중', '확인': '확인 완료', '보완 요청': '보완 요청', '추가 질문 필요': '선생님과 짧은 확인 대화 예정' };
      return { ok: true, items: D.rows.filter(x => x.id === id).map(x => ({ at: x.at, title: x.title, author: x.author, page: x.page, status: label[x.verdict] || '확인 중', message: x.message })) };
    },
    'teacher.list': p => { demoTeacher(p.pass); return { ok: true, rows: D.rows.map(x => Object.assign({}, x)), roster: D.roster.slice(), open: D.open, useCode: !!CFG.USE_CODE, version: 'demo' }; },
    'teacher.photo': p => { demoTeacher(p.pass); return { ok: true, src: D.photos[p.fileId] || '' }; },
    'teacher.pick': p => {
      demoTeacher(p.pass);
      const done = new Set(D.rows.filter(x => x.target).map(x => x.id)), by = {};
      D.rows.filter(x => !done.has(x.id)).forEach(x => (by[x.id] = by[x.id] || []).push(x));
      const picked = shuffle(Object.keys(by)).slice(0, Math.max(1, Math.min(30, +p.n || 5))).map(id => {
        const x = by[id][Math.floor(Math.random() * by[id].length)];
        x.target = true;
        x.questions = shuffle(Q.slice()).slice(0, 3).map((q, i) => (i + 1) + '. ' + q.replace('{p}', x.page)).join('\n');
        return Object.assign({}, x);
      });
      return { ok: true, picked };
    },
    'teacher.save': p => {
      demoTeacher(p.pass);
      const x = D.rows.find(r => r.sid === p.submissionId);
      if (!x) throw new Error('이 제출을 찾을 수 없어요.');
      Object.assign(x, { verdict: p.verdict, message: p.message, result: p.result, memo: p.memo });
      return { ok: true };
    },
    'teacher.setOpen': p => { demoTeacher(p.pass); D.open = !!p.open; return { ok: true, open: D.open }; }
  };

  async function call(action, data) {
    if (LIVE) return live(action, data);
    await wait(250);
    return demo[action](data || {});
  }

  window.RC = { call, LIVE, CFG };
})();
