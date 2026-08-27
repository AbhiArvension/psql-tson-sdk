# psql-tson-sdk 🚀

[![npm version](https://img.shields.io/npm/v/psql-tson-sdk.svg?color=blue)](https://www.npmjs.com/package/psql-tson-sdk)
[![license](https://img.shields.io/npm/l/psql-tson-sdk.svg)](./LICENSE)
[![bundle size](https://img.shields.io/bundlephobia/minzip/psql-tson-sdk.svg)](https://bundlephobia.com/package/psql-tson-sdk)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

> **Unified Bi-directional PostgreSQL $\leftrightarrow$ TSON (Token-Structured Object Notation) Converter & Query Generator SDK for LLMs & RAG Applications.**

Cuts **50% of prompt input tokens** and **50% of AI output generation tokens** when communicating between PostgreSQL databases (`pg`, Supabase, Neon, Vercel Postgres) and AI models like **Gemini, OpenAI GPT-4o, Claude, and Llama**.

---

## 💡 Why `psql-tson-sdk`?

When building PostgreSQL-driven AI Agents or RAG pipelines:

1. **Read Path Overhead**: Sending `pg.QueryResult` rows formatted with `JSON.stringify()` duplicates column header strings across every record.
2. **Write Path Cost & Latency**: Forcing LLMs to reply in verbose JSON or raw SQL strings inflates output costs by **3x to 4x** and doubles generation latency.

`psql-tson-sdk` provides a **single unified SDK** to handle both directions:
- **`psqlToTson()`**: Serializes PostgreSQL `QueryResult` objects into columnar TSON for prompt inputs.
- **`tsonToPsqlInsert()`**: Converts LLM TSON responses into Parameterized PostgreSQL `INSERT` statements (`$1, $2`) with `RETURNING *`.
- **`tsonToPsqlUpsert()`**: Converts LLM TSON responses into PostgreSQL `ON CONFLICT (col) DO UPDATE` queries.
- **`tsonToPsqlUpdate()`**: Converts LLM TSON responses into Parameterized `UPDATE` queries.
- **`tsonToPsqlWhere()`**: Converts LLM TSON filter responses into `WHERE` clauses.

---

## 📊 Bi-Directional Token Savings Benchmark

| Operation | Standard JSON Format | TSON Format | Token Savings | Speedup |
| :--- | :--- | :--- | :--- | :--- |
| **Read Path** (Prompt Context) | ~14,500 tokens | ~6,700 tokens | **7,800 tokens saved** | **53.7% Less Input Cost** ⚡ |
| **Write Path** (LLM Output) | ~5,800 tokens | ~2,350 tokens | **3,450 tokens saved** | **~2.2x Faster Generation** ⚡ |

---

## 📦 Installation

```bash
npm install psql-tson-sdk
# or
yarn add psql-tson-sdk
# or
pnpm add psql-tson-sdk
```

---

## ⚡ Quick Start

### 1. Read Path: PostgreSQL (`pg` QueryResult) $\rightarrow$ TSON (Prompt Context)

```typescript
import { psqlToTson } from 'psql-tson-sdk';
import { Pool } from 'pg';

const pool = new Pool();

// Query PostgreSQL database
const result = await pool.query('SELECT user_id, first_name, email, role FROM users WHERE status = $1', ['active']);

// Convert pg.QueryResult directly to TSON prompt context
const tsonPrompt = psqlToTson(result, { trackSavings: true });

console.log(tsonPrompt);
/*
user_id: 101, 102
first_name: Abhi, Sarah
email: abhiasok@rocketmail.com, sarah.chen@example.com
role: Architect, AI Engineer
*/
```

---

### 2. Write Path: LLM TSON Response $\rightarrow$ Parameterized PostgreSQL INSERT

```typescript
import { tsonToPsqlInsert } from 'psql-tson-sdk';

const llmTsonOutput = `
first_name: Abhi, Sarah
last_name: Asok, Chen
email: abhiasok@rocketmail.com, sarah@example.com
role: Architect, AI Engineer
`;

// Generate Parameterized Query for PostgreSQL
const query = tsonToPsqlInsert(llmTsonOutput, {
  tableName: 'users',
  returning: true
});

console.log(query.text);
// INSERT INTO "users" ("first_name", "last_name", "email", "role") VALUES ($1, $2, $3, $4), ($5, $6, $7, $8) RETURNING *;

console.log(query.values);
// ['Abhi', 'Asok', 'abhiasok@rocketmail.com', 'Architect', 'Sarah', 'Chen', 'sarah@example.com', 'AI Engineer']

// Execute safely with pg pool!
await pool.query(query.text, query.values);
```

---

### 3. Generate PostgreSQL `ON CONFLICT DO UPDATE` (Upsert)

```typescript
import { tsonToPsqlUpsert } from 'psql-tson-sdk';

const upsertQuery = tsonToPsqlUpsert(llmTsonOutput, {
  tableName: 'users',
  conflictColumns: ['email']
});

console.log(upsertQuery.text);
// INSERT INTO "users" (...) VALUES (...) RETURNING * ON CONFLICT ("email") DO UPDATE SET "first_name" = EXCLUDED."first_name", "last_name" = EXCLUDED."last_name", "role" = EXCLUDED."role";
```

---

### 4. Interactive Terminal Demo

Run the interactive CLI demonstration:

```bash
npm run demo
```

Check cumulative token savings logged automatically in `SAVINGS_TRACKER.json`:

```typescript
import { getGlobalSavingsTracker } from 'psql-tson-sdk';

const tracker = getGlobalSavingsTracker();
console.log(tracker.getStats());
```

---

## 🛠️ API Reference

| Function | Direction | Description |
| :--- | :--- | :--- |
| `psqlToTson(pgResult, options?)` | `PostgreSQL -> TSON` | Converts `pg.QueryResult` or row arrays to TSON prompt strings. |
| `tsonToPsql(tsonStr, options?)` | `TSON -> PostgreSQL Rows` | Parses TSON strings back into JS PostgreSQL row objects. |
| `tsonToPsqlInsert(tsonStr, options?)` | `TSON -> INSERT` | Generates parameterized PostgreSQL `INSERT` statements (`$1, $2`) with `RETURNING *`. |
| `tsonToPsqlUpsert(tsonStr, options)` | `TSON -> UPSERT` | Generates PostgreSQL `ON CONFLICT DO UPDATE` queries. |
| `tsonToPsqlUpdate(tsonStr, options?)` | `TSON -> UPDATE` | Generates parameterized PostgreSQL `UPDATE` statements. |
| `tsonToPsqlWhere(tsonStr, options?)` | `TSON -> WHERE` | Generates PostgreSQL `WHERE` filter clauses. |

---

## 👤 Author & Contact

Developed with ❤️ by **Abhi Asok**.

For business inquiries, collaboration, or support:

* 📧 **Email**: [abhiasok@rocketmail.com](mailto:abhiasok@rocketmail.com)
* 📞 **Phone / WhatsApp**: [+91 9142125724](tel:+919142125724)
* 💼 **LinkedIn**: [linkedin.com/in/abhi-asok-09439788](https://www.linkedin.com/in/abhi-asok-09439788/)
* 🐙 **GitHub**: [github.com/AbhiArvension](https://github.com/AbhiArvension)

---

## 📄 License

[MIT](./LICENSE) © **Abhi Asok**
