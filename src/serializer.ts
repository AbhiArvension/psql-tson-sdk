import { PsqlTsonOptions } from './types.js';
import { sanitizePsqlValue } from './pg.js';
import { formatPrimitive } from './utils.js';
import { getGlobalSavingsTracker } from './tracker.js';

const DEFAULT_OPTIONS: PsqlTsonOptions = {
  style: 'tabular',
  omitColumns: [],
  includeColumns: [],
  formatDates: 'iso',
  stripNulls: false,
  indentSpaces: 2,
  tableName: 'rows',
  trackSavings: false,
};

/**
 * Converts PostgreSQL query results (pg.QueryResult, rows array, or Supabase select) into TSON format.
 *
 * @param queryResult PostgreSQL query result object ({ rows: [...] }) or row array.
 * @param options Custom serialization options.
 * @returns Serialized TSON string optimized for LLM token efficiency.
 */
export function psqlToTson(queryResult: unknown, options?: PsqlTsonOptions): string {
  const opts: PsqlTsonOptions = { ...DEFAULT_OPTIONS, ...options };

  if (!queryResult) return '';

  let rows: unknown[] = [];
  if (typeof queryResult === 'object' && queryResult !== null && 'rows' in queryResult && Array.isArray((queryResult as { rows: unknown[] }).rows)) {
    rows = (queryResult as { rows: unknown[] }).rows;
  } else if (Array.isArray(queryResult)) {
    rows = queryResult;
  } else {
    rows = [queryResult];
  }

  const sanitizedRows = rows.map((r) => sanitizeRow(r, opts));

  let resultStr = '';
  if (opts.style === 'compact') {
    resultStr = serializeCompact(sanitizedRows);
  } else {
    resultStr = serializeTabular(sanitizedRows, opts);
  }

  if (opts.trackSavings) {
    const jsonStr = JSON.stringify(queryResult);
    getGlobalSavingsTracker().logConversion(jsonStr, resultStr, rows.length);
  }

  return resultStr;
}

function sanitizeRow(row: unknown, opts: PsqlTsonOptions): Record<string, unknown> {
  if (!row || typeof row !== 'object') return {};

  const omitSet = new Set(opts.omitColumns || []);
  const includeSet = opts.includeColumns && opts.includeColumns.length > 0 ? new Set(opts.includeColumns) : null;
  const result: Record<string, unknown> = {};

  for (const [col, rawVal] of Object.entries(row as Record<string, unknown>)) {
    if (omitSet.has(col)) continue;
    if (includeSet && !includeSet.has(col)) continue;

    const val = sanitizePsqlValue(rawVal, opts);
    if (val === null && opts.stripNulls) continue;

    result[col] = val;
  }

  return result;
}

function serializeTabular(docs: Record<string, unknown>[], opts: PsqlTsonOptions): string {
  if (docs.length === 0) return '[]';

  const keySet = new Set<string>();
  for (const doc of docs) {
    for (const key of Object.keys(doc)) {
      keySet.add(key);
    }
  }
  const keys = Array.from(keySet);

  if (keys.length === 0) return '[]';

  const indentSpaces = opts.indentSpaces ?? 2;
  const indent = ' '.repeat(indentSpaces);
  const lines: string[] = [];

  for (const key of keys) {
    const values: string[] = [];
    let isAllPrimitives = true;

    for (const doc of docs) {
      const val = doc[key];
      if (val !== null && typeof val === 'object') {
        isAllPrimitives = false;
        break;
      }
      values.push(formatPrimitive(val));
    }

    if (isAllPrimitives) {
      lines.push(`${key}: ${values.join(', ')}`);
    } else {
      lines.push(`${key}:`);
      for (let i = 0; i < docs.length; i++) {
        const val = docs[i][key];
        lines.push(`${indent}#${i + 1}: ${formatPrimitive(val)}`);
      }
    }
  }

  return lines.join('\n');
}

function serializeCompact(data: Record<string, unknown>[]): string {
  if (data.length === 0) return '[]';
  const keys = Array.from(new Set(data.flatMap(Object.keys)));
  const rows = data.map((doc) =>
    keys.map((k) => (doc[k] === undefined ? '' : String(doc[k]))).join(',')
  );
  return `{@${keys.join(',')}#${data.length}|${rows.join('|')}}`;
}
