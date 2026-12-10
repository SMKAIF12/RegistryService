# Agent Registry mock: notes for Claude

A standalone Next.js 16 app that mocks the **Agents module** of the inFlow Management Portal on top of the **Registry service**. Scope is agents only, and only what the two Registry documents describe. Components, Releases, Environments and Audit exist because the agent flow needs them. Do not add things the documents do not have (no overview dashboard, no runtime console, no extra aliases or runtime profiles, no environment long names).

## Registry service (source of truth)

- Architecture, endpoints, flows: https://claude.ai/artifact/TaupNVKCKL9eDHqxv9KtEM
- Frontend API guide (49 operations, kind specs, error codes, TypeScript types): https://claude.ai/artifact/VknBF8qJPY5eWonP7os9zD

Read them with the Artifact tool (`action: "read"`), not a web fetch.

Key facts:
- Base path `/v1/clients/{clientId}/products/{productLine}/namespaces/{namespace}`. Entra bearer token; every call needs `Registry.TenantContext` plus the route's role. The dev service has `ENFORCE_ROLES=false`.
- Kinds: Connector, ModelProfile, Policy, Tool, Agent, PoolPolicy. Tool → Connector; Agent → ModelProfile, Tools, Policies; PoolPolicy → Agent. References pin exact versions.
- Version states: DRAFT → VALIDATED → APPROVED → PUBLISHED → DEPRECATED → RETIRED, with REVOKED from PUBLISHED or DEPRECATED. Editing (PATCH) sends a version back to DRAFT. The approver must not be the author or last editor. Publishing freezes the body and seals the digest.
- Flow: create (`POST /agents`) → `/validations` → `/approvals` → `/publications` → `POST /releases` (the server adds every dependency) → `PUT /environments/{env}/aliases/{alias}` with `expectedRevision` → runtime `POST /resolutions` → `POST /admissions` before each run and tool call.
- Admission order: UNKNOWN_DIGEST → REVOKED → DEPENDENCY_REVOKED → RETIRED → ADMITTED. Revocation moves the security epoch. Resolve and admission fail closed with 503.
- Errors: `{ errorCode, message, details, correlationId }`, with 10-digit codes starting `10015`. Branch on `errorCode`. Validation is always 400.
- There is no "list aliases" route. The UI reads the managed alias (`live`, as in `prod/live`) with GET.
- Environments are only `dev`, `test`, `stg`, `prod`; the docs define no promotion order between them. The only runtime profile in the docs is `python-agent-runtime-v1`.
- Resolve and admission are called by runtimes, not the portal (architecture steps 4 and 5), so there is no UI for them.
- Open question for the backend team: does the browser call the Registry directly or through the portal backend, and who mints the token?

## How the app is built

- The portal look comes from copying the portal's `app/shared`, `app/theme.ts`, `app/ix-tokens.ts`, `app/globals.css` and `context/ThemeContext.tsx`. Reuse these components (PageHeader, TableToolbar, DynamicTable, DetailPageLayout, WizardLayout, AppButton, toast) rather than new styling. Changed from the portal: `Header.tsx` (an "Acting as" user switcher and a Mock settings menu instead of next-auth), `Sidebar.tsx` (the portal's nav with "AI Workspace" replaced by "Agent Registry", which holds every mock page; other entries open the placeholder `app/[...slug]/page.tsx`; no permission filter), `ClientProviders.tsx`.
- `lib/registry/api.ts`: the `RegistryApi` interface, one function per endpoint. `registry()` picks the mock (`lib/registry/mock/server.ts`, in the browser, data in localStorage) or the live client (`lib/registry/live.ts`) from `NEXT_PUBLIC_REGISTRY_MODE`.
- The mock follows the documented rules: roles, separate approver, state transitions, `expectedRevision`, Idempotency-Key, release closure, alias revisions, resolve/admit order, audit and the changes feed. Seed data is in `lib/registry/mock/seed.ts`. Mock users and roles are in `lib/mockUsers.ts`.
- Pages are under `app/registry/*`; the README lists them with the endpoints each one calls. Shared Registry UI is under `components/registry/`.
- Run: `npm run dev` (port 3100). Check: `npm run typecheck` and `npx next build`.
