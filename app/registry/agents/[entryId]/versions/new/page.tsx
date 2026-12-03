"use client";

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import PortalLayout from "@/app/shared/layout/PortalLayout";
import AgentWizard from "@/components/registry/AgentWizard";
import { registry } from "@/lib/registry/api";
import { useRegistryQuery } from "@/lib/registry/hooks";
import { nextVersion } from "@/components/registry/data";
import { RegistryErrorPanel } from "@/components/registry/ui";
import { Box, CircularProgress } from "@mui/material";

function NewVersion() {
  const { entryId } = useParams<{ entryId: string }>();
  const from = useSearchParams().get("from");
  const { data, error } = useRegistryQuery(async () => {
    const api = registry();
    const [entry, versions] = await Promise.all([api.getEntry(entryId), api.listVersions(entryId)]);
    // Start from the chosen version, else the newest one.
    const baseVersion = from ?? versions.items[0]?.version;
    const base = baseVersion ? await api.getVersion(entryId, baseVersion) : undefined;
    return { entry, base, suggested: nextVersion(versions.items) };
  }, [entryId, from]);

  if (error) return <Box sx={{ p: 4 }}><RegistryErrorPanel error={error} /></Box>;
  if (!data) return <Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box>;
  // Keyed so a later quiet reload does not reset the form.
  return <AgentWizard key={entryId} mode={{ kind: "newVersion", entry: data.entry, base: data.base, suggestedVersion: data.suggested }} />;
}

/** POST /entries/{entryId}/versions: a new DRAFT, starting from an existing version's body. */
export default function NewVersionPage() {
  return (
    <PortalLayout showBreadcrumbs={false}>
      <Suspense fallback={null}><NewVersion /></Suspense>
    </PortalLayout>
  );
}
