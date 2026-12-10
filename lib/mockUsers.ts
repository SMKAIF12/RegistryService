import type { RegistryRole } from "@/lib/registry/types";

export interface MockUser {
  id: string;
  name: string;
  title: string;
  roles: RegistryRole[];
}

const base: RegistryRole[] = ["Registry.TenantContext", "Registry.Read"];

/**
 * Three people, roles grouped by job: the author writes, the reviewer approves and publishes, the admin
 * does everything else (Admin is allowed on every route, including revoke and audit) and is the security officer.
 * Separation of duties still applies: the author or last editor of a version cannot approve it.
 */
export const MOCK_USERS: MockUser[] = [
  { id: "priya", name: "Priya", title: "Agent author", roles: [...base, "Registry.Author"] },
  { id: "arjun", name: "Arjun", title: "Reviewer & release manager", roles: [...base, "Registry.Approve", "Registry.Publish"] },
  { id: "kavya", name: "Kavya", title: "Registry admin & security officer", roles: [...base, "Registry.Admin", "Registry.SecurityOfficer"] },
];

/** Who the app acts as on first open. */
export const DEFAULT_USER: MockUser = MOCK_USERS.find((user) => user.id === "kavya")!;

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
