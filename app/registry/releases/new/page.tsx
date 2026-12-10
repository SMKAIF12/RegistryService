"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MenuItem, Select, TextField } from "@mui/material";
import { Bot, Check, ClipboardCheck, Layers, Link2, Package, Plus, Trash2 } from "lucide-react";
import PortalLayout from "@/app/shared/layout/PortalLayout";
import WizardLayout, { ReviewCard, ReviewGrid, WizardSection, type WizardStep } from "@/app/shared/wizard/WizardLayout";
import FieldLabel from "@/app/shared/common/FieldLabel";
import { AppButton, IconAction } from "@/app/shared/common/ActionButton";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { useMockUser } from "@/context/MockUserContext";
import { ENVIRONMENTS, MANAGED_ALIASES, newIdempotencyKey, registry } from "@/lib/registry/api";
import { SHOW_POOL_POLICIES } from "@/lib/features";
import { useAction, useRegistryQuery } from "@/lib/registry/hooks";
import type { Environment, Kind, Ref, Version } from "@/lib/registry/types";
import { Digest, Endpoint, EnvBadge, JsonBlock, KindBadge, Notice, RegistryErrorPanel, StateBadge, shortId } from "@/components/registry/ui";
import { useCatalog, type Catalog } from "@/components/registry/useCatalog";
import { loadAliases } from "@/components/registry/data";
import { useBack } from "@/components/registry/backLink";

const ALL_KINDS: Kind[] = ["Agent", "PoolPolicy", "ModelProfile", "Tool", "Policy", "Connector"];
const RUNTIME_PROFILES = ["python-agent-runtime-v1"];
type StepId = "environment" | "items" | "bindings" | "review";

/** The dependency closure the server will add, computed in the browser for the preview. */
function previewClosure(catalog: Catalog | undefined, roots: Ref[]) {
  const all = ALL_KINDS.flatMap((kind) => (catalog?.[kind] ?? []).flatMap((item) => item.versions));
  const find = (ref: Ref) => all.find((item) => item.kind === ref.kind && item.name === ref.name && item.version === ref.version);
  const seen = new Map<string, { version: Version; root: boolean; requiredBy?: string }>();
  const missing: Ref[] = [];
  const walk = (ref: Ref, depth: number, parent?: string) => {
    const version = find(ref);
    if (!version) { missing.push(ref); return; }
    if (seen.has(version.versionId) || depth > 8) return;
    seen.set(version.versionId, { version, root: !parent, requiredBy: parent });
    version.dependencies.forEach((dep) => walk(dep, depth + 1, `${version.name}@${version.version}`));
  };
  roots.forEach((root) => walk(root, 0));
  return { items: [...seen.values()], missing };
}

function NewRelease() {
  const router = useRouter();
  const params = useSearchParams();
  const { allows } = useMockUser();
  const catalog = useCatalog(ALL_KINDS);
  // What is live in each environment now, so the environment cards say more than a name.
  const envQuery = useRegistryQuery(async () => {
    const [aliases, releases] = await Promise.all([loadAliases(), registry().listReleases({ limit: 100 })]);
    return { aliases, releases: releases.items };
  }, []);
  const [environment, setEnvironment] = useState<Environment>("dev");
  const [roots, setRoots] = useState<Ref[]>(() => {
    const agent = params.get("agent");
    const version = params.get("version");
    return agent && version ? [{ kind: "Agent", name: agent, version }] : [{ kind: "Agent", name: "", version: "" }];
  });
  const [runtimeProfile, setRuntimeProfile] = useState(RUNTIME_PROFILES[0]);
  const [bindings, setBindings] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [step, setStep] = useState<StepId>("environment");
  const [shown, setShown] = useState(new Set<StepId>());
  const [idempotencyKey] = useState(newIdempotencyKey);
  const back = useBack("/registry/releases", "Releases");
  const { busy, error, setError, run } = useAction();

  const chosenRoots = roots.filter((item) => item.name && item.version);
  const closure = useMemo(() => previewClosure(catalog.data, chosenRoots), [catalog.data, chosenRoots]);
  const connectors = closure.items.filter((item) => item.version.kind === "Connector").map((item) => item.version.name);
  const blocked = closure.items.filter((item) => item.version.state !== "PUBLISHED");

  const errors: Partial<Record<StepId, string[]>> = {};
  if (!chosenRoots.length) errors.items = ["Add at least one published agent."];
  if (roots.some((item) => !item.name || !item.version) && chosenRoots.length) errors.items = ["Choose an agent and version on every row, or remove the row."];
  if (blocked.length) (errors.items ??= []).push(`Only PUBLISHED versions can be released: ${blocked.map((item) => `${item.version.name}@${item.version.version} is ${item.version.state}`).join("; ")}.`);
  const names = chosenRoots.map((item) => `${item.kind}/${item.name}`);
  if (new Set(names).size !== names.length) (errors.items ??= []).push("A release holds one version of each entry.");

  const body = {
    environment, items: chosenRoots, runtimeProfile,
    bindings: Object.fromEntries(Object.entries(bindings).filter(([key, value]) => connectors.includes(key) && value).map(([key, value]) => [key, { connectionId: value }])),
    ...(notes ? { notes } : {}),
  };

  const stepDefs = [
    { id: "environment" as const, label: "Environment", description: "Where it will run", icon: <Layers size={15} /> },
    { id: "items" as const, label: "Agents", description: "Root items; dependencies are added", icon: <Bot size={15} /> },
    { id: "bindings" as const, label: "Runtime & bindings", description: "Runtime lane and connections", icon: <Link2 size={15} /> },
    { id: "review" as const, label: "Review", description: "Check the sealed list", icon: <ClipboardCheck size={15} /> },
  ];
  const steps: WizardStep[] = stepDefs.map((item) => ({ ...item, complete: item.id !== "review" && !errors[item.id], hasError: shown.has(item.id) && Boolean(errors[item.id]) }));
  const index = stepDefs.findIndex((item) => item.id === step);
  const goTo = (id: string) => { setShown((s) => new Set(s).add(step)); setStep(id as StepId); };

  async function submit() {
    if (Object.keys(errors).length) { setShown(new Set(stepDefs.map((s) => s.id))); return; }
    const result = await run("create", () => registry().createRelease(body, idempotencyKey), (value) => `Release sealed for ${value.environment} with ${value.items.length} items`);
    if (result) router.push(back.keep(`/registry/releases/${result.releaseId}?promote=1`));
  }

  const agents = catalog.data?.Agent ?? [];
  const envState = envQuery.data;
  const pools = catalog.data?.PoolPolicy ?? [];

  return (
    <WizardLayout mode="create" entityName="Release" title="Create Release" subtitle="Seal exact published versions for one environment. The server adds every dependency at its pinned version."
      icon={<Package size={20} />} steps={steps} activeStepId={step} onStepChange={goTo} onExit={() => router.push(back.href)} exitLabel={`Back to ${back.label}`}
      onNext={() => (errors[step] ? setShown((s) => new Set(s).add(step)) : goTo(stepDefs[index + 1].id))} onSubmit={submit} submitting={busy === "create"} submitLabel="Seal Release"
      submitDisabled={!allows("publish")} submitDisabledReason="Needs Registry.Publish. Switch to Arjun or Kavya."
      errors={shown.has(step) ? errors[step] ?? [] : []} headerAside={<EnvBadge env={environment} />}
      notice={error ? <RegistryErrorPanel error={error} onClose={() => setError(null)} /> : undefined}>
      {step === "environment" && (
        <WizardSection title="Environment" description="A release is built for one environment and can only go live there." id="env">
          <div role="radiogroup" aria-label="Environment" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {ENVIRONMENTS.map((env) => {
              const active = environment === env;
              const live = envState?.aliases.find((item) => item.alias.environment === env && item.alias.alias === MANAGED_ALIASES[0]);
              const liveAgents = live?.release?.items.filter((item) => item.kind === "Agent").map((item) => `${item.name} ${item.version}`) ?? [];
              const releaseCount = envState?.releases.filter((item) => item.environment === env).length;
              return (
                <button key={env} type="button" role="radio" aria-checked={active} onClick={() => setEnvironment(env)}
                  className={`flex min-h-[150px] cursor-pointer flex-col rounded-2xl border p-4 text-left transition ${active
                    ? "border-[#f4513b] bg-[#fff8f6] shadow-[0_0_0_3px_rgba(244,81,59,0.12)] dark:bg-[#2e1a16]"
                    : "border-[#e2e8f0] bg-white hover:border-[#f4b4aa] dark:border-[#303b4c] dark:bg-[#121517]"}`}>
                  <span className="flex w-full items-center justify-between">
                    <EnvBadge env={env} />
                    <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full border-2 ${active ? "border-[#f4513b] bg-[#f4513b] text-white" : "border-[#cbd5e1] dark:border-[#475569]"}`}>{active && <Check size={12} strokeWidth={3} />}</span>
                  </span>
                  <span className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8]">Live now</span>
                  {!envState ? <span className="mt-1 text-[12.5px] text-[#64748b]">Loading…</span>
                    : live ? (
                      <>
                        <span className="mt-1 font-mono text-[13px] font-bold text-[#0f1e36] dark:text-[#e4eaf3]">{shortId(live.alias.releaseId)}</span>
                        <span className="mt-0.5 line-clamp-2 text-[12px] text-[#556274] dark:text-[#a3b1c7]">{liveAgents.join(" · ") || "No agents"}</span>
                      </>
                    ) : <span className="mt-1 text-[12.5px] text-[#64748b]">Nothing live yet</span>}
                  <span className="mt-auto pt-3 text-[11px] text-[#94a3b8]">{releaseCount === undefined ? "" : `${releaseCount} release${releaseCount === 1 ? "" : "s"} so far`}</span>
                </button>
              );
            })}
          </div>
          <p className="m-0 mt-4 text-[12.5px] text-[#556274] dark:text-[#a3b1c7]">After you seal it, you can make this release live in <strong>{environment.toUpperCase()}</strong>. It can never run in another environment.</p>
        </WizardSection>
      )}

      {step === "items" && (
        <WizardSection title={SHOW_POOL_POLICIES ? "Agents and pool policies" : "Agents"} description="Pick the root items. Only PUBLISHED versions are offered; the server adds model profiles, tools, policies and connectors." id="items"
          aside={<AppButton size="sm" icon={<Plus size={14} aria-hidden="true" />} onClick={() => setRoots([...roots, { kind: "Agent", name: "", version: "" }])}>Add item</AppButton>}>
          <div className="flex flex-col gap-3">
            {roots.map((root, i) => {
              const pool = root.kind === "PoolPolicy" ? pools : agents;
              const entry = pool.find((item) => item.entry.name === root.name);
              const update = (next: Ref) => setRoots(roots.map((item, j) => (j === i ? next : item)));
              return (
                <div key={i} className={`grid grid-cols-1 items-center gap-3 ${SHOW_POOL_POLICIES ? "md:grid-cols-[150px_minmax(0,1fr)_200px_auto]" : "md:grid-cols-[minmax(0,1fr)_200px_auto]"}`}>
                  {SHOW_POOL_POLICIES && <Select value={root.kind} onChange={(event) => update({ kind: event.target.value as Kind, name: "", version: "" })}>
                    <MenuItem value="Agent">Agent</MenuItem>
                    <MenuItem value="PoolPolicy">Pool policy</MenuItem>
                  </Select>}
                  <Select value={root.name} displayEmpty onChange={(event) => {
                    const item = pool.find((p) => p.entry.name === event.target.value);
                    update({ kind: root.kind, name: String(event.target.value), version: item?.versions.find((v) => v.state === "PUBLISHED")?.version ?? "" });
                  }} renderValue={(value) => value || <span className="text-[#94a3b8]">Choose…</span>}>
                    {pool.map((item) => <MenuItem key={item.entry.entryId} value={item.entry.name} disabled={!item.versions.some((v) => v.state === "PUBLISHED")}>{item.entry.name}{!item.versions.some((v) => v.state === "PUBLISHED") && " (nothing published)"}</MenuItem>)}
                  </Select>
                  <Select value={root.version} displayEmpty disabled={!entry} onChange={(event) => update({ ...root, version: String(event.target.value) })}
                    renderValue={(value) => value ? <span className="font-mono text-[12px]">{value}</span> : <span className="text-[#94a3b8]">Version</span>}>
                    {entry?.versions.map((item) => (
                      <MenuItem key={item.version} value={item.version} disabled={item.state !== "PUBLISHED"}>
                        <span className="flex w-full items-center justify-between gap-2"><span className="font-mono text-[12px]">{item.version}</span><StateBadge state={item.state} size="sm" /></span>
                      </MenuItem>
                    ))}
                  </Select>
                  <IconAction label="Remove" tone="danger" icon={<Trash2 aria-hidden="true" />} disabled={roots.length === 1} onClick={() => setRoots(roots.filter((_, j) => j !== i))} />
                </div>
              );
            })}
          </div>
          {chosenRoots.length > 0 && <ClosureTable closure={closure} />}
        </WizardSection>
      )}

      {step === "bindings" && (
        <>
          <WizardSection title="Runtime profile" description="The certified runtime lane that runs this release." id="runtime">
            <Select fullWidth value={runtimeProfile} onChange={(event) => setRuntimeProfile(String(event.target.value))}>
              {RUNTIME_PROFILES.map((item) => <MenuItem key={item} value={item}><span className="font-mono text-[12.5px]">{item}</span></MenuItem>)}
            </Select>
          </WizardSection>
          <WizardSection title="Connection bindings" description="Each connector in the release → the environment's connection. Credentials live in the Connector Service, never in the Registry." id="bindings">
            {connectors.length === 0 ? <p className="m-0 text-[12.5px] text-[#64748b]">No connectors in this release.</p> : (
              <div className="flex flex-col gap-3">
                {connectors.map((name) => (
                  <div key={name} className="grid grid-cols-1 items-center gap-3 md:grid-cols-[240px_minmax(0,1fr)]">
                    <span className="font-mono text-[12.5px]">{name}</span>
                    <TextField fullWidth placeholder={`conn-${name.split("-")[0]}-${environment}`} value={bindings[name] ?? ""} onChange={(event) => setBindings({ ...bindings, [name]: event.target.value })} />
                  </div>
                ))}
              </div>
            )}
          </WizardSection>
          <WizardSection title="Notes" id="notes">
            <FieldLabel htmlFor="notes">Notes</FieldLabel>
            <TextField id="notes" fullWidth multiline minRows={2} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What this release is for" />
          </WizardSection>
        </>
      )}

      {step === "review" && (
        <>
          <Notice tone="info">After sealing, make it live in {environment.toUpperCase()} to run it. The release itself can never be edited.</Notice>
          <ReviewGrid>
            <ReviewCard title="Release" onEdit={() => goTo("environment")} rows={[["Environment", <EnvBadge key="e" env={environment} />], ["Runtime profile", runtimeProfile], ["Notes", notes]]} />
            <ReviewCard title="Root items" onEdit={() => goTo("items")} hasError={Boolean(errors.items)} rows={chosenRoots.map((item) => [item.kind, `${item.name}@${item.version}`])} />
          </ReviewGrid>
          <ClosureTable closure={closure} />
          <div className="mt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><Endpoint method="POST" path="/releases" /><span className="font-mono text-[11px] text-[#64748b]">Idempotency-Key: {idempotencyKey}</span></div>
            <JsonBlock value={body} maxHeight={280} />
          </div>
        </>
      )}
    </WizardLayout>
  );
}

function ClosureTable({ closure }: { closure: ReturnType<typeof previewClosure> }) {
  return (
    <div className="mt-5 overflow-hidden rounded-xl border border-[#e8edf3] dark:border-[#303b4c]">
      <div className="flex items-center justify-between bg-[#f8fafc] px-4 py-2.5 text-[12px] font-semibold dark:bg-white/5">
        <span>What will be sealed ({closure.items.length} items)</span>
        <span className="font-normal text-[#64748b]">Limit 200 with dependencies</span>
      </div>
      <ul className="m-0 list-none divide-y divide-[#f1f5f9] p-0 dark:divide-[#263040]">
        {closure.items.map(({ version, root, requiredBy }) => (
          <li key={version.versionId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-[12.5px]">
            <span className="inline-flex items-center gap-2"><KindBadge kind={version.kind} /><span className="font-mono">{version.name}@{version.version}</span>
              {root ? <SharedBadge variant="default" size="sm">root</SharedBadge> : <span className="text-[11px] text-[#64748b]">added for {requiredBy}</span>}
            </span>
            <span className="inline-flex items-center gap-2"><Digest value={version.digest} /><StateBadge state={version.state} size="sm" /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function NewReleasePage() {
  return (
    <PortalLayout showBreadcrumbs={false}>
      <Suspense fallback={null}><NewRelease /></Suspense>
    </PortalLayout>
  );
}
