/// <reference types="node" />

export type DateInput = Date | string;

export interface ClasseVivaOptions {
  username: string;
  password: string;
  /** school code, usually empty */
  cid?: string;
  pin?: string;
  /** account to pick when several match the login */
  account?: string;
  /** skip the whoami lookup */
  studentId?: number | string;
  fetch?: typeof fetch;
  userAgent?: string;
  /** request timeout in ms, 0 disables it, default 30000 */
  timeout?: number;
  /** cookies from a previous session, see jar.toJSON() */
  session?: Record<string, string>;
}

export interface RequestOptions {
  json?: unknown;
  form?: Record<string, string>;
  body?: BodyInit;
  redirect?: 'follow' | 'manual';
}

export interface Download {
  data: Buffer;
  fileName: string | null;
  contentType: string | null;
}

export interface Whoami {
  id: string;
  account_type: string;
  sede_codice: string;
  anno_scol: string | number;
  cognome: string;
  nome: string;
  classe_ident: string;
  classe_desc: string;
  data_nascita: string;
  codice_fisc: string;
  login_type: string;
  last_login_at: string;
  email: string;
  schoolpass: unknown;
}

export interface Period {
  periodCode: string;
  periodPos: number;
  periodDesc: string;
  periodLabel: string;
  isFinal: boolean;
  dateStart: string;
  dateEnd: string;
  miurDivisionCode: string;
}

export interface Card {
  ident: string;
  usrType: string;
  usrId: number;
  miurSchoolCode: string;
  miurDivisionCode: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  fiscalCode: string;
  schCode: string;
  schName: string;
  schDedication: string;
  schCity: string;
  schProv: string;
}

export interface Subject {
  id: number;
  description: string;
  order: number;
  teachers: { teacherId: string; teacherName: string }[];
}

export interface Grade {
  subjectId: number;
  subjectCode: string | null;
  subjectDesc: string;
  evtId: number;
  evtCode: string;
  evtDate: string;
  decimalValue: number | null;
  displayValue: string;
  displaPos: number;
  notesForFamily: string;
  color: 'green' | 'yellow' | 'red' | 'orange' | string;
  canceled: boolean;
  underlined: boolean;
  periodPos: number;
  periodDesc: string;
  periodLabel: string;
  componentPos: 1 | 2 | 3;
  componentDesc: string;
  weightFactor: number;
  noAverage: boolean;
  teacherName: string;
  evtPosition: string;
}

export interface PeriodAverage {
  periodPos: number;
  periodDesc: string;
  periodLabel: string;
  average: number | null;
  color: string;
  gradeCount?: number;
  subjectCount?: number;
}

export interface SubjectAverage {
  subjectId: number;
  subjectCode: string | null;
  subjectDesc: string;
  periodAverages: Record<string, PeriodAverage>;
  globalAverage: PeriodAverage;
}

export interface Averages {
  subjectAverages: Record<string, SubjectAverage>;
  generalAverages: Record<string, PeriodAverage>;
}

export interface AgendaEvent {
  evtId: number;
  evtCode: 'AGNT' | 'AGHW' | 'AGCR' | string;
  evtDatetimeBegin: string;
  evtDatetimeEnd: string;
  isFullDay: boolean;
  notes: string;
  authorName: string;
  classDesc: string;
  subjectId: number | null;
  subjectDesc: string | null;
  homeworkId: number | null;
}

export interface Lesson {
  evtId: number;
  evtDate: string;
  evtCode: 'LSF0' | 'LSC0' | string;
  evtHPos: number;
  evtDuration: number;
  classDesc: string;
  authorName: string;
  subjectId: number;
  subjectCode: string | null;
  subjectDesc: string;
  lessonType: string;
  lessonArg: string;
}

export interface AbsenceEvent {
  evtId: number;
  evtCode: 'ABA0' | 'ABR0' | 'ABR1' | 'ABU0' | string;
  evtDate: string;
  evtHPos: number | null;
  evtValue: number | null;
  isJustified: boolean;
  justifReasonCode: string | null;
  justifReasonDesc: string | null;
  hoursAbsence: unknown[];
  webJustifStatus: number;
}

export interface Homework {
  evtId: number;
  evtCode: string;
  teacherId: number;
  teacherName: string;
  homeworkDesc: string;
  homeworkDone: boolean;
  homeworkMarkedDone: boolean;
  assignmentDate: string | null;
  assignmentTime: string | null;
  expiryDate: string | null;
  expiryTime: string | null;
  studentAttachmentsAllowed: boolean;
  subjectId: number;
  subjectDesc: string;
  lastStudentMsg: unknown;
  lastTeacherMsg: unknown;
  newMessages: boolean;
  teacherFiles: unknown[];
  teacherLinks: unknown[];
  studentFiles: unknown[];
  correctedFiles: unknown[];
}

export interface NoticeAttachment {
  fileName: string;
  attachNum: number;
}

export interface Notice {
  pubId: number;
  pubDT: string;
  readStatus: boolean;
  evtCode: string;
  cntId: number;
  cntValidFrom: string;
  cntValidTo: string;
  cntValidInRange: boolean;
  cntStatus: string;
  cntTitle: string;
  cntNum: string;
  cntCategory: string;
  cntHasChanged: boolean;
  cntHasAttach: boolean;
  needJoin: boolean;
  needReply: boolean;
  needFile: boolean;
  needSign: boolean;
  evento_id: string;
  dinsert_allegato: string | null;
  attachments: NoticeAttachment[];
}

export interface NoticeContent {
  item: { title: string; text: string };
  reply: { replJoin: boolean; replText: string | null; replFile: unknown; replSign: unknown };
}

export interface DidacticsTeacher {
  teacherId: string;
  teacherName: string;
  teacherFirstName: string;
  teacherLastName: string;
  folders: {
    folderId: number;
    folderName: string;
    lastShareDT: string;
    contents: {
      contentId: number;
      contentName: string;
      objectId: number;
      objectType: 'file' | 'link' | string;
      shareDT: string;
    }[];
  }[];
}

export type NoteType = 'NTTE' | 'NTCL' | 'NTWN' | 'NTST';
export type Notes = Record<NoteType, Record<string, unknown>[]>;

export interface Documents {
  documents: Record<string, unknown>[];
  schoolReports: Record<string, unknown>[];
}

export interface TalkTeacher {
  teacherId: number;
  teacherName: string;
  subjects: { subjectId: number; description: string }[];
  hasOpenTalks: boolean;
}

export interface TalkFrame {
  teacherId: number;
  frameId: number;
  frameHPos: number;
  frameDate: string;
  framePlace: string;
  frameTimeRange: string;
  frameTimeFrom: string;
  frameTimeTo: string;
  overallSlots: number;
  busySlotMask: string;
  busySlotFlags: unknown;
  message: string | null;
  freeSlotTimeRange: { pos: number; time: string }[];
}

export interface Payment {
  evtId: number;
  evtType: 'POL01' | 'POL02' | string;
  schoolYear: number | string;
  evtDesc: string;
  evtAnn: string;
  payReasonId: number;
  payReasonDesc: string;
  partecipation: unknown;
  cntHasAttach: boolean;
  payPlan: {
    payId: number;
    amountDue: number;
    deadlineDate: string;
    payExpired: boolean;
    amountPaid: number;
    amountBonus: number;
    payDate: string | null;
    payStatus: number;
    payKey: string | null;
    payIndex: number;
    payFile: unknown;
    scuolapayEnabled: boolean;
  }[];
}

export interface SchoolbookCourse {
  courseId: number;
  courseDesc: string;
  books: {
    bookId: number;
    isbnCode: string;
    title: string;
    subheading: string;
    volume: string;
    author: string;
    publisher: string;
    subjectDesc: string;
    price: number;
    toBuy: boolean;
    newAdoption: boolean;
    alreadyOwned: boolean;
    alreadyInUse: boolean;
    recommended: boolean;
    recommendedFor: string;
    coverUrl: string;
    publisherUnlockCode: string | null;
  }[];
}

export interface CookieJar {
  header(): string;
  has(name: string): boolean;
  clear(): void;
  toJSON(): Record<string, string>;
}

/** loosely typed, upstream does not document these answers */
export type Loose = Promise<any>;

export declare class ClasseViva {
  constructor(options: ClasseVivaOptions);
  readonly jar: CookieJar;

  login(): Promise<void>;
  studentId(): Promise<number>;
  request(method: string, path: string, options?: RequestOptions): Promise<Response>;
  json(method: string, path: string, options?: RequestOptions): Loose;

  whoami(): Promise<Whoami>;
  functions(): Loose;
  periods(): Promise<Period[]>;
  card(): Promise<Card | null>;
  portfolio(): Loose;
  connectAccount(data: { email: string; password?: string; force?: boolean }): Loose;
  disconnectAccount(body?: object): Loose;
  changePassword(data: { oldPass: string; newPass: string; newPassCpy?: string }): Loose;

  dashboard(): Loose;
  overview(from: DateInput, to: DateInput): Loose;
  subjects(): Promise<Subject[]>;

  grades(): Promise<Grade[]>;
  averages(subjectId?: number): Promise<Averages>;

  agenda(from: DateInput, to: DateInput, code?: 'all' | 'AGNT' | 'AGHW' | 'AGCR' | string): Promise<AgendaEvent[]>;
  lessons(from: DateInput, to?: DateInput): Promise<Lesson[]>;
  lessonsToday(): Promise<Lesson[]>;
  lessonsBySubject(subjectId: number, from: DateInput, to: DateInput): Promise<Lesson[]>;

  absences(from?: DateInput, to?: DateInput): Promise<AbsenceEvent[]>;
  justificationSettings(): Loose;
  justifications(): Loose;
  /** experimental */
  submitJustification(body: unknown): Loose;
  deleteJustification(id: number | string): Loose;

  didactics(): Promise<DidacticsTeacher[]>;
  didacticsItem(id: number | string): Promise<Download>;

  homeworks(): Promise<Homework[]>;
  homework(evtId: number): Promise<Homework | null>;
  setHomeworkDone(homework: number | Pick<Homework, 'evtId' | 'evtCode'>, done?: boolean): Promise<Homework>;
  downloadTeacherFile(a: string | number, b: string | number, c: string | number): Promise<Download>;
  downloadStudentFile(a: string | number, b: string | number, c: string | number): Promise<Download>;
  /** experimental */
  sendHomeworkMessage(a: string | number, b: string | number, body?: unknown): Loose;
  /** experimental */
  uploadStudentFile(a: string | number, b: string | number, body?: unknown): Loose;
  /** experimental */
  removeStudentFile(a: string | number, b: string | number, c: string | number): Loose;
  /** experimental */
  setTeacherMessageStatus(a: string | number, b: string | number, body?: unknown): Loose;

  notices(): Promise<Notice[]>;
  /** also marks the notice as read */
  readNotice(evtCode: string, pubId: number, reply?: unknown): Promise<NoticeContent>;
  readNoticeMulti(evtCode: string, pubId: number, reply?: unknown): Loose;
  noticeAttachment(evtCode: string, pubId: number, attachNum?: number): Promise<Download>;

  notes(): Promise<Notes>;
  markNoteRead(type: NoteType, id: number | string): Loose;

  documents(): Promise<Documents>;
  checkDocument(hash: string): Loose;
  readDocument(hash: string): Promise<Download>;

  talkTeachers(): Promise<TalkTeacher[]>;
  talkFrames(teacherId: number | string, from: DateInput, to: DateInput): Promise<TalkFrame[]>;
  myTalks(from?: DateInput, to?: DateInput): Promise<Record<string, unknown>[]>;
  teachersFrames(from: DateInput, to: DateInput): Loose;
  overallTalks(): Promise<Record<string, unknown>[]>;
  overallTalkFrames(a: string | number, b: string | number): Loose;
  /** experimental */
  bookTalk(a: string | number, b: string | number, c: string | number, body?: unknown): Loose;
  /** experimental */
  deleteTalk(a: string | number): Loose;
  /** experimental */
  setMyTalkMessage(a: string | number, body?: unknown): Loose;
  /** experimental */
  setTeacherTalkMessage(a: string | number, body?: unknown): Loose;
  /** experimental */
  bookOverallTalk(a: string | number, b: string | number, c: string | number, d: string | number, body?: unknown): Loose;
  /** experimental */
  deleteOverallTalk(a: string | number, b: string | number): Loose;

  payments(filter?: { schoolYear?: number | string }): Promise<Payment[]>;
  paymentFile(a: string | number): Promise<Download>;
  paymentReceipt(a: string | number, b: string | number): Promise<Download>;
  paymentPrivacy(): Loose;
  setPaymentPrivacy(body?: unknown): Loose;
  privacyFile(a: string | number): Promise<Download>;

  schoolbooks(): Promise<SchoolbookCourse[]>;
  recoveries(a: string | number): Loose;

  /** experimental, barely documented upstream */
  readonly canteen: {
    options(meal?: string): Loose;
    events(a: string | number, b: string | number, c: string | number): Loose;
    bookEvents(a: string | number, b: string | number, body?: unknown): Loose;
    bookingState(a: string | number, b: string | number): Loose;
    profile(meal?: string): Loose;
    menu(meal?: string): Loose;
    summaryMeals(meal?: string): Loose;
    wallet(): Loose;
    fileMenu(a: string | number, b: string | number, c: string | number, d: string | number): Promise<Download>;
    downloadFile(a: string | number, b: string | number): Promise<Download>;
  };

  /** experimental, barely documented upstream */
  readonly rollcall: {
    options(a: string | number): Loose;
    events(a: string | number, b: string | number, c: string | number): Loose;
    create(a: string | number, body?: unknown): Loose;
    update(a: string | number, b: string | number, body?: unknown): Loose;
    remove(a: string | number, b: string | number): Loose;
    bookingState(a: string | number, b: string | number): Loose;
    assets(a?: string): Loose;
  };
}

export declare class ClasseVivaError extends Error {
  status?: number;
  body?: string;
  constructor(message: string, details?: { status?: number; body?: string; cause?: unknown });
}
export declare class AuthError extends ClasseVivaError {}
export declare class HttpError extends ClasseVivaError {}

export declare function iso(d: Date): string;
export declare function ymd(d: Date): string;
export declare function today(): Date;
export declare function addDays(d: Date, n: number): Date;
export declare function parseDate(s: string): Date;
