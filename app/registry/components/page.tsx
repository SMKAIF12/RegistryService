"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import { registry } from "@/lib/registry/api";
import { COMPONENT_KINDS, componentHref } from "@/components/registry/componentKinds";

/** Old single Components page: forwards to the page for the entry's kind (?entry=…), or to the first kind. */
function Forward() {
  const router = useRouter();
  const entryId = useSearchParams().get("entry");
  useEffect(() => {
    if (!entryId) { router.replace(componentHref(COMPONENT_KINDS[0])); return; }
    registry().getEntry(entryId)
      .then((entry) => router.replace(componentHref(entry.kind, entry.entryId)))
      .catch(() => router.replace(componentHref(COMPONENT_KINDS[0])));
  }, [entryId, router]);
  return <Box sx={{ display: "grid", placeItems: "center", py: 12 }}><CircularProgress size={28} /></Box>;
}

export default function ComponentsPage() {
  return <Suspense fallback={null}><Forward /></Suspense>;
}
