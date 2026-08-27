import { PsqlTsonOptions } from './types.js';

export function sanitizePsqlValue(val: unknown, options: PsqlTsonOptions): unknown {
  if (val === null || val === undefined) {
    return val;
  }

  if (val instanceof Date) {
    if (options.formatDates === 'timestamp') {
      return val.getTime();
    }
    return val.toISOString();
  }

  if (typeof val === 'bigint') {
    const num = Number(val);
    return Number.isSafeInteger(num) ? num : val.toString();
  }

  if (Buffer.isBuffer(val)) {
    return val.toString('hex');
  }

  if (Array.isArray(val)) {
    return val.map((item) => sanitizePsqlValue(item, options));
  }

  if (typeof val === 'object' && val !== null) {
    const obj = val as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      result[k] = sanitizePsqlValue(v, options);
    }
    return result;
  }

  return val;
}
