import { readFileSync } from 'node:fs';
import { Ajv } from 'ajv';
import addFormats from 'ajv-formats';
import { expect } from 'vitest';
import { parse } from 'yaml';
import type { Answer } from './api.ts';

type Json = Record<string, unknown>;

export interface Operation {
  operationId: string;
  method: string;
  path: string;
  responses: Record<string, Json>;
}

/** The contract, read from the file the server validates requests with. */
export const contract = parse(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8')) as {
  openapi: string;
  paths: Record<string, Record<string, Json>>;
  components: { schemas: Record<string, Json>; responses: Record<string, Json>; parameters: Record<string, Json> };
};

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/** Every operation of the contract, in the order of the file. */
export const operations: Operation[] = Object.entries(contract.paths).flatMap(([path, item]) =>
  METHODS.filter((method) => item[method] !== undefined).map((method) => {
    const operation = item[method] as { operationId: string; responses: Record<string, Json> };
    return { operationId: operation.operationId, method, path, responses: operation.responses };
  }),
);

/** What a `$ref` points to inside the contract. */
function resolve(ref: string): Json {
  const found = ref
    .replace(/^#\//, '')
    .split('/')
    .reduce<unknown>((node, key) => (node as Json | undefined)?.[key], contract);
  if (found === undefined) {
    throw new Error(`The contract has no ${ref}`);
  }
  return found as Json;
}

/** A copy of a piece of the contract with every `$ref` replaced by what it points to. */
export function inline(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(inline);
  }
  if (node !== null && typeof node === 'object') {
    const { $ref, ...rest } = node as Json;
    return typeof $ref === 'string' ? inline(resolve($ref)) : Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, inline(value)]));
  }
  return node;
}

// OpenAPI 3.0 schemas: `nullable` is Ajv's own keyword, `example` is only documentation.
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats.default(ajv);

/** The schema of the body an operation answers a status with; undefined when it answers no body. */
export function responseSchema(operationId: string, status: number): Json | undefined {
  const operation = operations.find((candidate) => candidate.operationId === operationId);
  if (!operation) {
    throw new Error(`The contract has no operation ${operationId}`);
  }
  const response = operation.responses[String(status)];
  if (response === undefined) {
    throw new Error(`The contract does not say ${operationId} may answer ${status} (it says ${Object.keys(operation.responses).join(', ')})`);
  }
  const content = (inline(response) as { content?: Record<string, { schema: Json }> }).content;
  return content?.['application/json']?.schema;
}

/**
 * The server validates what comes in; the tests validate what goes out. An answer passes when the
 * contract documents its status for the operation and its body fits the schema of that status.
 */
export function expectContract(operationId: string, answer: Answer<unknown>): void {
  const schema = responseSchema(operationId, answer.status);
  if (schema === undefined) {
    expect(answer.body, `${operationId} answers ${answer.status} with no body`).toEqual({});
    return;
  }
  const validate = ajv.compile(schema);
  const valid = validate(answer.body);
  expect(valid ? [] : validate.errors, `${operationId} ${answer.status}: ${JSON.stringify(answer.body)}`).toEqual([]);
}

/** Compiles a schema of the contract: it throws when the schema itself is malformed. */
export function compiles(schema: unknown): boolean {
  ajv.compile(inline(schema) as Json);
  return true;
}
