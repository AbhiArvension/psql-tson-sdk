/**
 * psql-tson-sdk
 * Unified bi-directional PostgreSQL <-> TSON (Token-Structured Object Notation) converter & query generator SDK for LLMs.
 *
 * @author Abhi Asok <abhiasok@rocketmail.com>
 * @see https://www.linkedin.com/in/abhi-asok-09439788/
 * @contact +91 9142125724
 */

// Read Path: PostgreSQL -> TSON
export { psqlToTson } from './serializer.js';
export { sanitizePsqlValue } from './pg.js';

// Write Path: TSON -> PostgreSQL
export { tsonToPsql, tsonToPsqlInsert, tsonToPsqlUpsert, tsonToPsqlUpdate, tsonToPsqlWhere } from './parser.js';

// Token Analytics & Tracker
export { analyzeTokenSavings, estimateTokens } from './utils.js';
export { TokenTracker, getGlobalSavingsTracker } from './tracker.js';

// Type Exports
export type {
  PsqlTsonOptions,
  TsonToPsqlOptions,
  PsqlInsertOptions,
  PsqlUpsertOptions,
  PsqlUpdateOptions,
  PsqlWhereOptions,
  TokenSavingsAnalysis,
} from './types.js';
export type { TrackerData } from './tracker.js';
