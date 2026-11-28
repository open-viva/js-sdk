// minimal cookie jar, keeps name=value pairs only
export class CookieJar {
  #cookies = new Map();

  constructor(initial = {}) {
    for (const [k, v] of Object.entries(initial ?? {})) this.#cookies.set(k, v);
  }

  absorb(res) {
    for (const line of res.headers.getSetCookie?.() ?? []) {
      const [pair] = line.split(';');
      const i = pair.indexOf('=');
      if (i < 1) continue;
      const k = pair.slice(0, i).trim();
      const v = pair.slice(i + 1).trim();
      if (!v || v === 'deleted') this.#cookies.delete(k);
      else this.#cookies.set(k, v);
    }
  }

  header() {
    return [...this.#cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  has(name) {
    return this.#cookies.has(name);
  }

  clear() {
    this.#cookies.clear();
  }

  toJSON() {
    return Object.fromEntries(this.#cookies);
  }
}
