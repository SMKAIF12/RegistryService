"use client";

import PortalLayout from "@/app/shared/layout/PortalLayout";
import AgentWizard from "@/components/registry/AgentWizard";

/** POST /agents: the entry and its first DRAFT version in one call. */
export default function NewAgentPage() {
  return (
    <PortalLayout showBreadcrumbs={false}>
      <AgentWizard mode={{ kind: "create" }} />
    </PortalLayout>
  );
}
