"use client";

import { useEffect, useState } from "react";
import { MenuItem, Select, TextField } from "@mui/material";
import { ArrowRightLeft } from "lucide-react";
import FieldLabel from "@/app/shared/common/FieldLabel";
import { MANAGED_ALIASES, registry } from "@/lib/registry/api";
import { RegistryError } from "@/lib/registry/errors";
import { useAction } from "@/lib/registry/hooks";
import type { Alias, Environment, Release } from "@/lib/registry/types";
import { ActionDialog, EnvBadge, RegistryErrorPanel, formatDate, shortId } from "./ui";

/**
 * PUT /environments/{env}/aliases/{alias} with the revision that was read, so two promotions
 * cannot overwrite each other (409 ALIAS_REVISION_MISMATCH). Revision 0 means "create only".
 */
export function MoveAliasDialog({ open, environment, alias: fixedAlias, releases, releaseId: fixedRelease, defaultReleaseId, onClose, onMoved }: {
  open: boolean; environment: Environment; alias?: string; releases: Release[]; releaseId?: string;
  /** Preselected but still changeable, unlike releaseId. */
  defaultReleaseId?: string;
  onClose: () => void; onMoved?: (alias: Alias) => void;
}) {
  const [alias, setAlias] = useState(fixedAlias ?? "live");
  const [releaseId, setReleaseId] = useState(fixedRelease ?? defaultReleaseId ?? "");
  const [current, setCurrent] = useState<Alias | null | undefined>(undefined);
  const { busy, error, setError, run } = useAction();

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCurrent(undefined);
    registry().getAlias(environment, alias).then(setCurrent).catch((err) => setCurrent(err instanceof RegistryError && err.is("ALIAS_NOT_FOUND") ? null : undefined));
  }, [open, environment, alias, setError]);

  const options = releases.filter((item) => item.environment === environment && !item.revokedAt);
  const expectedRevision = current ? current.revision : 0;

  return (
    <ActionDialog open={open} title={current ? `Change the live release in ${environment.toUpperCase()}` : `Make a release live in ${environment.toUpperCase()}`} icon={<ArrowRightLeft />}
      description={current ? <>Live now: release <span className="font-mono">{shortId(current.releaseId)}</span>, since {formatDate(current.updatedAt)}. Runtimes pick up the new release on their next resolve.</> : current === null ? `Nothing is live in ${environment.toUpperCase()} yet.` : "Reading what is live…"}
      confirmLabel="Make live" busy={busy === "move"} onCancel={onClose}
      onConfirm={async () => {
        if (!releaseId) return;
        const result = await run("move", () => registry().moveAlias(environment, alias, { releaseId, expectedRevision }), (value) => `Release ${shortId(value.releaseId)} is now live in ${value.environment.toUpperCase()}`);
        if (result) { onMoved?.(result); onClose(); }
      }}>
      {error && <RegistryErrorPanel error={error} onClose={() => setError(null)} />}
      <div className="grid gap-3">
        {MANAGED_ALIASES.length > 1 && <div className="grid grid-cols-[auto_1fr] items-end gap-3">
          <div><FieldLabel>Environment</FieldLabel><div className="pt-2"><EnvBadge env={environment} /></div></div>
          <div>
            <FieldLabel htmlFor="alias-name">Alias</FieldLabel>
            {fixedAlias ? <TextField id="alias-name" fullWidth value={alias} disabled /> : (
              <Select id="alias-name" fullWidth value={alias} onChange={(event) => setAlias(String(event.target.value))}>
                {MANAGED_ALIASES.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
              </Select>
            )}
          </div>
        </div>}
        <div>
          <FieldLabel htmlFor="alias-release">Release *</FieldLabel>
          <Select id="alias-release" fullWidth value={releaseId} displayEmpty disabled={Boolean(fixedRelease)} onChange={(event) => setReleaseId(String(event.target.value))}
            renderValue={(value) => (value ? <span className="font-mono text-[12.5px]">{shortId(String(value))}</span> : <span className="text-[#94a3b8]">Choose a sealed release in {environment}</span>)}>
            {options.map((item) => (
              <MenuItem key={item.releaseId} value={item.releaseId}>
                <span className="flex w-full flex-col">
                  <span className="font-mono text-[12.5px]">{shortId(item.releaseId)}{item.releaseId === current?.releaseId && " (current)"}</span>
                  <span className="text-[11px] text-[#64748b]">{item.items.filter((i) => i.kind === "Agent").map((i) => `${i.name}@${i.version}`).join(", ")} · {formatDate(item.createdAt)}</span>
                </span>
              </MenuItem>
            ))}
          </Select>
        </div>
        <p className="m-0 font-mono text-[11px] text-[#64748b]">PUT /environments/{environment}/aliases/{alias} {"{"} releaseId, expectedRevision: {expectedRevision} {"}"}</p>
      </div>
    </ActionDialog>
  );
}
