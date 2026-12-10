"use client";

import { Suspense } from "react";
import { notFound, useParams } from "next/navigation";
import { ComponentsTable } from "@/components/registry/ComponentsTable";
import { kindFromSlug } from "@/components/registry/componentKinds";

/** /registry/components/{model-profiles|tools|policies|connectors|pool-policies}: one table per component kind. */
export default function ComponentKindPage() {
  const { kind: slug } = useParams<{ kind: string }>();
  const kind = kindFromSlug(slug);
  if (!kind) notFound();
  return <Suspense fallback={null}><ComponentsTable key={kind} kind={kind} /></Suspense>;
}
