import { fileURLToPath } from 'node:url';
import type { RequestHandler } from 'express';
import * as OpenApiValidator from 'express-openapi-validator';
import { HttpError, UnprocessableError } from './errors.ts';

/** The contract of the API. It is written first, and the server and the client both follow it. */
const CONTRACT_FILE = fileURLToPath(new URL('../openapi.yaml', import.meta.url));

/**
 * Checks every request against the contract before a route sees it: types, required fields,
 * formats and limits of what the contract names. A field the contract does not name passes, as
 * OpenAPI says by default, so a route must take only the fields it means to use.
 */
export function contractMiddleware(): RequestHandler[] {
  return OpenApiValidator.middleware({
    apiSpec: CONTRACT_FILE,
    // Every problem of a request at once, so a form shows all its errors in one go.
    validateRequests: { allErrors: true },
    validateResponses: false,
    // An address the contract does not have is simply not found.
    ignoreUndocumented: true,
  });
}

interface ContractProblem {
  path: string;
  message: string;
  errorCode?: string;
}

const MESSAGES: Record<string, string> = {
  required: 'This field is required',
  minLength: 'This is too short',
  maxLength: 'This is too long',
  minimum: 'This number is too small',
  maximum: 'This number is too large',
};

/**
 * A request the contract refused, as the answer the screens expect: 422 with one message per
 * field ("/body/email" is the field "email"). Undefined when the error is not the contract's.
 */
export function contractError(error: unknown): HttpError | undefined {
  const { status, errors } = error as { status?: number; errors?: ContractProblem[] };
  if (!Array.isArray(errors) || status === undefined) {
    return undefined;
  }
  if (status !== 400) {
    return new HttpError(status, status === 405 ? 'This cannot be done here' : 'The request is not valid');
  }
  const fields: Record<string, string> = {};
  for (const problem of errors) {
    const field = problem.path.split('/').filter(Boolean).slice(1).join('.') || 'body';
    fields[field] ??= MESSAGES[(problem.errorCode ?? '').split('.')[0]!] ?? 'This is not a valid value';
  }
  return new UnprocessableError(fields);
}
