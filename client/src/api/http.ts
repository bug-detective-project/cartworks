/** An answer of the API that is not a success, with the message the server wrote for the user. */
export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

let sessionEnded: (() => void) | undefined;

/**
 * Tells the app when the server stops recognizing the session (it expired, or was ended elsewhere):
 * any request answered with 401. Asking who is signed in and trying to sign in are not that: a
 * guest and a wrong password get 401 too. Returns how to stop listening.
 */
export function onSessionEnded(listener: () => void): () => void {
  sessionEnded = listener;
  return () => {
    sessionEnded = sessionEnded === listener ? undefined : sessionEnded;
  };
}

interface ErrorBody {
  error?: string;
  fields?: Record<string, string>;
}

/** Calls the API and gives the JSON it answered (undefined for an empty answer). */
export async function request<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const response = await fetch(path, {
    method: init.method ?? 'GET',
    headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: init.signal,
  });

  if (response.status === 401 && !path.startsWith('/api/auth/') && !(path === '/api/me' && init.method === undefined)) {
    sessionEnded?.();
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ErrorBody;
    throw new ApiError(response.status, body.error ?? `The request failed (${response.status})`, body.fields);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
