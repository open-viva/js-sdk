import { CookieJar } from './jar.js';
import { AuthError, ClasseVivaError, HttpError } from './errors.js';
import { iso, toDate, ymd } from './dates.js';

const ORIGIN = 'https://web.spaggiari.eu';
const AUTH = `${ORIGIN}/auth-p7/app/default/AuthApi4.php`;
const REST = `${ORIGIN}/rest/w1`;
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const NOTE_TYPES = ['NTTE', 'NTCL', 'NTWN', 'NTST'];

const arr = (x) => (Array.isArray(x) ? x : []);
// the api sends [] instead of {} for empty maps
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
// url path from encoded segments
const seg = (...parts) => parts.map((x) => encodeURIComponent(String(x))).join('/');

// plain objects go out as json, ready made bodies pass through
const bodyOpts = (b) => {
  if (b === undefined) return {};
  const raw = typeof b === 'string' || b instanceof URLSearchParams || (typeof FormData !== 'undefined' && b instanceof FormData);
  return raw ? { body: b } : { json: b };
};

async function readJson(res, what) {
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch (cause) {
    throw new ClasseVivaError(`${what} returned invalid json`, { status: res.status, body: text.slice(0, 300), cause });
  }
}

function fileNameOf(res) {
  const disp = res.headers.get('content-disposition') ?? '';
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(disp)?.[1];
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(disp)?.[1];
  const raw = (star ?? plain)?.trim().replace(/^"|"$/g, '');
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export class ClasseViva {
  #opts;
  #fetch;
  #ua;
  #timeout;
  #fixedSid;
  #sid;
  #loggingIn = null;

  constructor({
    username,
    password,
    cid = '',
    pin = '',
    account,
    studentId,
    fetch: f,
    userAgent,
    timeout = 30000,
    session,
  } = {}) {
    this.#opts = { username, password, cid, pin, account };
    this.#fetch = f ?? globalThis.fetch;
    this.#ua = userAgent ?? UA;
    this.#timeout = timeout;
    this.#fixedSid = studentId ? Number(studentId) : null;
    this.#sid = this.#fixedSid;
    this.jar = new CookieJar(session);

    // canteen and roll call are barely documented upstream
    this.canteen = {
      options: (meal = 'pranzo') => this.#user('GET', 'canteenuser', `/options/${seg(meal)}`),
      events: (a, b, c) => this.#user('GET', 'canteenuser', `/events/${seg(a, b, c)}`),
      bookEvents: (a, b, body) => this.#user('POST', 'canteenuser', `/events/${seg(a, b)}`, bodyOpts(body)),
      bookingState: (a, b) => this.#user('GET', 'canteenuser', `/booking_state/${seg(a, b)}`),
      profile: (meal = 'pranzo') => this.#user('GET', 'canteenuser', `/profile/${seg(meal)}`),
      menu: (meal = 'pranzo') => this.#user('GET', 'canteenuser', `/menu/${seg(meal)}`),
      summaryMeals: (meal = 'pranzo') => this.#user('GET', 'canteenuser', `/summary_meals/${seg(meal)}`),
      wallet: () => this.#user('GET', 'canteenuser', '/wallet'),
      fileMenu: (a, b, c, d) => this.#userDownload('GET', 'canteenuser', `/file_menu/${seg(a, b, c, d)}`),
      downloadFile: (a, b) => this.#userDownload('GET', 'canteenuser', `/download_file/${seg(a, b)}`),
    };
    this.rollcall = {
      options: (a) => this.#user('GET', 'rollcall', `/options/${seg(a)}`),
      events: (a, b, c) => this.#user('GET', 'rollcall', `/events/${seg(a, b, c)}`),
      create: (a, body) => this.#user('POST', 'rollcall', `/events/${seg(a)}`, bodyOpts(body)),
      update: (a, b, body) => this.#user('PUT', 'rollcall', `/events/${seg(a, b)}`, bodyOpts(body)),
      remove: (a, b) => this.#user('DELETE', 'rollcall', `/events/${seg(a, b)}`),
      bookingState: (a, b) => this.#user('GET', 'rollcall', `/booking_state/${seg(a, b)}`),
      assets: (a = 'SPA1') => this.#user('GET', 'rollcall', `/assets/${seg(a)}`),
    };
  }

  // ---- session ----

  login() {
    // share one login between concurrent calls
    this.#loggingIn ??= this.#doLogin().finally(() => {
      this.#loggingIn = null;
    });
    return this.#loggingIn;
  }

  async #doLogin() {
    const { username, password, cid, pin, account } = this.#opts;
    if (!username || !password) throw new AuthError('missing username or password');
    this.jar.clear();
    this.#sid = this.#fixedSid;

    const post = async (action, fields) => {
      const res = await this.#fetchRaw(`${AUTH}?a=${action}`, {
        method: 'POST',
        headers: {
          'User-Agent': this.#ua,
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          Cookie: this.jar.header(),
        },
        body: new URLSearchParams(fields).toString(),
      });
      this.jar.absorb(res);
      const data = await res.json().catch(() => null);
      if (!data) throw new AuthError(`login failed: http ${res.status}`, { status: res.status });
      return data;
    };

    let data = await post('aLoginPwd', { cid, uid: username, pwd: password, pin, target: '' });
    let auth = data?.data?.auth ?? {};

    // several accounts matched, pick one
    if (auth.verified && !auth.loggedIn) {
      data = await post('aLoginSam', { uid: account || username });
      auth = data?.data?.auth ?? {};
    }

    if (auth.actionRequested === 'changePasswordDialog') {
      throw new AuthError('password expired, change it on the classeviva website first');
    }
    if (!auth.loggedIn) {
      const why = []
        .concat(auth.errors ?? [], auth.hints ?? [])
        .map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))
        .join(' ');
      throw new AuthError(`login failed: ${why || 'bad credentials?'}`);
    }
  }

  // numeric student id, read from whoami once
  async studentId() {
    if (this.#sid) return this.#sid;
    const me = await this.whoami();
    const id = Number(me?.id);
    if (!id) throw new ClasseVivaError('could not read the student id from whoami');
    this.#sid = id;
    return id;
  }

  // ---- transport ----

  async #fetchRaw(url, init) {
    try {
      const signal = this.#timeout ? AbortSignal.timeout(this.#timeout) : undefined;
      return await this.#fetch(url, { ...init, signal });
    } catch (cause) {
      throw new ClasseVivaError(`request failed: ${cause?.message ?? cause}`, { cause });
    }
  }

  async #send(method, p, opts) {
    const headers = { 'User-Agent': this.#ua, Accept: 'application/json', Cookie: this.jar.header(), ...opts.headers };
    let body;
    if (opts.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.json);
    } else if (opts.form !== undefined) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(opts.form).toString();
    } else if (opts.body !== undefined) {
      body = opts.body;
    } else if (method === 'POST') {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = '';
    }
    const res = await this.#fetchRaw(`${REST}${p}`, { method, headers, body, redirect: opts.redirect ?? 'follow' });
    this.jar.absorb(res);
    return res;
  }

  // low level authed call, logs in lazily and retries once on 401
  async request(method, p, opts = {}) {
    if (!this.jar.has('PHPSESSID')) await this.login();
    let res = await this.#send(method, p, opts);
    if (res.status === 401) {
      await this.login();
      res = await this.#send(method, p, opts);
    }
    const redirected = opts.redirect === 'manual' && res.status >= 300 && res.status < 400;
    if (!res.ok && !redirected) {
      const body = (await res.text().catch(() => '')).slice(0, 300);
      throw new HttpError(`${method} ${p} failed: http ${res.status}`, { status: res.status, body });
    }
    return res;
  }

  async json(method, p, opts = {}) {
    return readJson(await this.request(method, p, opts), `${method} ${p}`);
  }

  // binary answer, follows the 302 to the signed cdn url when there is one
  async #download(method, p, { referer, ...opts } = {}) {
    // same headers a browser sends when it opens a file link
    const nav = {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7',
    };
    let res = await this.request(method, p, { ...opts, headers: { ...nav, Referer: referer ?? `${ORIGIN}/` }, redirect: 'manual' });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      await res.arrayBuffer().catch(() => {});
      if (!loc) throw new ClasseVivaError('redirect without a location header', { status: res.status });
      const target = new URL(loc, ORIGIN);
      const headers = { 'User-Agent': this.#ua, ...nav, Referer: `${ORIGIN}/` };
      // the browser sends the session cookies to the cdn too, only for spaggiari hosts
      if (target.hostname.endsWith('.spaggiari.eu')) headers.Cookie = this.jar.header();
      res = await this.#fetchRaw(target, { headers });
      if (!res.ok) throw new HttpError(`download failed: http ${res.status}`, { status: res.status });
    }
    return {
      data: Buffer.from(await res.arrayBuffer()),
      fileName: fileNameOf(res),
      contentType: res.headers.get('content-type'),
    };
  }

  async #s(p) {
    return `/students/${await this.studentId()}${p}`;
  }

  async #parents(p) {
    return `/parents/${await this.studentId()}${p}`;
  }

  async #user(method, root, p, opts) {
    return this.json(method, `/${root}/${await this.studentId()}${p}`, opts);
  }

  async #userDownload(method, root, p, opts) {
    return this.#download(method, `/${root}/${await this.studentId()}${p}`, opts);
  }

  // ---- account ----

  whoami() {
    return this.json('GET', '/misc/whoami');
  }

  async functions() {
    return this.json('GET', await this.#s('/_functions'));
  }

  async periods() {
    return arr((await this.json('GET', await this.#s('/periods')))?.periods);
  }

  async card() {
    return (await this.json('GET', await this.#s('/card')))?.card ?? null;
  }

  portfolio() {
    return this.json('GET', '/xauth/myportfolio');
  }

  // account management, bodies come from the openapi file
  connectAccount({ email, password, force } = {}) {
    return this.json('POST', '/xauth/connect', { json: { email, password, force } });
  }

  disconnectAccount(body = {}) {
    return this.json('POST', '/xauth/disconnect', { json: body });
  }

  changePassword({ oldPass, newPass, newPassCpy = newPass }) {
    return this.json('POST', '/xauth/changepassword', { json: { oldPass, newPass, newPassCpy } });
  }

  // ---- overview ----

  async dashboard() {
    return this.json('GET', await this.#s('/dashboard'));
  }

  async overview(from, to) {
    return this.json('GET', await this.#s(`/overview/all26/${ymd(toDate(from))}/${ymd(toDate(to))}`));
  }

  async subjects() {
    return arr((await this.json('GET', await this.#s('/subjects')))?.subjects);
  }

  // ---- grades ----

  async grades() {
    return arr((await this.json('GET', await this.#s('/grades26')))?.grades);
  }

  // empty maps are normalized to {}
  async averages(subjectId) {
    const p = subjectId === undefined ? '/avg/' : `/avg/${seg(subjectId)}`;
    const d = await this.json('GET', await this.#s(p));
    const subjectAverages = Object.fromEntries(
      Object.entries(obj(d?.subjectAverages)).map(([k, s]) => [k, { ...s, periodAverages: obj(s?.periodAverages) }]),
    );
    return { subjectAverages, generalAverages: obj(d?.generalAverages) };
  }

  // ---- agenda and lessons ----

  async agenda(from, to, code = 'all') {
    const a = toDate(from);
    const b = toDate(to);
    const d = await this.json('GET', await this.#s(`/agendav2/${seg(code)}/${ymd(a)}/${ymd(b)}`));
    // the api can return days past the range
    return arr(d?.agenda).filter((e) => {
      const day = String(e.evtDatetimeBegin).slice(0, 10);
      return day >= iso(a) && day <= iso(b);
    });
  }

  async lessons(from, to = from) {
    const a = toDate(from);
    const b = toDate(to);
    const p = ymd(a) === ymd(b) ? `/lessons/${ymd(a)}` : `/lessons/${ymd(a)}/${ymd(b)}`;
    return arr((await this.json('GET', await this.#s(p)))?.lessons);
  }

  async lessonsToday() {
    return arr((await this.json('GET', await this.#s('/lessons/today')))?.lessons);
  }

  async lessonsBySubject(subjectId, from, to) {
    const p = `/lessons/subject/${seg(subjectId)}/${ymd(toDate(from))}/${ymd(toDate(to))}`;
    return arr((await this.json('GET', await this.#s(p)))?.lessons);
  }

  // ---- absences ----

  async absences(from, to) {
    const p = from && to ? `/absences/details/${ymd(toDate(from))}/${ymd(toDate(to))}` : '/absences/details/';
    return arr((await this.json('GET', await this.#s(p)))?.events);
  }

  async justificationSettings() {
    return this.json('GET', await this.#s('/absences/librettowebconf'));
  }

  async justifications() {
    return this.json('GET', await this.#s('/absences/librettoweb'));
  }

  // experimental, the body is not documented upstream
  async submitJustification(body) {
    return this.json('POST', await this.#s('/absences/librettoweb'), bodyOpts(body));
  }

  async deleteJustification(id) {
    return this.json('DELETE', await this.#s(`/absences/librettoweb/${seg(id)}`));
  }

  // ---- didactics ----

  async didactics() {
    // the api key is misspelled upstream
    const d = await this.json('GET', await this.#s('/didactics'));
    return arr(d?.didacticts ?? d?.didactics);
  }

  // upstream does not say whether id is contentId or objectId
  async didacticsItem(id) {
    return this.#download('GET', await this.#s(`/didactics/item/${seg(id)}`));
  }

  // ---- homeworks ----

  async homeworks() {
    return arr((await this.json('GET', await this.#s('/homeworks/index')))?.items);
  }

  async homework(evtId) {
    return (await this.homeworks()).find((h) => h.evtId === evtId) ?? null;
  }

  // takes an evtId or a homework item, returns the updated item
  async setHomeworkDone(homework, done = true) {
    const isItem = homework && typeof homework === 'object';
    const evtId = isItem ? homework.evtId : homework;
    const code = (isItem && homework.evtCode) || 'NEWDC';
    if (!Number.isInteger(evtId)) throw new TypeError('evtId must be an integer');
    const p = await this.#s(`/homeworks/setHomeworkMarkedDone/${seg(code, evtId)}`);
    return this.json('POST', p, { json: { homeworkMarkedDone: Boolean(done) } });
  }

  // the ids a, b and c are positional and not fully documented
  async downloadTeacherFile(a, b, c) {
    return this.#download('GET', await this.#s(`/homeworks/downloadTeacherFile/${seg(a, b, c)}`));
  }

  async downloadStudentFile(a, b, c) {
    return this.#download('GET', await this.#s(`/homeworks/downloadStudentFile/${seg(a, b, c)}`));
  }

  // experimental, no body documented upstream
  async sendHomeworkMessage(a, b, body) {
    return this.json('POST', await this.#s(`/homeworks/insertStudentMsg/${seg(a, b)}`), bodyOpts(body));
  }

  async uploadStudentFile(a, b, body) {
    return this.json('POST', await this.#s(`/homeworks/uploadStudentFile/${seg(a, b)}`), bodyOpts(body));
  }

  async removeStudentFile(a, b, c) {
    return this.json('POST', await this.#s(`/homeworks/removeStudentFile/${seg(a, b, c)}`));
  }

  async setTeacherMessageStatus(a, b, body) {
    return this.json('POST', await this.#s(`/homeworks/setTeacherMsgStatus/${seg(a, b)}`), bodyOpts(body));
  }

  // ---- noticeboard ----

  async notices() {
    return arr((await this.json('GET', await this.#s('/noticeboard')))?.items);
  }

  // reading also marks the notice as read, reply is sent as json
  readNotice(evtCode, pubId, reply) {
    return this.#notice('read', evtCode, pubId, reply);
  }

  readNoticeMulti(evtCode, pubId, reply) {
    return this.#notice('readmulti', evtCode, pubId, reply);
  }

  async #notice(kind, evtCode, pubId, reply) {
    const p = await this.#s(`/noticeboard/${kind}/${seg(evtCode, pubId)}/101`);
    return this.json('POST', p, reply === undefined ? {} : { json: reply });
  }

  async noticeAttachment(evtCode, pubId, attachNum = 1) {
    return this.#download('GET', await this.#s(`/noticeboard/attach/${seg(evtCode, pubId, attachNum)}`), {
      referer: `${ORIGIN}/fe/fam/old_bacheca`,
    });
  }

  // ---- notes ----

  async notes() {
    const d = await this.json('GET', await this.#s('/notes/all/'));
    return Object.fromEntries(NOTE_TYPES.map((t) => [t, arr(d?.[t])]));
  }

  async markNoteRead(type, id) {
    if (!NOTE_TYPES.includes(type)) throw new TypeError(`type must be one of ${NOTE_TYPES.join(', ')}`);
    return this.json('POST', await this.#s(`/notes/${seg(type)}/read/${seg(id)}`));
  }

  // ---- documents ----

  async documents() {
    const d = await this.json('POST', await this.#s('/documents'));
    return { documents: arr(d?.documents), schoolReports: arr(d?.schoolReports) };
  }

  async checkDocument(hash) {
    return this.json('POST', await this.#s(`/documents/check/${seg(hash)}`));
  }

  async readDocument(hash) {
    return this.#download('POST', await this.#s(`/documents/read/${seg(hash)}`));
  }

  // ---- talks ----

  async talkTeachers() {
    return arr((await this.json('GET', await this.#parents('/talks/teachers')))?.teachers);
  }

  // teacherId is numeric here, without the A prefix
  async talkFrames(teacherId, from, to) {
    const p = `/talks/getframes/${seg(teacherId)}/${ymd(toDate(from))}/${ymd(toDate(to))}`;
    return arr((await this.json('GET', await this.#parents(p)))?.frames);
  }

  async myTalks(from, to) {
    const p = from && to ? `/talks/mytalks/${ymd(toDate(from))}/${ymd(toDate(to))}` : '/talks/mytalks';
    return arr((await this.json('GET', await this.#parents(p)))?.talks);
  }

  async teachersFrames(from, to) {
    return this.json('GET', await this.#parents(`/talks/teachersframes2/${ymd(toDate(from))}/${ymd(toDate(to))}`));
  }

  async overallTalks() {
    return arr((await this.json('GET', await this.#parents('/overalltalks/list')))?.overallTalks);
  }

  async overallTalkFrames(a, b) {
    return this.json('GET', await this.#parents(`/overalltalks/getframes/${seg(a, b)}`));
  }

  // experimental, positional ids and bodies are not documented upstream
  async bookTalk(a, b, c, body) {
    return this.json('POST', await this.#parents(`/talks/book/${seg(a, b, c)}`), bodyOpts(body));
  }

  async deleteTalk(a) {
    return this.json('POST', await this.#parents(`/talks/delete/${seg(a)}`));
  }

  async setMyTalkMessage(a, body) {
    return this.json('POST', await this.#parents(`/talks/mymessage/${seg(a)}`), bodyOpts(body));
  }

  async setTeacherTalkMessage(a, body) {
    return this.json('POST', await this.#parents(`/talks/teachermessage/${seg(a)}`), bodyOpts(body));
  }

  async bookOverallTalk(a, b, c, d, body) {
    return this.json('POST', await this.#parents(`/overalltalks/book/${seg(a, b, c, d)}`), bodyOpts(body));
  }

  async deleteOverallTalk(a, b) {
    return this.json('POST', await this.#parents(`/overalltalks/delete/${seg(a, b)}`));
  }

  // ---- payments ----

  // earlier school years are included, pass schoolYear to filter
  async payments({ schoolYear } = {}) {
    const items = arr((await this.json('GET', await this.#parents('/pagoonline/payments')))?.items);
    return schoolYear === undefined ? items : items.filter((i) => String(i.schoolYear) === String(schoolYear));
  }

  async paymentFile(a) {
    return this.#download('GET', await this.#parents(`/pagoonline/downloadfile/${seg(a)}`));
  }

  async paymentReceipt(a, b) {
    return this.#download('GET', await this.#parents(`/pagoonline/downloadpayment/${seg(a, b)}`));
  }

  async paymentPrivacy() {
    return this.json('GET', await this.#parents('/pagoonline/getprivacy'));
  }

  async setPaymentPrivacy(body) {
    return this.json('POST', await this.#parents('/pagoonline/setprivacy'), bodyOpts(body));
  }

  async privacyFile(a) {
    return this.#download('POST', await this.#parents(`/pagoonline/downloadfileprivacy/${seg(a)}`));
  }

  // ---- misc ----

  async schoolbooks() {
    return arr((await this.json('GET', await this.#s('/schoolbooks/index')))?.schoolbooks);
  }

  async recoveries(a) {
    return this.json('GET', await this.#s(`/recoveries/list/${seg(a)}`));
  }
}
