import {
  TsonToPsqlOptions,
  PsqlInsertOptions,
  PsqlUpsertOptions,
  PsqlUpdateOptions,
  PsqlWhereOptions,
} from './types.js';
import { getGlobalSavingsTracker } from './tracker.js';

const DEFAULT_OPTIONS: Required<TsonToPsqlOptions> = {
  restoreDates: true,
  castNumbers: true,
  castBooleans: true,
  trackSavings: false,
};

/**
 * Converts a TSON string from an LLM response or file into standard JavaScript PostgreSQL row objects.
 *
 * @param tsonString Input TSON string.
 * @param options Parsing configuration options.
 * @returns Array of PostgreSQL row objects.
 */
export function tsonToPsql<T = Record<string, unknown>>(
  tsonString: string,
  options?: TsonToPsqlOptions
): T[] {
  const opts: Required<TsonToPsqlOptions> = { ...DEFAULT_OPTIONS, ...options };

  if (!tsonString || typeof tsonString !== 'string') {
    return [];
  }

  const trimmed = tsonString.trim();
  let result: Record<string, unknown>[] = [];

  if (trimmed.startsWith('{@') && trimmed.endsWith('}')) {
    result = parseCompactTson(trimmed, opts);
  } else {
    result = parseTabularTson(trimmed, opts);
  }

  const restored = restorePsqlTypes(result, opts);

  if (opts.trackSavings) {
    const jsonStr = JSON.stringify(restored, null, 2);
    getGlobalSavingsTracker().logConversion(jsonStr, trimmed, restored.length);
  }

  return restored as T[];
}

function parseCompactTson(input: string, options: Required<TsonToPsqlOptions>): Record<string, unknown>[] {
  const content = input.slice(2, -1);
  const hashIdx = content.indexOf('#');
  if (hashIdx === -1) return [];

  const keysStr = content.slice(0, hashIdx);
  const rest = content.slice(hashIdx + 1);

  const pipeIdx = rest.indexOf('|');
  if (pipeIdx === -1) return [];

  const keys = keysStr.split(',');
  const rowStrings = rest.slice(pipeIdx + 1).split('|');

  return rowStrings.map((row) => {
    const values = row.split(',');
    const obj: Record<string, unknown> = {};
    keys.forEach((key, idx) => {
      obj[key] = parsePrimitive(values[idx] || '', options);
    });
    return obj;
  });
}

function parseTabularTson(input: string, options: Required<TsonToPsqlOptions>): Record<string, unknown>[] {
  const lines = input.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const fieldMap: Record<string, unknown[]> = {};
  let maxRows = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;

    const key = trimmed.slice(0, colonIdx).trim();
    const rawVal = trimmed.slice(colonIdx + 1).trim();
    if (!key) continue;

    if (rawVal.includes(',')) {
      const values = rawVal.split(',').map((v) => parsePrimitive(v.trim(), options));
      fieldMap[key] = values;
      maxRows = Math.max(maxRows, values.length);
    } else {
      const val = parsePrimitive(rawVal, options);
      fieldMap[key] = [val];
      maxRows = Math.max(maxRows, 1);
    }
  }

  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < maxRows; i++) {
    const row: Record<string, unknown> = {};
    for (const [key, values] of Object.entries(fieldMap)) {
      row[key] = i < values.length ? values[i] : values[values.length - 1];
    }
    rows.push(row);
  }

  return rows;
}

function parsePrimitive(str: string, options: Required<TsonToPsqlOptions>): unknown {
  if (str === 'null') return null;

  if (options.castBooleans) {
    if (str === 'true') return true;
    if (str === 'false') return false;
  }

  if (str === '[]') return [];
  if (str === '{}') return {};

  if (options.castNumbers && !isNaN(Number(str)) && str !== '') {
    return Number(str);
  }

  if ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    return str.slice(1, -1);
  }

  return str;
}

function restorePsqlTypes(
  rows: Record<string, unknown>[],
  options: Required<TsonToPsqlOptions>
): Record<string, unknown>[] {
  return rows.map((row) => {
    const restored: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(row)) {
      if (typeof val === 'string' && options.restoreDates && isIsoDateString(val)) {
        restored[key] = new Date(val);
      } else {
        restored[key] = val;
      }
    }
    return restored;
  });
}

function isIsoDateString(str: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(str);
}

function quote(identifier: string): string {
  return `"${identifier}"`;
}

/**
 * Converts a TSON string into a Parameterized PostgreSQL INSERT statement.
 */
export function tsonToPsqlInsert(
  tsonString: string,
  options?: PsqlInsertOptions
): { text: string; values: unknown[]; columns: string[] } {
  const opts = { tableName: 'records', returning: true, ...options };
  const rows = tsonToPsql(tsonString, opts);

  if (rows.length === 0) {
    return { text: '', values: [], columns: [] };
  }

  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const tableRef = opts.schema ? `${quote(opts.schema)}.${quote(opts.tableName)}` : quote(opts.tableName);
  const quotedCols = keys.map(quote).join(', ');

  const values: unknown[] = [];
  const valueClauses: string[] = [];
  let paramIdx = 1;

  for (const row of rows) {
    const rowPlaceholders: string[] = [];
    for (const key of keys) {
      values.push(row[key] ?? null);
      rowPlaceholders.push(`$${paramIdx++}`);
    }
    valueClauses.push(`(${rowPlaceholders.join(', ')})`);
  }

  let sqlText = `INSERT INTO ${tableRef} (${quotedCols}) VALUES ${valueClauses.join(', ')}`;
  if (opts.returning) {
    if (Array.isArray(opts.returning)) {
      sqlText += ` RETURNING ${opts.returning.map(quote).join(', ')}`;
    } else {
      sqlText += ' RETURNING *';
    }
  }
  sqlText += ';';

  return { text: sqlText, values, columns: keys };
}

/**
 * Converts a TSON string into a Parameterized PostgreSQL ON CONFLICT DO UPDATE (Upsert) query.
 */
export function tsonToPsqlUpsert(
  tsonString: string,
  options: PsqlUpsertOptions
): { text: string; values: unknown[] } {
  const insert = tsonToPsqlInsert(tsonString, options);
  if (!insert.text) return { text: '', values: [] };

  const conflictTarget = options.conflictColumns.map(quote).join(', ');
  const conflictSet = new Set(options.conflictColumns);

  const updateCols = options.updateColumns
    ? options.updateColumns
    : insert.columns.filter((c) => !conflictSet.has(c));

  const setClauses = updateCols.map((col) => `${quote(col)} = EXCLUDED.${quote(col)}`);

  const baseSql = insert.text.replace(/;$/, '');
  let sqlText = `${baseSql} ON CONFLICT (${conflictTarget})`;
  if (setClauses.length > 0) {
    sqlText += ` DO UPDATE SET ${setClauses.join(', ')}`;
  } else {
    sqlText += ' DO NOTHING';
  }
  sqlText += ';';

  return { text: sqlText, values: insert.values };
}

/**
 * Converts a TSON string into a Parameterized PostgreSQL UPDATE query.
 */
export function tsonToPsqlUpdate(
  tsonString: string,
  options?: PsqlUpdateOptions
): { text: string; values: unknown[] } {
  const opts = { tableName: 'records', whereColumns: ['id'], ...options };
  const rows = tsonToPsql(tsonString, opts);

  if (rows.length === 0) {
    return { text: '', values: [] };
  }

  const doc = rows[0];
  const whereSet = new Set(opts.whereColumns);
  const setKeys = Object.keys(doc).filter((k) => !whereSet.has(k));
  const whereKeys = Object.keys(doc).filter((k) => whereSet.has(k));

  if (setKeys.length === 0) {
    return { text: '', values: [] };
  }

  const values: unknown[] = [];
  let paramIdx = 1;

  const setClauses = setKeys.map((k) => {
    values.push(doc[k]);
    return `${quote(k)} = $${paramIdx++}`;
  });

  const whereClauses = whereKeys.map((k) => {
    values.push(doc[k]);
    return `${quote(k)} = $${paramIdx++}`;
  });

  const tableRef = opts.schema ? `${quote(opts.schema)}.${quote(opts.tableName)}` : quote(opts.tableName);
  let sqlText = `UPDATE ${tableRef} SET ${setClauses.join(', ')}`;
  if (whereClauses.length > 0) {
    sqlText += ` WHERE ${whereClauses.join(' AND ')}`;
  }
  sqlText += ';';

  return { text: sqlText, values };
}

/**
 * Converts a TSON string into a Parameterized PostgreSQL WHERE clause.
 */
export function tsonToPsqlWhere(
  tsonString: string,
  options?: PsqlWhereOptions
): { text: string; values: unknown[] } {
  const rows = tsonToPsql(tsonString, options);
  if (rows.length === 0) return { text: '', values: [] };

  const values: unknown[] = [];
  const clauses: string[] = [];
  let paramIdx = 1;

  const keys = Array.from(new Set(rows.flatMap(Object.keys)));
  for (const key of keys) {
    const colValues = Array.from(new Set(rows.map((r) => r[key]).filter((v) => v !== undefined)));
    const quotedCol = quote(key);

    if (colValues.length === 1) {
      values.push(colValues[0]);
      clauses.push(`${quotedCol} = $${paramIdx++}`);
    } else if (colValues.length > 1) {
      const placeholders = colValues.map(() => {
        values.push(colValues.shift());
        return `$${paramIdx++}`;
      });
      clauses.push(`${quotedCol} IN (${placeholders.join(', ')})`);
    }
  }

  const sqlText = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  return { text: sqlText, values };
}
