import type { FieldError } from './FieldError';
import { isRecord } from '../utils/isRecord';

const FIELD_ERROR_STATUSES: ReadonlySet<number> = new Set([400, 422]);

type UnknownRecord = Record<string, unknown>;

function statusOf(input: UnknownRecord): number | undefined {
  const response = isRecord(input.response) ? input.response.status : undefined;
  const status = input.status ?? response;
  return typeof status === 'number' ? status : undefined;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function bodyOf(input: UnknownRecord): unknown {
  if ('errors' in input || 'Errors' in input) {return input;}
  const response = isRecord(input.response) ? input.response.data : undefined;
  const body = input.body ?? input.data ?? response ?? input.details ?? null;
  return typeof body === 'string' ? parseJson(body) : body;
}

function camelSegment(segment: string): string {
  return segment === '' ? segment : segment.charAt(0).toLowerCase() + segment.slice(1);
}

function camelPath(path: string): string {
  return path.split('.').map(camelSegment).join('.');
}

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function fromItem(item: UnknownRecord): FieldError | null {
  const message = textOf(item.reason) ?? textOf(item.message) ?? textOf(item.errorMessage);
  if (message === null) {return null;}
  const rawPath = item.name ?? item.path ?? item.propertyName;
  const path = typeof rawPath === 'string' ? camelPath(rawPath) : '';
  const code = textOf(item.code) ?? textOf(item.errorCode);
  return code === null ? { path, message } : { path, message, code };
}

function fromArray(errors: readonly unknown[]): FieldError[] {
  return errors.filter(isRecord).map(fromItem).filter((error): error is FieldError => error !== null);
}

function messagesOf(value: unknown): string[] {
  const list: unknown[] = Array.isArray(value) ? value : [value];
  return list.map(textOf).filter((message): message is string => message !== null);
}

function fromMap(errors: UnknownRecord): FieldError[] {
  return Object.entries(errors).flatMap(([name, value]) =>
    messagesOf(value).map((message) => ({ path: camelPath(name), message })),
  );
}

/** Returns the field errors of a 400/422 body or of a thrown error carrying one; `[]` for anything else. */
export function parseFieldErrors(errorOrBody: unknown): FieldError[] {
  if (!isRecord(errorOrBody)) {return [];}
  const status = statusOf(errorOrBody);
  if (status !== undefined && !FIELD_ERROR_STATUSES.has(status)) {return [];}
  const body = bodyOf(errorOrBody);
  if (!isRecord(body)) {return [];}
  const errors = body.errors ?? body.Errors;
  if (Array.isArray(errors)) {return fromArray(errors);}
  return isRecord(errors) ? fromMap(errors) : [];
}
