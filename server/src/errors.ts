/** What an answer says when the details are in `fields`, next to each field of the form. */
export const FIELDS_MESSAGE = 'Check the highlighted fields';

/** An answer the API gives on purpose: the status and the message the shopper reads. */
export class HttpError extends Error {
  status: number;
  fields?: Record<string, string>;

  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** 400: the request asks for something the rules of the shop do not allow. */
export class InvalidError extends HttpError {
  constructor(message: string, fields?: Record<string, string>) {
    super(400, message, fields);
  }
}

/** 404: what the request names does not exist. */
export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(404, message);
  }
}

/** 409: the request is well formed, and the state of the order, the stock or the account does not allow it. */
export class ConflictError extends HttpError {
  constructor(message: string, fields?: Record<string, string>) {
    super(409, message, fields);
  }
}

/** 422: the request is understood and a value in it is not acceptable; `fields` says which. */
export class UnprocessableError extends HttpError {
  constructor(fields: Record<string, string>, message = FIELDS_MESSAGE) {
    super(422, message, fields);
  }
}

/** 401: this needs a session, and there is none. */
export class UnauthorizedError extends HttpError {
  constructor(message = 'Sign in to continue') {
    super(401, message);
  }
}

/** 403: there is a session, and its account may not do this. */
export class ForbiddenError extends HttpError {
  constructor(message = 'You cannot do this') {
    super(403, message);
  }
}
