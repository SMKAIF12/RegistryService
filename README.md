# Agent Registry: mock UI

A standalone Next.js app that mocks the **Agents module** of the inFlow Management Portal on top of the **Registry service**. It reuses the portal's theme, layout, tables, detail pages and wizard (copied from `app/shared`, `app/theme.ts`, `app/ix-tokens.ts`, `app/globals.css`), so the screens look and behave like the portal.

## Run

```bash
npm install
npm run dev        # http://localhost:3100
```

All data lives in the browser (localStorage). Use **Mock settings** (flask icon in the header) to reset it.

## Pages

| Route | What it does | Registry calls |
|---|---|---|
| `/registry/agents` | Agent list (the guide's catalogue screen; `/registry` opens it): search, filters, state of latest version, where it is live | `GET /entries?kind=Agent`, `GET …/versions` |
| `/registry/agents/new` | Wizard: identity → model profile → tools → policies → instructions → review | `POST /agents` (Idempotency-Key) |
| `/registry/agents/[entryId]` | Agent detail: overview, versions, releases, activity, settings (edit details, delete) | `GET /entries/{id}`, `PATCH /entries/{id}`, `DELETE /entries/{id}`, `GET /audit-events` |
| `/registry/agents/[entryId]/versions/new` | New version, starting from an existing one | `POST /entries/{id}/versions` |
| `/registry/agents/[entryId]/versions/[version]` | Version detail: lifecycle stepper and actions, definition, dependencies, dependents, raw JSON, history | `…/validations`, `/approvals`, `/publications`, `/deprecations`, `/retirements`, `/revocations`, `…/dependents` |
| `/registry/agents/[entryId]/versions/[version]/edit` | Edit an unpublished version (sends it back to DRAFT) | `PATCH …/versions/{version}` with `expectedRevision` |
| `/registry/components` | Model profiles, tools, policies, connectors, pool policies, with lifecycle actions in a drawer | `GET /entries?kind=…`, lifecycle routes |
| `/registry/releases` | Release list | `GET /releases` |
| `/registry/releases/new` | Wizard: environment → root agents → runtime and bindings → review, with a preview of the dependencies the server adds | `POST /releases` |
| `/registry/releases/[releaseId]` | Release detail: sealed items, bindings, aliases; promote and revoke | `GET /releases/{id}`, `PUT …/aliases/{alias}`, `POST /releases/{id}/revocations` |
| `/registry/environments` | dev / test / stg / prod boards with the `live` alias (as in the guide's `prod/live`): move, roll back, history | `GET`/`PUT …/aliases/{alias}`, `GET /changes` |
| `/registry/audit` | Audit trail (filters, cursor paging) and the change-events feed (polling with a stored cursor) | `GET /audit-events`, `GET /changes` |

## Try these flows

1. **Separation of duties.** Act as *Priya* (author) and open `hr-policy-helper@1.0.0`: Approve is disabled. Switch to *Arjun* and approve it, then switch to *Karthik* and publish it.
2. **Dependency not published.** `vendor-onboarding@2.0.0` pins `o3-reasoning@0.9.0`, which is only APPROVED. Validate fails with `DEPENDENCY_NOT_PUBLISHED`. Publish the profile in Components, then validate again.
3. **Release and promote.** Publish `invoice-assistant@1.2.0`, create a release for `stg`, then promote `stg/live`. Roll back from Environments.
4. **Emergency stop.** As *Kavya* (admin), open a version's Dependents tab to see the impact, then revoke it. For a bad bundle, revoke the release and move the alias to a good one.
5. **On hold.** Deprecate `invoice-assistant@1.0.0`, then try to retire it: `409 VERSION_ON_HOLD`, because `prod/live` still serves it.

## Kept to the documents

Only what the two Registry documents describe is in the UI: environments `dev`, `test`, `stg`, `prod`; the `live` alias; runtime profile `python-agent-runtime-v1`; the guide's screens (catalogue, create, review and publish, release and promote, emergency stop, audit and live refresh). Resolve and admission are runtime calls (steps 4 and 5 in the architecture), so the portal has no screen for them; they stay in `RegistryApi` only. Sample entries beyond the guide's examples exist only so every state can be seen.

## Mock vs. real service

- `lib/registry/api.ts` defines one `RegistryApi` interface. `lib/registry/mock/server.ts` implements it in the browser; `lib/registry/live.ts` implements it with `fetch`. Set `NEXT_PUBLIC_REGISTRY_MODE=live` (see `.env.example`) to point the same screens at a real Registry.
- The mock enforces roles by default (toggle in Mock settings). The dev service currently runs with `ENFORCE_ROLES=false`.
- Digests in the mock look like `sha256:` but use a fast non-cryptographic hash.
- The Registry has no "list aliases" route. The Environments page reads the managed alias (`live`) with GET, and builds alias history from `registry.alias.promoted.v1` events.
- Still open with the backend team: whether the browser calls the Registry directly or through the portal backend, and who mints the Entra token. `live.ts` reads a dev token until then.
