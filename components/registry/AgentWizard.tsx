"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Autocomplete, MenuItem, Select, TextField } from "@mui/material";
import { Bot, ClipboardCheck, Cpu, FileText, IdCard, Plus, ShieldCheck, Trash2, TriangleAlert, Wrench } from "lucide-react";
import WizardLayout, { ReviewCard, ReviewGrid, WizardSection, type WizardStep } from "@/app/shared/wizard/WizardLayout";
import FieldLabel from "@/app/shared/common/FieldLabel";
import { AppButton, IconAction } from "@/app/shared/common/ActionButton";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import { newIdempotencyKey, registry } from "@/lib/registry/api";
import { useBack } from "./backLink";
import { useAction } from "@/lib/registry/hooks";
import type { AgentSpec, Entry, Kind, Version, VersionRef } from "@/lib/registry/types";
import { useMockUser } from "@/context/MockUserContext";
import { Endpoint, JsonBlock, KIND_LABEL, Labels, Notice, RegistryErrorPanel, StateBadge } from "./ui";
import { findIn, useCatalog, type Catalog } from "./useCatalog";

const NAME = /^[a-z][a-z0-9._-]{0,127}$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const LABEL = /^[a-z0-9][a-z0-9._-]{0,62}(=[a-z0-9._-]{1,62})?$/;
const KINDS: Kind[] = ["ModelProfile", "Tool", "Policy"];

export type AgentWizardMode =
  | { kind: "create" }
  | { kind: "newVersion"; entry: Entry; base?: Version; suggestedVersion: string }
  | { kind: "edit"; entry: Entry; version: Version };

interface FormState {
  name: string; displayName: string; description: string; owner: string; labels: string[];
  version: string; changeNote: string;
  modelProfile: VersionRef | null; tools: VersionRef[]; policies: VersionRef[];
  instructions: string; specDescription: string; maxTurns: string;
}

function initialState(mode: AgentWizardMode): FormState {
  const spec = (mode.kind === "edit" ? mode.version.spec : mode.kind === "newVersion" ? mode.base?.spec : undefined) as AgentSpec | undefined;
  const entry = mode.kind === "create" ? undefined : mode.entry;
  return {
    name: entry?.name ?? "", displayName: entry?.displayName ?? "", description: entry?.description ?? "", owner: entry?.owner ?? "", labels: entry?.labels ?? [],
    version: mode.kind === "edit" ? mode.version.version : mode.kind === "newVersion" ? mode.suggestedVersion : "1.0.0",
    changeNote: mode.kind === "edit" ? mode.version.changeNote ?? "" : mode.kind === "create" ? "First version." : "",
    modelProfile: spec?.modelProfile ?? null, tools: spec?.tools ?? [], policies: spec?.policies ?? [],
    instructions: spec?.instructions ?? "", specDescription: spec?.description ?? "", maxTurns: String(spec?.maxTurns ?? 10),
  };
}

function specOf(form: FormState): AgentSpec {
  return {
    ...(form.specDescription.trim() ? { description: form.specDescription.trim() } : {}),
    instructions: form.instructions,
    modelProfile: form.modelProfile ?? { name: "", version: "" },
    tools: form.tools,
    policies: form.policies,
    maxTurns: Number(form.maxTurns),
  };
}

type StepId = "identity" | "version" | "model" | "tools" | "policies" | "instructions" | "review";

/** Create an agent, add a version, or edit an unpublished version. The same steps as the portal's agent wizard. */
export default function AgentWizard({ mode }: { mode: AgentWizardMode }) {
  const router = useRouter();
  const { allows } = useMockUser();
  const catalog = useCatalog(KINDS);
  const [form, setForm] = useState<FormState>(() => initialState(mode));
  const [step, setStep] = useState<StepId>(mode.kind === "create" ? "identity" : "version");
  const [shown, setShown] = useState<Set<StepId>>(new Set());
  const [labelDraft, setLabelDraft] = useState("");
  const [idempotencyKey] = useState(newIdempotencyKey);
  // Keeps ?back=… (e.g. from My tasks) on the version page this wizard returns to.
  const back = useBack("", "");
  const { busy, error, setError, run } = useAction();
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const errors = useMemo(() => {
    const out: Partial<Record<StepId, string[]>> = {};
    const push = (id: StepId, message: string) => { (out[id] ??= []).push(message); };
    if (mode.kind === "create") {
      if (!NAME.test(form.name)) push("identity", "Name: lowercase, starts with a letter, letters, digits, . _ - (up to 128).");
      if (form.displayName.length > 200) push("identity", "Display name: up to 200 characters.");
      if (form.description.length > 2000) push("identity", "Description: up to 2,000 characters.");
      if (!SEMVER.test(form.version)) push("identity", "Version: an exact version such as 1.0.0.");
    } else if (mode.kind === "newVersion" && !SEMVER.test(form.version)) push("version", "Version: an exact version such as 1.1.0.");
    if (!form.modelProfile?.name || !form.modelProfile.version) push("model", "Choose a model profile and its exact version.");
    const dup = (list: VersionRef[]) => list.map((item) => item.name).filter((name, index, all) => all.indexOf(name) !== index);
    if (dup(form.tools).length) push("tools", `Each tool once: ${[...new Set(dup(form.tools))].join(", ")}.`);
    if (form.tools.some((item) => !item.name || !item.version)) push("tools", "Choose a tool and version on every row, or remove the row.");
    if (form.tools.length > 64) push("tools", "Up to 64 tools.");
    if (dup(form.policies).length) push("policies", `Each policy once: ${[...new Set(dup(form.policies))].join(", ")}.`);
    if (form.policies.some((item) => !item.name || !item.version)) push("policies", "Choose a policy and version on every row, or remove the row.");
    if (!form.instructions.trim()) push("instructions", "Instructions (the system prompt) are required.");
    if (form.instructions.length > 32000) push("instructions", "Instructions: up to 32,000 characters.");
    const turns = Number(form.maxTurns);
    if (!Number.isInteger(turns) || turns < 1 || turns > 100) push("instructions", "Max turns: a whole number from 1 to 100.");
    return out;
  }, [form, mode.kind]);

  const unpublished = useMemo(() => {
    const refs: { kind: Kind; ref: VersionRef }[] = [
      ...(form.modelProfile ? [{ kind: "ModelProfile" as Kind, ref: form.modelProfile }] : []),
      ...form.tools.map((ref) => ({ kind: "Tool" as Kind, ref })),
      ...form.policies.map((ref) => ({ kind: "Policy" as Kind, ref })),
    ];
    return refs.map(({ kind, ref }) => ({ kind, ref, version: findIn(catalog.data, kind, ref.name, ref.version).version }))
      .filter((item) => item.ref.name && item.ref.version && item.version?.state !== "PUBLISHED");
  }, [form, catalog.data]);

  const stepDefs: { id: StepId; label: string; description: string; icon: React.ReactNode }[] = [
    ...(mode.kind === "create" ? [{ id: "identity" as const, label: "Identity", description: "Name, owner and first version", icon: <IdCard size={15} /> }]
      : [{ id: "version" as const, label: mode.kind === "edit" ? "Version" : "New version", description: mode.kind === "edit" ? "Change note" : "Version number and note", icon: <IdCard size={15} /> }]),
    { id: "model", label: "Model profile", description: "The model the agent runs on", icon: <Cpu size={15} /> },
    { id: "tools", label: "Tools", description: "Actions it may call", icon: <Wrench size={15} /> },
    { id: "policies", label: "Policies", description: "Rules that apply", icon: <ShieldCheck size={15} /> },
    { id: "instructions", label: "Instructions", description: "System prompt and limits", icon: <FileText size={15} /> },
    { id: "review", label: "Review", description: "Check and save as DRAFT", icon: <ClipboardCheck size={15} /> },
  ];
  const steps: WizardStep[] = stepDefs.map((item) => ({ ...item, complete: item.id === "review" ? false : !errors[item.id], hasError: shown.has(item.id) && Boolean(errors[item.id]) }));
  const index = stepDefs.findIndex((item) => item.id === step);
  const allErrors = Object.values(errors).flat();

  const goTo = (id: string) => { setShown((current) => new Set(current).add(step)); setStep(id as StepId); };
  const next = () => {
    if (errors[step]) { setShown((current) => new Set(current).add(step)); return; }
    goTo(stepDefs[index + 1].id);
  };

  async function submit() {
    if (allErrors.length) { setShown(new Set(stepDefs.map((item) => item.id))); return; }
    const api = registry();
    const spec = specOf(form);
    if (mode.kind === "create") {
      const result = await run("submit", () => api.createAgent({
        name: form.name, displayName: form.displayName || undefined, description: form.description || undefined, owner: form.owner || undefined,
        labels: form.labels, version: form.version, changeNote: form.changeNote || undefined, agentSpec: spec,
      }, idempotencyKey), (value) => `Agent "${value.entry.name}" created as DRAFT ${value.version.version}`);
      if (result) router.push(`/registry/agents/${result.entry.entryId}/versions/${result.version.version}`);
    } else if (mode.kind === "newVersion") {
      const result = await run("submit", () => api.createVersion(mode.entry.entryId, { version: form.version, spec: spec as unknown as Record<string, unknown>, changeNote: form.changeNote || undefined }, idempotencyKey),
        (value) => `Version ${value.version} created as DRAFT`);
      if (result) router.push(back.keep(`/registry/agents/${mode.entry.entryId}/versions/${result.version}`));
    } else {
      const result = await run("submit", () => api.updateVersion(mode.entry.entryId, mode.version.version, { expectedRevision: mode.version.revision, spec: spec as unknown as Record<string, unknown>, changeNote: form.changeNote }),
        (value) => `Version ${value.version} saved. It is DRAFT again.`);
      if (result) router.push(back.keep(`/registry/agents/${mode.entry.entryId}/versions/${result.version}`));
    }
  }

  const exitHref = mode.kind === "create" ? "/registry/agents" : mode.kind === "edit" ? back.keep(`/registry/agents/${mode.entry.entryId}/versions/${mode.version.version}`) : `/registry/agents/${mode.entry.entryId}`;
  const requestPreview = mode.kind === "create"
    ? { endpoint: { method: "POST", path: "/agents" }, body: { name: form.name, displayName: form.displayName || undefined, description: form.description || undefined, owner: form.owner || undefined, labels: form.labels, version: form.version, changeNote: form.changeNote || undefined, agentSpec: specOf(form) } }
    : mode.kind === "newVersion"
      ? { endpoint: { method: "POST", path: `/entries/${mode.entry.entryId}/versions` }, body: { version: form.version, changeNote: form.changeNote || undefined, spec: specOf(form) } }
      : { endpoint: { method: "PATCH", path: `/entries/${mode.entry.entryId}/versions/${mode.version.version}` }, body: { expectedRevision: mode.version.revision, changeNote: form.changeNote, spec: specOf(form) } };

  return (
    <WizardLayout
      mode={mode.kind === "edit" ? "edit" : "create"} entityName="Agent"
      title={mode.kind === "create" ? "Add Agent" : mode.kind === "edit" ? `Edit ${mode.entry.name}@${mode.version.version}` : `New version of ${mode.entry.name}`}
      subtitle={mode.kind === "create" ? "Creates the entry and its first DRAFT version in one call." : mode.kind === "edit" ? "Saving sends the version back to DRAFT and clears validation and approval." : "Starts from the selected version. The new version is a DRAFT."}
      recordName={mode.kind === "create" ? form.displayName || form.name : undefined}
      icon={<Bot size={20} />} steps={steps} activeStepId={step} onStepChange={goTo}
      onExit={() => router.push(exitHref)} exitLabel={mode.kind === "create" ? "Back to Agents" : "Back"} confirmExit
      onNext={next} onSubmit={submit} submitting={busy === "submit"}
      submitLabel={mode.kind === "create" ? "Create Agent" : mode.kind === "edit" ? "Save as DRAFT" : "Create Version"}
      submitDisabled={!allows("author")} submitDisabledReason="Needs Registry.Author. Switch user in the header."
      errors={shown.has(step) ? errors[step] ?? [] : []}
      headerAside={<StateBadge state="DRAFT" />}
      notice={error ? <div className="px-0"><RegistryErrorPanel error={error} onClose={() => setError(null)} /></div> : undefined}
    >
      {step === "identity" && (
        <>
          <WizardSection title="Entry" description="The entry names the agent. Kind and name never change." id="entry">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <FieldLabel htmlFor="name" help="Unique per kind in this namespace. Lowercase, starts with a letter.">Name *</FieldLabel>
                <TextField id="name" fullWidth value={form.name} placeholder="invoice-assistant" onChange={(event) => set("name", event.target.value.toLowerCase())} error={shown.has("identity") && !NAME.test(form.name)} />
              </div>
              <div>
                <FieldLabel htmlFor="displayName">Display name</FieldLabel>
                <TextField id="displayName" fullWidth value={form.displayName} placeholder="Invoice assistant" onChange={(event) => set("displayName", event.target.value)} />
              </div>
              <div className="md:col-span-2">
                <FieldLabel htmlFor="description">Description</FieldLabel>
                <TextField id="description" fullWidth multiline minRows={2} value={form.description} placeholder="What the agent is for" onChange={(event) => set("description", event.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="owner" help="Team or person accountable. Descriptive only; not an access rule.">Owner</FieldLabel>
                <TextField id="owner" fullWidth value={form.owner} placeholder="finance-platform" onChange={(event) => set("owner", event.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="labels" help="key or key=value, lower case. Press Enter to add.">Labels</FieldLabel>
                <TextField id="labels" fullWidth value={labelDraft} placeholder="team=finance" onChange={(event) => setLabelDraft(event.target.value.toLowerCase())}
                  error={Boolean(labelDraft) && !LABEL.test(labelDraft)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && LABEL.test(labelDraft) && !form.labels.includes(labelDraft)) { event.preventDefault(); set("labels", [...form.labels, labelDraft]); setLabelDraft(""); }
                  }} />
                {form.labels.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {form.labels.map((label) => (
                      <button key={label} type="button" onClick={() => set("labels", form.labels.filter((item) => item !== label))} className="cursor-pointer" aria-label={`Remove ${label}`}>
                        <SharedBadge variant="outline" size="sm">{label} ×</SharedBadge>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </WizardSection>
          <VersionFields form={form} set={set} editable />
        </>
      )}

      {step === "version" && mode.kind !== "create" && (
        <>
          {mode.kind === "newVersion" && mode.base && <Notice tone="info">Starting from <strong>{mode.entry.name}@{mode.base.version}</strong> ({mode.base.state}). Change what you need; the new version gets its own digest when published.</Notice>}
          {mode.kind === "edit" && mode.version.state !== "DRAFT" && <Notice tone="warning" icon={<TriangleAlert />}>This version is <strong>{mode.version.state}</strong>. Saving sends it back to DRAFT and clears its validation{mode.version.state === "APPROVED" ? " and approval" : ""}.</Notice>}
          <VersionFields form={form} set={set} editable={mode.kind === "newVersion"} />
        </>
      )}

      {step === "model" && (
        <WizardSection title="Model profile" description="Pinned to one exact version. A newer profile reaches the agent only through a new agent version." id="model">
          <RefRow kind="ModelProfile" catalog={catalog.data} loading={catalog.loading} value={form.modelProfile} onChange={(value) => set("modelProfile", value)} />
          {form.modelProfile && <ModelSummary catalog={catalog.data} value={form.modelProfile} />}
        </WizardSection>
      )}

      {step === "tools" && (
        <RefListSection kind="Tool" title="Tools" description="Each tool once, pinned to an exact version. Up to 64." catalog={catalog.data} loading={catalog.loading} value={form.tools} onChange={(value) => set("tools", value)} />
      )}

      {step === "policies" && (
        <RefListSection kind="Policy" title="Policies" description="Rules the runtime enforces. Each policy once. Up to 32." catalog={catalog.data} loading={catalog.loading} value={form.policies} onChange={(value) => set("policies", value)} />
      )}

      {step === "instructions" && (
        <WizardSection title="Instructions" description="The system prompt. Changing it means a new version." id="instructions">
          <div className="grid grid-cols-1 gap-4">
            <div>
              <FieldLabel htmlFor="instructions">Instructions *</FieldLabel>
              <TextField id="instructions" fullWidth multiline minRows={8} value={form.instructions} onChange={(event) => set("instructions", event.target.value)}
                placeholder="You help finance staff check supplier invoices..." error={shown.has("instructions") && !form.instructions.trim()}
                helperText={`${form.instructions.length.toLocaleString()} / 32,000 characters`} />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_200px]">
              <div>
                <FieldLabel htmlFor="specDescription" help="What this version is for. Read by people; runtimes ignore it.">Version description</FieldLabel>
                <TextField id="specDescription" fullWidth value={form.specDescription} onChange={(event) => set("specDescription", event.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="maxTurns" help="The most turns one run may take. 1 to 100. Default 10.">Max turns</FieldLabel>
                <TextField id="maxTurns" fullWidth type="number" value={form.maxTurns} onChange={(event) => set("maxTurns", event.target.value)} slotProps={{ htmlInput: { min: 1, max: 100 } }} />
              </div>
            </div>
          </div>
        </WizardSection>
      )}

      {step === "review" && (
        <>
          {unpublished.length > 0 && (
            <Notice tone="warning" icon={<TriangleAlert />}>
              <strong>Validation will fail until these are PUBLISHED:</strong>
              <ul className="m-0 mt-1 list-disc pl-5">{unpublished.map((item) => <li key={`${item.kind}${item.ref.name}`}><span className="font-mono">{KIND_LABEL[item.kind]} {item.ref.name}@{item.ref.version}</span> is {item.version?.state ?? "missing"}</li>)}</ul>
              You can still save the DRAFT now.
            </Notice>
          )}
          <ReviewGrid>
            <ReviewCard title="Identity" onEdit={() => goTo(mode.kind === "create" ? "identity" : "version")} hasError={Boolean(errors.identity || errors.version)}
              rows={[["Name", form.name], ["Display name", form.displayName], ["Owner", form.owner], ["Labels", form.labels.length ? <Labels labels={form.labels} /> : ""], ["Version", form.version], ["Change note", form.changeNote]]} />
            <ReviewCard title="Model profile" onEdit={() => goTo("model")} hasError={Boolean(errors.model)}
              rows={[["Profile", form.modelProfile ? `${form.modelProfile.name}@${form.modelProfile.version}` : ""], ["Max turns", form.maxTurns]]} />
            <ReviewCard title="Tools" onEdit={() => goTo("tools")} hasError={Boolean(errors.tools)}
              rows={form.tools.length ? form.tools.map((tool) => [tool.name, tool.version]) : [["Tools", "None"]]} />
            <ReviewCard title="Policies" onEdit={() => goTo("policies")} hasError={Boolean(errors.policies)}
              rows={form.policies.length ? form.policies.map((policy) => [policy.name, policy.version]) : [["Policies", "None"]]} />
            <ReviewCard title="Instructions" onEdit={() => goTo("instructions")} hasError={Boolean(errors.instructions)}>
              <p className="m-0 line-clamp-6 whitespace-pre-wrap text-[12.5px] leading-relaxed text-[#334155] dark:text-[#cbd5e1]">{form.instructions || "Not set"}</p>
            </ReviewCard>
          </ReviewGrid>
          <div className="mt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <Endpoint method={requestPreview.endpoint.method} path={requestPreview.endpoint.path} />
              {mode.kind !== "edit" && <span className="font-mono text-[11px] text-[#64748b]">Idempotency-Key: {idempotencyKey}</span>}
            </div>
            <JsonBlock value={requestPreview.body} maxHeight={320} />
          </div>
        </>
      )}
    </WizardLayout>
  );
}

function VersionFields({ form, set, editable }: { form: FormState; set: <K extends keyof FormState>(key: K, value: FormState[K]) => void; editable: boolean }) {
  return (
    <WizardSection title="Version" description="An exact semver, never a range. Bodies are frozen once published." id="version">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[200px_1fr]">
        <div>
          <FieldLabel htmlFor="version">{editable ? "Version *" : "Version"}</FieldLabel>
          <TextField id="version" fullWidth value={form.version} disabled={!editable} onChange={(event) => set("version", event.target.value.trim())} error={editable && !SEMVER.test(form.version)} />
        </div>
        <div>
          <FieldLabel htmlFor="changeNote">Change note</FieldLabel>
          <TextField id="changeNote" fullWidth value={form.changeNote} placeholder="What changed in this version" onChange={(event) => set("changeNote", event.target.value)} />
        </div>
      </div>
    </WizardSection>
  );
}

/** Pick an entry of a kind, then one exact version of it. Shows each version's state. */
function RefRow({ kind, catalog, loading, value, onChange, onRemove }: { kind: Kind; catalog?: Catalog; loading: boolean; value: VersionRef | null; onChange: (value: VersionRef | null) => void; onRemove?: () => void }) {
  const items = catalog?.[kind] ?? [];
  const selected = items.find((item) => item.entry.name === value?.name) ?? null;
  const version = selected?.versions.find((item) => item.version === value?.version);
  const pickDefault = (name: string) => {
    const item = items.find((entry) => entry.entry.name === name);
    const published = item?.versions.find((entry) => entry.state === "PUBLISHED");
    return published?.version ?? item?.versions[0]?.version ?? "";
  };
  return (
    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
      <Autocomplete
        options={items} loading={loading} value={selected}
        getOptionLabel={(option) => option.entry.name}
        isOptionEqualToValue={(a, b) => a.entry.entryId === b.entry.entryId}
        onChange={(_, option) => onChange(option ? { name: option.entry.name, version: pickDefault(option.entry.name) } : null)}
        renderOption={(props, option) => {
          const { key, ...rest } = props as React.HTMLAttributes<HTMLLIElement> & { key: string };
          return (
            <li key={key} {...rest}>
              <span className="flex min-w-0 flex-col">
                <span className="font-medium">{option.entry.name}</span>
                <span className="truncate text-[11px] text-[#64748b]">{option.entry.displayName} · {option.versions.length} version{option.versions.length === 1 ? "" : "s"}</span>
              </span>
            </li>
          );
        }}
        renderInput={(params) => <TextField {...params} placeholder={`Choose a ${KIND_LABEL[kind].toLowerCase()}`} />}
      />
      <Select value={value?.version ?? ""} displayEmpty disabled={!selected} onChange={(event) => value && onChange({ name: value.name, version: String(event.target.value) })}
        renderValue={(selectedVersion) => selectedVersion ? <span className="flex items-center gap-2"><span className="font-mono text-[12px]">{String(selectedVersion)}</span>{version && <StateBadge state={version.state} size="sm" />}</span> : <span className="text-[#94a3b8]">Version</span>}>
        {selected?.versions.map((item) => (
          <MenuItem key={item.version} value={item.version}>
            <span className="flex w-full items-center justify-between gap-2"><span className="font-mono text-[12px]">{item.version}</span><StateBadge state={item.state} size="sm" /></span>
          </MenuItem>
        ))}
      </Select>
      {onRemove ? <IconAction label="Remove" tone="danger" icon={<Trash2 aria-hidden="true" />} onClick={onRemove} className="mt-1" /> : <span />}
      {version && version.state !== "PUBLISHED" && (
        <p className="m-0 text-[11.5px] text-[#b54708] md:col-span-3 dark:text-[#fcd34d]">This version is {version.state}. Validation needs every dependency PUBLISHED (DEPENDENCY_NOT_PUBLISHED).</p>
      )}
    </div>
  );
}

function RefListSection({ kind, title, description, catalog, loading, value, onChange }: { kind: Kind; title: string; description: string; catalog?: Catalog; loading: boolean; value: VersionRef[]; onChange: (value: VersionRef[]) => void }) {
  return (
    <WizardSection title={title} description={description} id={kind}
      aside={<AppButton size="sm" icon={<Plus size={14} aria-hidden="true" />} onClick={() => onChange([...value, { name: "", version: "" }])}>Add {KIND_LABEL[kind].toLowerCase()}</AppButton>}>
      {value.length === 0 ? (
        <p className="m-0 rounded-xl border border-dashed border-[#d5dde8] px-4 py-6 text-center text-[12.5px] text-[#64748b] dark:border-[#3a4658]">No {title.toLowerCase()} yet. Add one, or continue without.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {value.map((ref, index) => (
            <div key={index}>
              <RefRow kind={kind} catalog={catalog} loading={loading} value={ref.name ? ref : null}
                onChange={(next) => onChange(value.map((item, i) => (i === index ? next ?? { name: "", version: "" } : item)))}
                onRemove={() => onChange(value.filter((_, i) => i !== index))} />
              {kind === "Tool" && ref.name && <ToolSummary catalog={catalog} value={ref} />}
            </div>
          ))}
        </div>
      )}
    </WizardSection>
  );
}

function ToolSummary({ catalog, value }: { catalog?: Catalog; value: VersionRef }) {
  const spec = findIn(catalog, "Tool", value.name, value.version).version?.spec as { description?: string; sideEffects?: string; connector?: VersionRef } | undefined;
  if (!spec) return null;
  return (
    <p className="m-0 mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#556274] dark:text-[#a3b1c7]">
      <SharedBadge variant={spec.sideEffects === "write" ? "warning" : "secondary"} size="sm">side effects: {spec.sideEffects}</SharedBadge>
      {spec.connector && <span className="font-mono">via {spec.connector.name}@{spec.connector.version}</span>}
      <span>{spec.description}</span>
    </p>
  );
}

function ModelSummary({ catalog, value }: { catalog?: Catalog; value: VersionRef }) {
  const spec = findIn(catalog, "ModelProfile", value.name, value.version).version?.spec as { provider?: string; model?: string; parameters?: Record<string, number> } | undefined;
  if (!spec) return null;
  return (
    <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-[#e8edf3] bg-[#f8fafc] p-3 text-[12px] md:grid-cols-4 dark:border-[#303b4c] dark:bg-white/5">
      <div><span className="block text-[#64748b]">Provider</span><strong>{spec.provider}</strong></div>
      <div><span className="block text-[#64748b]">Model</span><strong>{spec.model}</strong></div>
      <div><span className="block text-[#64748b]">Temperature</span><strong>{spec.parameters?.temperature ?? "default"}</strong></div>
      <div><span className="block text-[#64748b]">Max output tokens</span><strong>{spec.parameters?.maxOutputTokens?.toLocaleString() ?? "default"}</strong></div>
    </div>
  );
}
