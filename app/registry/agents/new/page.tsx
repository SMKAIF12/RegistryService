"use client";

import { Suspense } from "react";
import PortalLayout from "@/app/shared/layout/PortalLayout";
import AgentWizard from "@/components/registry/AgentWizard";

/** POST /agents: the entry and its first DRAFT version in one call. */
export default function NewAgentPage() {
  return (
    <PortalLayout showBreadcrumbs={false}>
      <Suspense fallback={null}><AgentWizard mode={{ kind: "create" }} /></Suspense>
    </PortalLayout>
  );
}
