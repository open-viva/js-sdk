export class ClasseVivaError extends Error {
  constructor(message, { status, body, cause } = {}) {
    super(message, { cause });
    this.name = new.target.name;
    this.status = status;
    this.body = body;
  }
}

// bad credentials, expired password, login flow problems
export class AuthError extends ClasseVivaError {}

// non 2xx answer from the rest api
export class HttpError extends ClasseVivaError {}
