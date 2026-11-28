// Single source of truth for roles, which URL area each role owns, and its navigation.
// The middleware, the layouts and the sidebar all read from here, so they can never disagree.

export const ROLES = [
  "platform_admin",
  "organization_owner",
  "project_manager",
  "team_member",
] as const;

export type Role = (typeof ROLES)[number];

export interface NavItem {
  label: string;
  href: string;
}

export interface RoleConfig {
  label: string;
  basePath: string;
  accentClass: string; // Tailwind classes, written out in full so Tailwind can see them
  nav: NavItem[];
}

export const ROLE_CONFIG: Record<Role, RoleConfig> = {
  platform_admin: {
    label: "Platform administrator",
    basePath: "/admin",
    accentClass: "bg-admin",
    nav: [
      { label: "Overview", href: "/admin" },
      { label: "Organizations", href: "/admin/organizations" },
    ],
  },
  organization_owner: {
    label: "Organization owner",
    basePath: "/owner",
    accentClass: "bg-owner",
    nav: [
      { label: "Overview", href: "/owner" },
      { label: "Team", href: "/owner/team" },
    ],
  },
  project_manager: {
    label: "Project manager",
    basePath: "/manager",
    accentClass: "bg-manager",
    nav: [
      { label: "Overview", href: "/manager" },
      { label: "Projects", href: "/manager/projects" },
    ],
  },
  team_member: {
    label: "Team member",
    basePath: "/member",
    accentClass: "bg-member",
    nav: [
      { label: "Overview", href: "/member" },
      { label: "My tasks", href: "/member/tasks" },
    ],
  },
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function homePathFor(role: Role): string {
  return ROLE_CONFIG[role].basePath;
}

/** Which role owns this URL? Returns null for public pages such as /login. */
export function roleForPath(pathname: string): Role | null {
  for (const role of ROLES) {
    const base = ROLE_CONFIG[role].basePath;
    if (pathname === base || pathname.startsWith(base + "/")) return role;
  }
  return null;
}

/** Public paths are open to everyone; protected paths only to the role that owns them. */
export function canAccess(role: Role, pathname: string): boolean {
  const owner = roleForPath(pathname);
  return owner === null || owner === role;
}

/**
 * Only follow a ?next= redirect if it is a local path this role may open.
 * This blocks "open redirect" tricks such as ?next=https://evil.com or ?next=//evil.com.
 */
export function safeNextPath(next: string | null | undefined, role: Role): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return homePathFor(role);
  }
  const owner = roleForPath(next);
  return owner === role ? next : homePathFor(role);
}
