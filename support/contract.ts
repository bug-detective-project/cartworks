import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv } from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

type Json = Record<string, unknown>;

/**
 * The contract of the API as the shop published it: a copy of main's server/openapi.yaml, kept
 * here so that Gate 2 judges an answer by the contract and not by whatever the workspace holds
 * (a test of this folder checks that the copy is main's, to the letter).
 */
const contract = parse(readFileSync(join(import.meta.dirname, 'openapi.yaml'), 'utf8')) as {
  paths: Record<string, Record<string, Json>>;
};

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const operations = Object.values(contract.paths).flatMap((item) =>
  METHODS.filter((method) => item[method] !== undefined).map((method) => item[method] as { operationId: string; responses: Record<string, Json> }),
);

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
function inline(node: unknown): unknown {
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

/**
 * What is wrong with an answer, by the contract: nothing (an empty list) when the contract
 * describes this status for the operation and the body fits its schema.
 */
export function contractProblems(operationId: string, status: number, body: unknown): string[] {
  const operation = operations.find((candidate) => candidate.operationId === operationId);
  if (!operation) {
    throw new Error(`The contract has no operation ${operationId}`);
  }
  const response = operation.responses[String(status)];
  if (response === undefined) {
    return [`${operationId} may not answer ${status}: the contract says ${Object.keys(operation.responses).join(', ')}`];
  }
  const schema = (inline(response) as { content?: Record<string, { schema: Json }> }).content?.['application/json']?.schema;
  if (schema === undefined) {
    return body === undefined || body === '' ? [] : [`${operationId} answers ${status} with no body, and this one has one`];
  }
  const validate = ajv.compile(schema);
  return validate(body) ? [] : (validate.errors ?? []).map((error) => `${operationId} ${status}: ${error.instancePath || '/'} ${error.message}`);
}
