"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import PortalLayout from "@/app/shared/layout/PortalLayout";
import AgentWizard from "@/components/registry/AgentWizard";
import { AppButton } from "@/app/shared/common/ActionButton";
import { registry } from "@/lib/registry/api";
import type { Entry, Version } from "@/lib/registry/types";
import { Notice, RegistryErrorPanel } from "@/components/registry/ui";

/** PATCH …/versions/{version}: only DRAFT, VALIDATED and APPROVED versions can change. */
export default function EditVersionPage() {
  const { entryId, version } = useParams<{ entryId: string; version: string }>();
  // Loaded once: the form keeps the revision it read and sends it as expectedRevision.
  const [data, setData] = useState<{ entry: Entry; version: Version } | null>(null);
  const [error, setError] = useState<unknown>();

  useEffect(() => {
    const api = registry();
    Promise.all([api.getEntry(entryId), api.getVersion(entryId, decodeURIComponent(version))])
      .then(([entry, found]) => setData({ entry, version: found }))
      .catch(setError);
  }, [entryId, version]);

  return (
    <PortalLayout showBreadcrumbs={false}>
      {error ? <Box sx={{ p: 4 }}><RegistryErrorPanel error={error} /></Box>
        : !data ? <Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box>
          : !["DRAFT", "VALIDATED", "APPROVED"].includes(data.version.state) ? (
            <Box sx={{ p: 4, maxWidth: 720 }}>
              <Notice tone="warning">{data.entry.name}@{data.version.version} is {data.version.state}. Its body is frozen. Create a new version instead.</Notice>
              <div className="flex gap-2">
                <Link href={`/registry/agents/${entryId}/versions/new?from=${data.version.version}`}><AppButton variant="primary">New version from this one</AppButton></Link>
                <Link href={`/registry/agents/${entryId}/versions/${data.version.version}`}><AppButton>Back to version</AppButton></Link>
              </div>
            </Box>
          ) : <AgentWizard mode={{ kind: "edit", entry: data.entry, version: data.version }} />}
    </PortalLayout>
  );
}
