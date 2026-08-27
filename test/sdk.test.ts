import { describe, it, expect } from 'vitest';
import {
  psqlToTson,
  tsonToPsql,
  tsonToPsqlInsert,
  tsonToPsqlUpsert,
  tsonToPsqlUpdate,
  tsonToPsqlWhere,
  analyzeTokenSavings,
} from '../src/index.js';

describe('psql-tson-sdk Unified Bi-directional Pipeline', () => {
  it('should round-trip PostgreSQL rows: PostgreSQL -> TSON -> PostgreSQL', () => {
    const originalPgResult = {
      rows: [
        { id: 1, name: 'Abhi Asok', role: 'Architect' },
        { id: 2, name: 'Sarah Chen', role: 'AI Engineer' },
      ],
    };

    // 1. Serialize (PostgreSQL -> TSON Prompt Context)
    const tsonPrompt = psqlToTson(originalPgResult);
    expect(tsonPrompt).toContain('name: Abhi Asok, Sarah Chen');

    // 2. Deserialize (TSON -> PostgreSQL Rows)
    const restoredRows = tsonToPsql<Array<Record<string, unknown>>>(tsonPrompt);
    expect(restoredRows[0].name).toBe('Abhi Asok');
    expect(restoredRows[1].name).toBe('Sarah Chen');
  });

  it('should generate parameterized PostgreSQL INSERT query with RETURNING clause', () => {
    const tsonInput = `
name: Abhi Asok, Sarah Chen
email: abhi@example.com, sarah@example.com
`;

    const insert = tsonToPsqlInsert(tsonInput, {
      tableName: 'users',
      returning: true,
    });

    expect(insert.text).toBe('INSERT INTO "users" ("name", "email") VALUES ($1, $2), ($3, $4) RETURNING *;');
    expect(insert.values).toEqual(['Abhi Asok', 'abhi@example.com', 'Sarah Chen', 'sarah@example.com']);
  });

  it('should generate PostgreSQL ON CONFLICT DO UPDATE (Upsert) query', () => {
    const tsonInput = `
email: abhiasok@rocketmail.com
name: Abhi Asok
role: Lead Architect
`;

    const upsert = tsonToPsqlUpsert(tsonInput, {
      tableName: 'users',
      conflictColumns: ['email'],
    });

    expect(upsert.text).toContain('ON CONFLICT ("email") DO UPDATE SET "name" = EXCLUDED."name", "role" = EXCLUDED."role";');
    expect(upsert.values).toEqual(['abhiasok@rocketmail.com', 'Abhi Asok', 'Lead Architect']);
  });

  it('should generate parameterized PostgreSQL UPDATE query', () => {
    const tsonInput = `
id: 101
status: completed
updatedAt: 2026-08-27T17:05:00.000Z
`;

    const update = tsonToPsqlUpdate(tsonInput, {
      tableName: 'orders',
      whereColumns: ['id'],
    });

    expect(update.text).toContain('UPDATE "orders" SET "status" = $1, "updatedAt" = $2 WHERE "id" = $3;');
    expect(update.values).toEqual(['completed', expect.any(Date), 101]);
  });

  it('should generate PostgreSQL WHERE filter clause', () => {
    const tsonWhereInput = `
status: active
role: Architect
`;

    const where = tsonToPsqlWhere(tsonWhereInput);
    expect(where.text).toBe('WHERE "status" = $1 AND "role" = $2');
  });

  it('should calculate dual token savings for PostgreSQL payloads', () => {
    const jsonStr = JSON.stringify([
      { id: 1, name: 'Abhi', email: 'abhi@example.com' },
      { id: 2, name: 'Sarah', email: 'sarah@example.com' },
    ], null, 2);

    const tsonStr = `
id: 1, 2
name: Abhi, Sarah
email: abhi@example.com, sarah@example.com
`;

    const savings = analyzeTokenSavings(jsonStr, tsonStr);
    expect(savings.savingsPercentage).toBeGreaterThan(25);
  });
});
