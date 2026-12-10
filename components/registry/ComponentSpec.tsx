"use client";

import { DetailCard, DetailGrid, FieldRow } from "@/app/shared/detail/DetailLayout";
import { SharedBadge } from "@/app/shared/common/UIComponents";
import type { ConnectorSpec, Kind, ModelProfileSpec, PolicySpec, PoolPolicySpec, ToolSpec, VersionRef } from "@/lib/registry/types";
import { JsonBlock } from "./ui";

const ref = (value?: VersionRef) => (value ? <span className="font-mono text-[12.5px]">{value.name}@{value.version}</span> : "None");
const mono = (value: unknown) => (value === undefined || value === null || value === "" ? undefined : <span className="font-mono text-[12.5px]">{String(value)}</span>);

/** The Definition tab of a component version: the kind's spec fields (API guide, kind specs), read-only. */
export function ComponentSpec({ kind, spec }: { kind: Kind; spec: Record<string, unknown> }) {
  switch (kind) {
    case "ModelProfile": {
      const s = spec as unknown as ModelProfileSpec;
      return (
        <DetailGrid>
          <DetailCard title="Model" description="Deployment names and keys live in the Model Gateway, not here.">
            <FieldRow label="Provider">{mono(s.provider)}</FieldRow>
            <FieldRow label="Model">{mono(s.model)}</FieldRow>
          </DetailCard>
          <DetailCard title="Parameters" description="Optional. Unset values use the model's defaults.">
            <FieldRow label="Temperature">{mono(s.parameters?.temperature)}</FieldRow>
            <FieldRow label="Top P">{mono(s.parameters?.topP)}</FieldRow>
            <FieldRow label="Max output tokens">{mono(s.parameters?.maxOutputTokens)}</FieldRow>
          </DetailCard>
        </DetailGrid>
      );
    }
    case "Tool": {
      const s = spec as unknown as ToolSpec;
      return (
        <DetailGrid>
          <DetailCard title="Tool" description="What the agent can call. Write tools need an executionId at admission.">
            <FieldRow label="Description">{s.description}</FieldRow>
            <FieldRow label="Side effects">{s.sideEffects && <SharedBadge variant={s.sideEffects === "write" ? "warning" : "secondary"} size="sm">{s.sideEffects}</SharedBadge>}</FieldRow>
            <FieldRow label="Timeout">{mono(s.timeoutMs !== undefined ? `${s.timeoutMs} ms` : "30000 ms (default)")}</FieldRow>
            <FieldRow label="Connector">{ref(s.connector)}</FieldRow>
          </DetailCard>
          <DetailCard title="Input schema" description="JSON Schema for the arguments.">
            <JsonBlock value={s.inputSchema ?? {}} maxHeight={260} />
          </DetailCard>
          {s.outputSchema && (
            <div className="lg:col-span-2">
              <DetailCard title="Output schema" description="JSON Schema for the result.">
                <JsonBlock value={s.outputSchema} maxHeight={260} />
              </DetailCard>
            </div>
          )}
        </DetailGrid>
      );
    }
    case "Policy": {
      const s = spec as unknown as PolicySpec;
      return (
        <div className="flex flex-col gap-5">
          <DetailCard title="Policy" description="The Registry stores the rules; the runtime enforces them.">
            <FieldRow label="Type">{mono(s.policyType)}</FieldRow>
            <FieldRow label="Rules">{s.rules?.length ?? 0}</FieldRow>
          </DetailCard>
          <DetailCard title="Rules" description="Conditions are not interpreted by the Registry.">
            <ul className="m-0 list-none divide-y divide-[#f1f5f9] p-0 dark:divide-[#263040]">
              {(s.rules ?? []).map((rule) => (
                <li key={rule.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[13px]">
                  <span className="min-w-[140px] font-mono text-[12.5px] font-semibold">{rule.id}</span>
                  <SharedBadge variant={rule.effect === "deny" ? "destructive" : "success"} size="sm">{rule.effect}</SharedBadge>
                  <span className="text-[#475569] dark:text-[#cbd5e1]">{rule.condition}</span>
                </li>
              ))}
            </ul>
          </DetailCard>
        </div>
      );
    }
    case "Connector": {
      const s = spec as unknown as ConnectorSpec;
      return (
        <DetailCard title="Connector" description="Connections and credentials live in the Connector Service. A release maps this connector to a connection (bindings).">
          <FieldRow label="Provider">{mono(s.provider)}</FieldRow>
          <FieldRow label="Description">{s.description}</FieldRow>
          <FieldRow label="Capabilities">
            <span className="inline-flex flex-wrap gap-1">{(s.capabilities ?? []).map((item) => <SharedBadge key={item} variant="outline" size="sm">{item}</SharedBadge>)}</span>
          </FieldRow>
        </DetailCard>
      );
    }
    case "PoolPolicy": {
      const s = spec as unknown as PoolPolicySpec;
      return (
        <DetailCard title="Pool policy" description="How the runtime scales one agent version.">
          <FieldRow label="Agent">{ref(s.agent)}</FieldRow>
          <FieldRow label="Min warm">{mono(s.minWarm ?? "0 (default)")}</FieldRow>
          <FieldRow label="Max concurrent">{mono(s.maxConcurrent)}</FieldRow>
          <FieldRow label="Idle timeout">{mono(`${s.idleTimeoutSeconds ?? 900} s${s.idleTimeoutSeconds === undefined ? " (default)" : ""}`)}</FieldRow>
        </DetailCard>
      );
    }
    default:
      return <JsonBlock value={spec} maxHeight={560} />;
  }
}
