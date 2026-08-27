/**
 * Options for configuring PostgreSQL to TSON serialization (Read Path).
 */
export interface PsqlTsonOptions {
  /**
   * Output style for TSON.
   * - 'tabular': Human and LLM readable indented columnar format.
   * - 'compact': Pipe-delimited ultra-compact representation.
   * @default 'tabular'
   */
  style?: 'tabular' | 'compact';

  /**
   * Columns to omit from serialization (e.g. ['password_hash', 'internal_meta']).
   */
  omitColumns?: string[];

  /**
   * Columns to exclusively include. If specified, only these columns will be output.
   */
  includeColumns?: string[];

  /**
   * Format for TIMESTAMPTZ / TIMESTAMP columns.
   * - 'iso': ISO 8601 string (e.g. '2026-08-27T15:45:00.000Z')
   * - 'timestamp': Milliseconds since epoch
   * @default 'iso'
   */
  formatDates?: 'iso' | 'timestamp';

  /**
   * If true, omits columns with null values.
   * @default false
   */
  stripNulls?: boolean;

  /**
   * Indentation space count for tabular mode.
   * @default 2
   */
  indentSpaces?: number;

  /**
   * Table or dataset header.
   * @default 'rows'
   */
  tableName?: string;

  /**
   * If true, automatically updates SAVINGS_TRACKER.json with cumulative token savings.
   * @default false
   */
  trackSavings?: boolean;
}

/**
 * Options for parsing TSON strings back into PostgreSQL row objects (Write Path).
 */
export interface TsonToPsqlOptions {
  /**
   * If true, attempts to reconstruct Date objects from ISO 8601 strings.
   * @default true
   */
  restoreDates?: boolean;

  /**
   * If true, converts numeric strings back into numbers.
   * @default true
   */
  castNumbers?: boolean;

  /**
   * If true, converts 'true' and 'false' strings to boolean primitives.
   * @default true
   */
  castBooleans?: boolean;

  /**
   * If true, automatically updates SAVINGS_TRACKER.json with cumulative token savings.
   * @default false
   */
  trackSavings?: boolean;
}

/**
 * Options for generating parameterized PostgreSQL INSERT queries.
 */
export interface PsqlInsertOptions extends TsonToPsqlOptions {
  /**
   * Target PostgreSQL table name.
   * @default 'records'
   */
  tableName?: string;

  /**
   * Optional schema name.
   */
  schema?: string;

  /**
   * Columns for RETURNING clause. Defaults to '*' if true.
   * @default true
   */
  returning?: boolean | string[];
}

/**
 * Options for generating PostgreSQL ON CONFLICT DO UPDATE (Upsert) queries.
 */
export interface PsqlUpsertOptions extends PsqlInsertOptions {
  /**
   * Primary key or unique constraint target columns (e.g. ['email'] or ['id']).
   * Required for ON CONFLICT clause.
   */
  conflictColumns: string[];

  /**
   * Columns to update on conflict. If omitted, all non-conflict columns will be updated.
   */
  updateColumns?: string[];
}

/**
 * Options for generating PostgreSQL UPDATE queries.
 */
export interface PsqlUpdateOptions extends TsonToPsqlOptions {
  /**
   * Target PostgreSQL table name.
   * @default 'records'
   */
  tableName?: string;

  /**
   * Schema name.
   */
  schema?: string;

  /**
   * Column name(s) to use in WHERE clause.
   * @default ['id']
   */
  whereColumns?: string[];
}

/**
 * Options for generating PostgreSQL WHERE clauses.
 */
export interface PsqlWhereOptions extends TsonToPsqlOptions {}

/**
 * Result object for token savings analysis.
 */
export interface TokenSavingsAnalysis {
  jsonCharCount: number;
  tsonCharCount: number;
  jsonEstimatedTokens: number;
  tsonEstimatedTokens: number;
  savedTokens: number;
  savingsPercentage: number;
}
