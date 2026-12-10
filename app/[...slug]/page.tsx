"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Construction } from "lucide-react";
import PageHeader from "@/app/shared/common/PageHeader";
import { navSections } from "@/app/shared/layout/Sidebar";
import { PageShell } from "@/components/registry/ui";

/** Finds the sidebar label for a path, so the placeholder can name the module. */
function labelFor(pathname: string) {
  for (const section of navSections) {
    if (section.href === pathname) return section.title;
    for (const item of section.children ?? []) {
      if (item.href === pathname) return item.label;
      const sub = item.children?.find((child) => child.href === pathname);
      if (sub) return sub.label;
    }
  }
  return undefined;
}

/** Every portal module outside Agent Registry: the sidebar entry exists, the module is not part of this mock. */
export default function NotInMockPage() {
  const pathname = usePathname() ?? "";
  const label = labelFor(pathname) ?? "This page";
  return (
    <PageShell>
      <PageHeader title={label} subtitle="Part of the Management Portal, not this mock." Icon={Construction} />
      <div className="rounded-2xl border border-dashed border-[#d5dde8] bg-white px-6 py-12 text-center dark:border-[#3a4658] dark:bg-[#121517]">
        <p className="m-0 text-[14px] font-semibold text-[#0f1e36] dark:text-[#e4eaf3]">{label} is not built in this mock.</p>
        <p className="m-0 mt-1 text-[13px] text-[#64748b]">Only Agent Registry is. The sidebar shows the rest so the navigation matches the portal.</p>
        <Link href="/registry/agents" className="mt-4 inline-block text-[13px] font-semibold text-[#f4513b]">Go to Agent Registry</Link>
      </div>
    </PageShell>
  );
}
