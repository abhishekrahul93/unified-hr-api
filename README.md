# Unified HR API

A mini unified API that normalizes employee data from multiple HR providers (BambooHR, Personio, Workday) into a single, consistent schema.

**The problem:** Every HRIS has its own data format. BambooHR uses flat objects with `workEmail`. Personio wraps everything in `{ label, value }` attribute pairs. Workday nests data 5 levels deep in XML-style structures. If you're building HR software, integrating with each one individually is painful.

**This project's approach:** Integrate once with a unified API. Each provider has an adapter that transforms its proprietary format into a shared schema. The consumer sees the same `Employee` shape regardless of where the data comes from.

## Architecture

```
┌─────────────┐     ┌──────────────────────────┐     ┌──────────────┐
│  BambooHR   │────▸│                          │     │              │
│  (flat)     │     │   Provider Adapters       │     │   Unified    │
├─────────────┤     │                          │────▸│   REST API   │
│  Personio   │────▸│  transform + normalize   │     │              │
│  (nested)   │     │                          │     │  /employees  │
├─────────────┤     │  ┌────────────────────┐  │     │  /sync       │
│  Workday    │────▸│  │  Unified Schema    │  │     │  /connections│
│  (deep XML) │     │  │  (Zod-validated)   │  │     │              │
└─────────────┘     └──┴────────────────────┴──┘     └──────────────┘
```

Each provider adapter implements a simple interface:

```typescript
interface HRProvider {
  readonly name: string;
  fetchEmployees(connectionId: string): Promise<UnifiedEmployee[]>;
  fetchEmployee(connectionId: string, remoteId: string): Promise<UnifiedEmployee | null>;
}
```

Adding a new provider means writing one file — the adapter — and registering it.

## Tech Stack

- **TypeScript** + **Node.js** — strict types throughout
- **Express** — routing and middleware
- **Prisma** — type-safe ORM with SQLite (swappable to PostgreSQL)
- **Zod** — runtime schema validation for the unified model

## Quick Start

```bash
# Install dependencies
npm install

# Generate Prisma client, push schema, and seed demo data
npm run setup

# Start the dev server
npm run dev
```

The server starts on `http://localhost:3000`.

## API Endpoints

All endpoints (except `/health`) require an `Authorization: Bearer <api_key>` header.
Default key for development: `test_api_key_123`

### List employees (unified)

```bash
curl -H "Authorization: Bearer test_api_key_123" \
  http://localhost:3000/api/v1/employees
```

Filter by provider or status:

```bash
# Only Personio employees
curl -H "Authorization: Bearer test_api_key_123" \
  "http://localhost:3000/api/v1/employees?provider=personio"

# Only active employees
curl -H "Authorization: Bearer test_api_key_123" \
  "http://localhost:3000/api/v1/employees?status=ACTIVE"
```

### Get a single employee

```bash
curl -H "Authorization: Bearer test_api_key_123" \
  http://localhost:3000/api/v1/employees/<id>
```

### Trigger a sync

```bash
curl -X POST -H "Authorization: Bearer test_api_key_123" \
  http://localhost:3000/api/v1/connections/<connectionId>/sync
```

### List connections

```bash
curl -H "Authorization: Bearer test_api_key_123" \
  http://localhost:3000/api/v1/connections/list
```

### List available providers

```bash
curl -H "Authorization: Bearer test_api_key_123" \
  http://localhost:3000/api/v1/providers/list
```

## Example: Same query, different sources

After seeding, a `GET /api/v1/employees` returns employees from BambooHR, Personio, and Workday — all in the same shape:

```json
{
  "status": "success",
  "data": [
    {
      "id": "clx...",
      "remote_id": "bhr-101",
      "provider": "bamboohr",
      "first_name": "Anna",
      "last_name": "Schmidt",
      "email": "anna.schmidt@acme.de",
      "job_title": "Engineering Manager",
      "department": "Engineering",
      "employment_type": "FULL_TIME",
      "employment_status": "ACTIVE"
    },
    {
      "id": "clx...",
      "remote_id": "5001",
      "provider": "personio",
      "first_name": "Sophie",
      "last_name": "Müller",
      "email": "sophie.mueller@globex.de",
      "job_title": "Head of Product",
      "department": "Product",
      "employment_type": "FULL_TIME",
      "employment_status": "ACTIVE"
    }
  ]
}
```

Same schema. Different sources. One API.

## Adding a New Provider

1. Create `src/providers/newprovider.ts` implementing `HRProvider`
2. Add to registry in `src/providers/index.ts`
3. That's it — the unified schema handles the rest

## Project Structure

```
src/
├── index.ts              # Express server entry point
├── seed.ts               # Database seeder
├── middleware/
│   └── auth.ts           # API key authentication
├── providers/
│   ├── index.ts          # Provider registry
│   ├── bamboohr.ts       # BambooHR adapter
│   ├── personio.ts       # Personio adapter
│   └── workday.ts        # Workday adapter
├── routes/
│   └── employees.ts      # REST endpoints
└── unified/
    └── schema.ts         # Zod schemas + TypeScript types
```

## License

MIT
