import test from 'node:test';
import assert from 'node:assert/strict';
import { ClasseViva, ClasseVivaError, AuthError, HttpError, parseDate, ymd } from '../src/index.js';

const json = (body, status = 200, extra = []) =>
  new Response(JSON.stringify(body), { status, headers: [['content-type', 'application/json'], ...extra] });

// fake spaggiari, logs every request
function fake(routes = {}, { expireOnce = false } = {}) {
  const log = [];
  let expired = expireOnce;
  const f = async (url, init = {}) => {
    url = String(url);
    log.push({ url, method: init.method ?? 'GET', body: String(init.body ?? ''), headers: init.headers ?? {} });
    if (url.includes('AuthApi4')) {
      return json({ data: { auth: { loggedIn: true } } }, 200, [['set-cookie', 'PHPSESSID=abc; path=/']]);
    }
    if (expired && url.endsWith('/misc/whoami')) {
      expired = false;
      return new Response('no', { status: 401 });
    }
    if (url.endsWith('/misc/whoami')) return json({ id: '123' });
    for (const [key, handler] of Object.entries(routes)) if (url.includes(key)) return handler(url, init);
    return new Response('nope', { status: 404 });
  };
  return { f, log };
}

const make = (f) => new ClasseViva({ username: 'u', password: 'p', fetch: f });

test('logs in and sends the session cookie', async () => {
  const { f, log } = fake({ '/homeworks/index': () => json({ items: [{ evtId: 1 }] }) });
  const hw = await make(f).homeworks();
  assert.equal(hw.length, 1);
  assert.ok(log.some((r) => r.url.endsWith('/homeworks/index') && r.headers.Cookie === 'PHPSESSID=abc'));
  assert.ok(log[0].body.includes('uid=u'));
});

test('logs in again after a 401', async () => {
  const { f, log } = fake({}, { expireOnce: true });
  const me = await make(f).whoami();
  assert.equal(me.id, '123');
  assert.equal(log.filter((r) => r.url.includes('AuthApi4')).length, 2);
});

test('fails without credentials', async () => {
  const cv = new ClasseViva({ fetch: async () => new Response('') });
  await assert.rejects(() => cv.whoami(), AuthError);
});

test('picks an account when several match', async () => {
  const calls = [];
  const f = async (url) => {
    url = String(url);
    if (url.includes('AuthApi4')) {
      calls.push(url);
      return calls.length === 1
        ? json({ data: { auth: { verified: true, loggedIn: false } } }, 200, [['set-cookie', 'PHPSESSID=a']])
        : json({ data: { auth: { loggedIn: true } } });
    }
    return json({ id: '5' });
  };
  const cv = new ClasseViva({ username: 'u', password: 'p', account: 'S1', fetch: f });
  assert.equal(await cv.studentId(), 5);
  assert.ok(calls[1].includes('aLoginSam'));
});

test('marks a homework as done with the json body the web client sends', async () => {
  const { f, log } = fake({ setHomeworkMarkedDone: () => json({ evtId: 1, homeworkMarkedDone: true }) });
  const item = await make(f).setHomeworkDone(1, true);
  assert.equal(item.homeworkMarkedDone, true);
  const post = log.find((r) => r.url.includes('setHomeworkMarkedDone'));
  assert.equal(post.method, 'POST');
  assert.ok(post.url.endsWith('/students/123/homeworks/setHomeworkMarkedDone/NEWDC/1'));
  assert.equal(post.body, '{"homeworkMarkedDone":true}');
  assert.equal(post.headers['Content-Type'], 'application/json');
});

test('uses the evtCode of a homework item and can undo', async () => {
  const { f, log } = fake({ setHomeworkMarkedDone: () => json({ evtId: 2, homeworkMarkedDone: false }) });
  await make(f).setHomeworkDone({ evtId: 2, evtCode: 'XYZ' }, false);
  const post = log.find((r) => r.url.includes('setHomeworkMarkedDone'));
  assert.ok(post.url.endsWith('/setHomeworkMarkedDone/XYZ/2'));
  assert.equal(post.body, '{"homeworkMarkedDone":false}');
});

test('downloads a notice attachment through the 302', async () => {
  const { f, log } = fake({
    '/noticeboard/attach/CF/7/1': () =>
      new Response(null, { status: 302, headers: { location: 'https://cdndoc.spaggiari.eu/file?sig=1' } }),
    'cdndoc.spaggiari.eu': () =>
      new Response('PDFDATA', {
        headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="Circolare.pdf"' },
      }),
  });
  const file = await make(f).noticeAttachment('CF', 7, 1);
  assert.equal(file.data.toString(), 'PDFDATA');
  assert.equal(file.fileName, 'Circolare.pdf');
  assert.equal(file.contentType, 'application/pdf');
  const cdn = log.find((r) => r.url.includes('cdndoc'));
  assert.equal(cdn.headers.Cookie, 'PHPSESSID=abc');
  assert.equal(cdn.headers.Referer, 'https://web.spaggiari.eu/');
  assert.match(cdn.headers.Accept, /^text\/html/);
  const attach = log.find((r) => r.url.includes('/noticeboard/attach/'));
  assert.match(attach.headers.Accept, /^text\/html/);
  assert.equal(attach.headers.Referer, 'https://web.spaggiari.eu/fe/fam/old_bacheca');
});

test('normalizes empty maps in averages', async () => {
  const { f } = fake({
    '/avg/': () =>
      json({ subjectAverages: { 1: { subjectId: 1, periodAverages: [] } }, generalAverages: [] }),
  });
  const d = await make(f).averages();
  assert.deepEqual(d.subjectAverages['1'].periodAverages, {});
  assert.deepEqual(d.generalAverages, {});
});

test('agenda drops days outside the range', async () => {
  const { f } = fake({
    '/agendav2/all/20261201/20261203': () =>
      json({
        agenda: [
          { evtId: 1, evtDatetimeBegin: '2026-12-02T10:00:00+01:00' },
          { evtId: 2, evtDatetimeBegin: '2026-12-09T10:00:00+01:00' },
        ],
      }),
  });
  const ev = await make(f).agenda('2026-12-01', '2026-12-03');
  assert.deepEqual(ev.map((e) => e.evtId), [1]);
});

test('turns http errors into HttpError', async () => {
  const { f } = fake({ '/grades26': () => new Response('boom', { status: 500 }) });
  await assert.rejects(
    () => make(f).grades(),
    (e) => e instanceof HttpError && e instanceof ClasseVivaError && e.status === 500 && e.body === 'boom',
  );
});

test('rejects bad note types and bad dates', async () => {
  const { f } = fake();
  await assert.rejects(() => make(f).markNoteRead('XXXX', 1), TypeError);
  assert.throws(() => parseDate('12/01/2026'), TypeError);
  assert.equal(ymd(parseDate('20261201')), '20261201');
});
