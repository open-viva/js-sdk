# @open-viva/js-sdk

a complete, zero dependency javascript client for the classeviva (spaggiari) student api. node 20 or newer, esm only, typescript types included.

based off the docs at https://github.com/open-viva/endpoints, is not affiliated with spaggiari.

## install

install it from npm:

```
npm install @open-viva/js-sdk
```

## quick start

```js
import { ClasseViva } from '@open-viva/js-sdk';

const cv = new ClasseViva({ username: 'your_user', password: 'your_pass' });

const homeworks = await cv.homeworks();
const updated = await cv.setHomeworkDone(homeworks[0], true);

const grades = await cv.grades();
const agenda = await cv.agenda('2026-12-01', '2026-12-15');

const notice = (await cv.notices())[0];
const file = await cv.noticeAttachment(notice.evtCode, notice.pubId, 1);
// file.data is a Buffer, file.fileName and file.contentType are set when known
```

## options

| option | notes |
|---|---|
| username, password | required |
| cid | school code, usually empty |
| pin | only if your account has one |
| account | account to pick if several match the login |
| studentId | skip the whoami lookup |
| fetch | custom fetch, handy for tests or a proxy |
| userAgent | override the default user agent |
| timeout | request timeout in ms, default 30000, 0 disables it |
| session | cookies from a previous session, see below |

## how it behaves

- login is lazy and automatic, the first call logs in
- the session lives in memory and is renewed once by itself on a 401
- concurrent calls share a single login
- the numeric student id comes from whoami and is cached, you never pass it
- dates can be Date objects or YYYY-MM-DD strings (YYYYMMDD works too)
- list methods return plain arrays, a missing or empty list is always []
- averages() turns the empty [] maps of the api into {}
- agenda() drops events outside the requested range, the api may return later days
- file downloads return `{ data, fileName, contentType }` and follow the signed cdn redirect for you, sending the same browser like headers and session cookies the web client sends
- every method that talks to the api throws a ClasseVivaError subclass on failure

### sessions

```js
const cv = new ClasseViva({ username, password, session: saved });
saved = cv.jar.toJSON(); // store this to skip the next login
```

### errors

```js
import { AuthError, HttpError, ClasseVivaError } from '@open-viva/js-sdk';

try {
  await cv.grades();
} catch (e) {
  if (e instanceof AuthError) console.log('check the credentials');
  else if (e instanceof HttpError) console.log(e.status, e.body);
}
```

- AuthError: bad credentials, expired password, login flow problems
- HttpError: non 2xx answer, with status and the first part of the body
- ClasseVivaError: base class, also used for network errors and invalid json

## methods

### account

| method | returns |
|---|---|
| login() | forces a fresh login |
| studentId() | numeric student id |
| whoami() | profile |
| functions() | enabled web sections and options |
| periods() | school periods |
| card() | student card with school info |
| portfolio() | accounts linked to the login |
| connectAccount({ email, password, force }) | links another account |
| disconnectAccount(body) | unlinks an account |
| changePassword({ oldPass, newPass, newPassCpy }) | changes the password |

### overview

| method | returns |
|---|---|
| dashboard() | latest grades, absences, lessons, homeworks and averages in one call |
| overview(from, to) | lessons, agenda, grades, notes and homeworks for a range |
| subjects() | subjects with teachers |

### grades, agenda, lessons

| method | returns |
|---|---|
| grades() | all grades of the year |
| averages(subjectId?) | { subjectAverages, generalAverages } |
| agenda(from, to, code = 'all') | events, code can be AGNT, AGHW or AGCR |
| lessons(from, to = from) | lessons in a range |
| lessonsToday() | today's lessons |
| lessonsBySubject(subjectId, from, to) | lessons of one subject |

### absences

| method | returns |
|---|---|
| absences(from?, to?) | absences, late entries and early exits, whole year without dates |
| justificationSettings() | online justification settings and causals |
| justifications() | online justifications |
| submitJustification(body) | experimental |
| deleteJustification(id) | removes an online justification |

### homeworks

| method | returns |
|---|---|
| homeworks() | all homeworks |
| homework(evtId) | one homework or null |
| setHomeworkDone(evtIdOrItem, done = true) | the updated homework, sends a json body {"homeworkMarkedDone": true or false}, as seen in the real web client traffic |
| downloadTeacherFile(a, b, c) | file, the ids are not fully documented |
| downloadStudentFile(a, b, c) | file, the ids are not fully documented |
| sendHomeworkMessage(a, b, body) | experimental |
| uploadStudentFile(a, b, body) | experimental |
| removeStudentFile(a, b, c) | experimental |
| setTeacherMessageStatus(a, b, body) | experimental |

### noticeboard, notes, documents, didactics

| method | returns |
|---|---|
| notices() | noticeboard list with attachment names |
| readNotice(evtCode, pubId, reply?) | notice text, also marks it as read |
| readNoticeMulti(evtCode, pubId, reply?) | same call as read with the multi path |
| noticeAttachment(evtCode, pubId, attachNum = 1) | file |
| notes() | { NTTE, NTCL, NTWN, NTST } |
| markNoteRead(type, id) | marks a note as read |
| documents() | { documents, schoolReports } |
| checkDocument(hash) | document check |
| readDocument(hash) | file |
| didactics() | teachers, folders and contents |
| didacticsItem(id) | file |

### talks

| method | returns |
|---|---|
| talkTeachers() | teachers available for talks |
| talkFrames(teacherId, from, to) | free frames of a teacher |
| myTalks(from?, to?) | your talks |
| teachersFrames(from, to) | frames of all teachers |
| overallTalks() | general talks |
| overallTalkFrames(a, b) | frames of a general talk |
| bookTalk(a, b, c, body) | experimental |
| deleteTalk(a) | experimental |
| setMyTalkMessage(a, body) | experimental |
| setTeacherTalkMessage(a, body) | experimental |
| bookOverallTalk(a, b, c, d, body) | experimental |
| deleteOverallTalk(a, b) | experimental |

### payments, schoolbooks, misc

| method | returns |
|---|---|
| payments({ schoolYear }?) | payments, optionally filtered by school year |
| paymentFile(a) | file |
| paymentReceipt(a, b) | file |
| paymentPrivacy() | privacy state |
| setPaymentPrivacy(body) | experimental |
| privacyFile(a) | file |
| schoolbooks() | courses with their books |
| recoveries(a) | recoveries list |

### canteen and roll call

barely documented upstream, so everything here is experimental.

- cv.canteen: options, events, bookEvents, bookingState, profile, menu, summaryMeals, wallet, fileMenu, downloadFile
- cv.rollcall: options, events, create, update, remove, bookingState, assets

### low level

```js
const res = await cv.request('GET', '/misc/whoami'); // raw Response
const data = await cv.json('GET', '/misc/whoami');   // parsed json
```

paths are relative to https://web.spaggiari.eu/rest/w1 and get the same login and 401 handling as every other method.

## experimental endpoints

methods marked experimental map documented paths whose body or response is not documented upstream. they take the body you give them as is: a plain object is sent as json, a string, URLSearchParams or FormData is passed through. 

## tests

```
npm test
```

the tests use a fake fetch and never touch the real api.

## license

mit
