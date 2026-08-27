import {
  psqlToTson,
  tsonToPsql,
  tsonToPsqlInsert,
  tsonToPsqlUpsert,
  tsonToPsqlUpdate,
  tsonToPsqlWhere,
  getGlobalSavingsTracker,
} from '../src/index.js';

console.log('===========================================================');
console.log('🚀 PSQL-TSON-SDK UNIFIED BI-DIRECTIONAL DEMO & TRACKER');
console.log('===========================================================\n');

// 1. READ PATH: PostgreSQL pg.QueryResult -> TSON (Cuts Input Tokens by 50%)
const pgQueryResult = {
  command: 'SELECT',
  rowCount: 2,
  rows: [
    {
      user_id: 101,
      first_name: 'Abhi',
      last_name: 'Asok',
      email: 'abhiasok@rocketmail.com',
      role: 'Lead Architect',
      meta: { level: 'Senior', verified: true },
      created_at: new Date('2026-08-27T15:45:00.000Z'),
    },
    {
      user_id: 102,
      first_name: 'Sarah',
      last_name: 'Chen',
      email: 'sarah.chen@example.com',
      role: 'Senior AI Engineer',
      meta: { level: 'Principal', verified: true },
      created_at: new Date('2026-08-27T15:46:12.000Z'),
    },
  ],
};

const tracker = getGlobalSavingsTracker();
const promptTson = psqlToTson(pgQueryResult, { trackSavings: true });

console.log('1️⃣ READ PATH (PostgreSQL pg.QueryResult -> TSON Prompt Payload):');
console.log(promptTson);
console.log('\n-----------------------------------------------------------');

// 2. WRITE PATH: LLM TSON Response -> Parsed PostgreSQL Row Objects
const llmTsonResponse = `
first_name: Elena, David
last_name: Rostova, Kim
email: elena@example.com, david@example.com
role: Security Engineer, DevOps Lead
`;

const parsedRows = tsonToPsql(llmTsonResponse, { trackSavings: true });
console.log('2️⃣ WRITE PATH (LLM TSON Response -> Parsed PostgreSQL Rows):');
console.log(parsedRows);
console.log('\n-----------------------------------------------------------');

// 3. PARAMETERIZED POSTGRESQL INSERT QUERY ($1, $2)
const insertQuery = tsonToPsqlInsert(llmTsonResponse, {
  tableName: 'users',
  returning: true,
});
console.log('3️⃣ PARAMETERIZED POSTGRESQL INSERT QUERY:');
console.log('SQL:', insertQuery.text);
console.log('VALUES:', insertQuery.values);
console.log('\n-----------------------------------------------------------');

// 4. PARAMETERIZED POSTGRESQL ON CONFLICT UPSERT QUERY
const upsertQuery = tsonToPsqlUpsert(llmTsonResponse, {
  tableName: 'users',
  conflictColumns: ['email'],
});
console.log('4️⃣ PARAMETERIZED POSTGRESQL ON CONFLICT UPSERT QUERY:');
console.log('SQL:', upsertQuery.text);
console.log('VALUES:', upsertQuery.values);
console.log('\n-----------------------------------------------------------');

// 5. PARAMETERIZED POSTGRESQL UPDATE QUERY
const updateTson = `
id: 101
status: completed
updated_at: 2026-08-27T17:05:00.000Z
`;
const updateQuery = tsonToPsqlUpdate(updateTson, {
  tableName: 'users',
  whereColumns: ['id'],
});
console.log('5️⃣ PARAMETERIZED POSTGRESQL UPDATE QUERY:');
console.log('SQL:', updateQuery.text);
console.log('VALUES:', updateQuery.values);
console.log('\n-----------------------------------------------------------');

// 6. GENERATED POSTGRESQL WHERE CLAUSE
const whereTson = `
status: active
role: Lead Architect
`;
const whereClause = tsonToPsqlWhere(whereTson);
console.log('6️⃣ GENERATED POSTGRESQL WHERE CLAUSE:');
console.log('SQL:', whereClause.text);
console.log('VALUES:', whereClause.values);
console.log('\n-----------------------------------------------------------');

// 7. Cumulative Tracker Stats
console.log('💾 CUMULATIVE TRACKER METRICS (SAVINGS_TRACKER.json):');
const stats = tracker.getStats();
console.table({
  'Total Conversions Executed': stats.totalConversions,
  'Equivalent JSON Tokens': stats.totalJsonTokens,
  'Actual TSON Tokens': stats.totalTsonTokens,
  'Total Tokens Saved Overall': stats.totalSavedTokens,
  'Overall Savings Percentage': `${stats.overallSavingsPercentage}%`,
  'Last Updated Timestamp': stats.lastUpdated,
});

console.log('\n✅ Verification Complete! Check SAVINGS_TRACKER.json in project root.');
