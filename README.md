# Agent Registry: mock UI

A standalone Next.js app that mocks the **Agents module** of the inFlow Management Portal on top of the **Registry service**. It reuses the portal's theme, layout, tables, detail pages and wizard (copied from `app/shared`, `app/theme.ts`, `app/ix-tokens.ts`, `app/globals.css`), so the screens look and behave like the portal.

## Run

```bash
npm install
npm run dev        # http://localhost:3100
```

All data lives in the browser (localStorage). Use **Mock settings** (flask icon in the header) to reset it.

## Pages

The sidebar is the portal's own (Dashboard, Platform, Engage AI, Docs AI, Insights AI, Activity Logs). Under **Platform ▸ Agent Registry** (in place of the portal's AI Workspace) are all the pages below. Every other entry opens a "not built in this mock" placeholder.

| Route | What it does | Registry calls |
|---|---|---|
| `/registry/agents` | Agent list (the guide's catalogue screen; `/registry` opens it): search, filters, state of latest version, where it is live | `GET /entries?kind=Agent`, `GET …/versions` |
| `/registry/agents/new` | Wizard: identity → model profile → tools → policies → instructions → review | `POST /agents` (Idempotency-Key) |
| `/registry/agents/[entryId]` | Agent detail: overview, versions, releases, activity, settings (edit details, delete) | `GET /entries/{id}`, `PATCH /entries/{id}`, `DELETE /entries/{id}`, `GET /audit-events` |
| `/registry/agents/[entryId]/versions/new` | New version, starting from an existing one | `POST /entries/{id}/versions` |
| `/registry/agents/[entryId]/versions/[version]` | Version detail: lifecycle stepper and actions, definition, dependencies, dependents, raw JSON, history | `…/validations`, `/approvals`, `/publications`, `/deprecations`, `/retirements`, `/revocations`, `…/dependents` |
| `/registry/agents/[entryId]/versions/[version]/edit` | Edit an unpublished version (sends it back to DRAFT) | `PATCH …/versions/{version}` with `expectedRevision` |
| `/registry/components/{model-profiles, tools, policies, connectors, pool-policies}` | One table per component kind (sidebar: Platform ▸ Agent Registry ▸ Components ▸ Model profiles, Tools, Policies, Connectors; Pool policies is hidden by `SHOW_POOL_POLICIES` but its page still opens by URL), with two kind-specific columns from the newest version's spec. A row opens the component page `/registry/components/{kind}/{entryId}` (overview, versions, releases, activity, settings) and each version opens `…/versions/{version}` (lifecycle and actions, definition, dependencies, dependents, raw JSON, history), the same layout as agents. Create forms come later (the Create button is disabled). `/registry/components?entry=` forwards to the component page | `GET /entries?kind=…`, `GET …/versions`, `GET …/versions/{version}`, lifecycle routes |
| `/registry/releases` | "Live now" cards for dev / test / stg / prod (the release live in each, i.e. the `live` alias; Move, Roll back, History; click a card to filter), then the release list | `GET /releases`, `GET`/`PUT …/aliases/{alias}`, `GET /changes` |
| `/registry/releases/new` | Asks for the environment in a popup first (or `?env=`; "Change" in the header), then a wizard: root agents → runtime and bindings → review, with a preview of the dependencies the server adds | `POST /releases` |
| `/registry/releases/[releaseId]` | Release detail: sealed items, bindings, aliases; promote and revoke | `GET /releases/{id}`, `PUT …/aliases/{alias}`, `POST /releases/{id}/revocations` |
| `/registry/environments` | Hidden (`SHOW_ENVIRONMENTS_PAGE` in `lib/features.ts`); the same cards now sit on Releases. dev / test / stg / prod boards with the `live` alias (as in the guide's `prod/live`): move, roll back, history | `GET`/`PUT …/aliases/{alias}`, `GET /changes` |
| `/registry/emergency` | Revoke (emergency stop) in one place: pick an unsafe version (any kind) or release, see the live aliases, releases and dependents it stops, revoke it, then move each affected alias to a suggested good release. `?version=` / `?release=` open it preselected | `GET /entries`, `GET …/versions`, `GET /releases`, `GET …/aliases/{alias}`, `GET …/dependents`, `POST …/revocations`, `POST /releases/{id}/revocations`, `PUT …/aliases/{alias}` |
| `/registry/audit` | Audit trail (filters, cursor paging) and the change-events feed (polling with a stored cursor) | `GET /audit-events`, `GET /changes` |

## Try these flows

Mock users (switch in the header): *Priya*, Author; *Arjun*, Approve + Publish; *Kavya*, Admin + SecurityOfficer (Admin is allowed on every route, so she can do everything, including revoke and audit).


1. **Separation of duties.** Act as *Priya* (author) and open `hr-policy-helper@1.0.0`: Approve is disabled. Switch to *Arjun* (reviewer and release manager) and approve it, then publish it. Kavya can approve too, but not a version she wrote or last edited.
2. **Dependency not published.** `vendor-onboarding@2.0.0` pins `o3-reasoning@0.9.0`, which is only APPROVED. Validate fails with `DEPENDENCY_NOT_PUBLISHED`. Publish the profile in Agent Registry ▸ Components ▸ Model profiles, then validate again.
3. **Release and promote.** Publish `invoice-assistant@1.2.0`, create a release for `stg`, then promote `stg/live`. Roll back from the `stg/live` card at the top of Releases.
4. **Revoke.** (The Revoke page is hidden for now: set `SHOW_EMERGENCY_STOP = true` in `lib/features.ts`.) As *Kavya* (admin), open **Revoke** in the sidebar and pick the tool `send-email@1.0.0`: the impact shows `prod/live` and `stg/live` stopping and `email-triage@2.0.0` built on it. Revoke it. Step 3 suggests the older prod release (email triage 1.0, without send-email) for `prod/live`; `stg` has no good release, so it links to creating one. For a bad bundle, switch to **A release** instead.
5. **On hold.** Deprecate `invoice-assistant@1.0.0`, then try to retire it: `409 VERSION_ON_HOLD`, because `prod/live` still serves it.

## Kept to the documents

Only what the two Registry documents describe is in the UI: environments `dev`, `test`, `stg`, `prod`; the `live` alias; runtime profile `python-agent-runtime-v1`; the guide's screens (catalogue, create, review and publish, release and promote, emergency stop, audit and live refresh). Resolve and admission are runtime calls (steps 4 and 5 in the architecture), so the portal has no screen for them; they stay in `RegistryApi` only. Sample entries beyond the guide's examples exist only so every state can be seen.

## Mock vs. real service

- `lib/registry/api.ts` defines one `RegistryApi` interface. `lib/registry/mock/server.ts` implements it in the browser; `lib/registry/live.ts` implements it with `fetch`. Set `NEXT_PUBLIC_REGISTRY_MODE=live` (see `.env.example`) to point the same screens at a real Registry.
- The mock enforces roles by default (toggle in Mock settings). The dev service currently runs with `ENFORCE_ROLES=false`.
- Digests in the mock look like `sha256:` but use a fast non-cryptographic hash.
- The Registry has no "list aliases" route. The Environments page reads the managed alias (`live`) with GET, and builds alias history from `registry.alias.promoted.v1` events.
- Still open with the backend team: whether the browser calls the Registry directly or through the portal backend, and who mints the Entra token. `live.ts` reads a dev token until then.
