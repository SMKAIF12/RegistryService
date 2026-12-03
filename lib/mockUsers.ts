import type { RegistryRole } from "@/lib/registry/types";

export interface MockUser {
  id: string;
  name: string;
  title: string;
  roles: RegistryRole[];
}

const base: RegistryRole[] = ["Registry.TenantContext", "Registry.Read"];

/** One person per role, so separation of duties can be tried: the author cannot approve their own version. */
export const MOCK_USERS: MockUser[] = [
  { id: "priya@acme.example", name: "Priya", title: "Agent author", roles: [...base, "Registry.Author"] },
  { id: "arjun@acme.example", name: "Arjun", title: "Reviewer", roles: [...base, "Registry.Approve"] },
  { id: "karthik@acme.example", name: "Karthik", title: "Release manager", roles: [...base, "Registry.Publish"] },
  { id: "kavya@acme.example", name: "Kavya", title: "Registry admin", roles: [...base, "Registry.Author", "Registry.Approve", "Registry.Publish", "Registry.Admin", "Registry.Audit"] },
  { id: "ravi@acme.example", name: "Ravi", title: "Security officer", roles: [...base, "Registry.SecurityOfficer", "Registry.Audit"] },
];

export const userName = (id?: string) => MOCK_USERS.find((user) => user.id === id)?.name ?? id ?? "";

export function can(roles: RegistryRole[], action: RegistryAction): boolean {
  const has = (role: RegistryRole) => roles.includes(role) || roles.includes("Registry.Admin");
  switch (action) {
    case "author": return has("Registry.Author");
    case "approve": return has("Registry.Approve");
    case "publish": return has("Registry.Publish");
    case "revokeVersion": return roles.includes("Registry.Admin");
    case "revokeRelease": return roles.includes("Registry.Admin") || roles.includes("Registry.SecurityOfficer");
    case "resolve": return has("Registry.Resolve");
    case "audit": return has("Registry.Audit");
    default: return roles.includes("Registry.Read");
  }
}

export type RegistryAction = "read" | "author" | "approve" | "publish" | "revokeVersion" | "revokeRelease" | "resolve" | "audit";
