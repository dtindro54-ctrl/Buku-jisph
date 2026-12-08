import { serverConfig } from './config.ts';

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export interface FirestoreDocResult<T> {
  id: string;
  data: T;
  updateTime?: string;
}

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  serverConfig.firebaseProjectId
)}/databases/${encodeURIComponent(serverConfig.firestoreDatabaseId)}/documents`;

const DOC_NAME_PREFIX = `projects/${serverConfig.firebaseProjectId}/databases/${serverConfig.firestoreDatabaseId}/documents`;

export function toFirestoreValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  if (typeof value === 'number') {
    if (Number.isInteger(value)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function toFirestoreFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      fields[key] = toFirestoreValue(val);
    }
  }
  return fields;
}

export function fromFirestoreValue(val: FirestoreValue): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function parseDocument<T>(doc: FirestoreDocument): FirestoreDocResult<T> {
  const segments = doc.name.split('/');
  const id = segments[segments.length - 1];
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    data[k] = fromFirestoreValue(v);
  }
  return {
    id,
    data: data as T,
    updateTime: doc.updateTime,
  };
}

function buildHeaders(idToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export class FirestoreRestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Firestore HTTP ${res.status}`;
    let code: string | undefined;
    try {
      const payload = (await res.json()) as {
        error?: { message?: string; status?: string };
      };
      if (payload?.error?.message) message = payload.error.message;
      if (payload?.error?.status) code = payload.error.status;
    } catch {
      // Abaikan body non-JSON
    }
    throw new FirestoreRestError(message, res.status, code);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function fsGetDoc<T>(
  collectionName: string,
  docId: string,
  idToken?: string
): Promise<FirestoreDocResult<T> | null> {
  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(idToken),
  });
  if (res.status === 404) return null;
  const doc = await handleResponse<FirestoreDocument>(res);
  return parseDocument<T>(doc);
}

export async function fsListCollection<T>(
  collectionName: string,
  idToken?: string,
  pageSize = 200
): Promise<FirestoreDocResult<T>[]> {
  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}?pageSize=${pageSize}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(idToken),
  });
  const body = await handleResponse<{ documents?: FirestoreDocument[] }>(res);
  return (body.documents || []).map((doc) => parseDocument<T>(doc));
}

export interface QueryFilter {
  field: string;
  op: 'EQUAL' | 'IN' | 'GREATER_THAN_OR_EQUAL' | 'LESS_THAN_OR_EQUAL';
  value: unknown;
}

export async function fsQueryCollection<T>(
  collectionName: string,
  filters: QueryFilter[],
  idToken?: string,
  limit = 200
): Promise<FirestoreDocResult<T>[]> {
  const url = `${FIRESTORE_BASE}:runQuery`;

  const fieldFilters = filters.map((f) => ({
    fieldFilter: {
      field: { fieldPath: f.field },
      op: f.op,
      value: toFirestoreValue(f.value),
    },
  }));

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collectionName }],
    limit,
  };

  if (fieldFilters.length === 1) {
    structuredQuery.where = fieldFilters[0];
  } else if (fieldFilters.length > 1) {
    structuredQuery.where = {
      compositeFilter: {
        op: 'AND',
        filters: fieldFilters,
      },
    };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(idToken),
    body: JSON.stringify({ structuredQuery }),
  });

  const rows = await handleResponse<Array<{ document?: FirestoreDocument }>>(res);
  return rows
    .filter((row): row is { document: FirestoreDocument } => Boolean(row.document))
    .map((row) => parseDocument<T>(row.document));
}

export async function fsCreateDoc<T extends object>(
  collectionName: string,
  docId: string,
  data: T,
  idToken?: string
): Promise<FirestoreDocResult<T>> {
  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}?documentId=${encodeURIComponent(
    docId
  )}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(idToken),
    body: JSON.stringify({
      fields: toFirestoreFields(data as unknown as Record<string, unknown>),
    }),
  });
  const doc = await handleResponse<FirestoreDocument>(res);
  return parseDocument<T>(doc);
}

export async function fsPatchDoc<T extends object>(
  collectionName: string,
  docId: string,
  data: Partial<T>,
  idToken: string,
  options?: { expectedUpdateTime?: string; exists?: boolean }
): Promise<FirestoreDocResult<T>> {
  const params = new URLSearchParams();
  for (const key of Object.keys(data)) {
    if (data[key as keyof T] !== undefined) {
      params.append('updateMask.fieldPaths', key);
    }
  }
  if (options?.expectedUpdateTime) {
    params.set('currentDocument.updateTime', options.expectedUpdateTime);
  } else if (options?.exists !== undefined) {
    params.set('currentDocument.exists', String(options.exists));
  }

  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(
    docId
  )}?${params.toString()}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: buildHeaders(idToken),
    body: JSON.stringify({
      fields: toFirestoreFields(data as unknown as Record<string, unknown>),
    }),
  });
  const doc = await handleResponse<FirestoreDocument>(res);
  return parseDocument<T>(doc);
}

export async function fsDeleteDoc(
  collectionName: string,
  docId: string,
  idToken: string
): Promise<void> {
  const url = `${FIRESTORE_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: buildHeaders(idToken),
  });
  await handleResponse<unknown>(res);
}

export interface AtomicWriteOperation {
  type: 'create' | 'patch';
  collection: string;
  docId: string;
  data: Record<string, unknown>;
  expectedUpdateTime?: string;
}

export async function fsCommitAtomic(
  operations: AtomicWriteOperation[],
  idToken: string
): Promise<void> {
  const url = `${FIRESTORE_BASE}:commit`;

  const writes = operations.map((op) => {
    const name = `${DOC_NAME_PREFIX}/${op.collection}/${op.docId}`;
    if (op.type === 'create') {
      return {
        update: {
          name,
          fields: toFirestoreFields(op.data),
        },
        currentDocument: {
          exists: false,
        },
      };
    }

    const fieldPaths = Object.keys(op.data).filter((k) => op.data[k] !== undefined);
    return {
      update: {
        name,
        fields: toFirestoreFields(op.data),
      },
      updateMask: {
        fieldPaths,
      },
      currentDocument: op.expectedUpdateTime
        ? { updateTime: op.expectedUpdateTime }
        : { exists: true },
    };
  });

  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(idToken),
    body: JSON.stringify({ writes }),
  });

  await handleResponse<unknown>(res);
}
