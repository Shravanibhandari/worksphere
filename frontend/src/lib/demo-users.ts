// MOCK USER STORE - for Assessment 01 only.
// The real user database (PostgreSQL) and the Express API are built in later assessments.
// When they exist, replace `authenticate` with a call to the Express login endpoint.
import bcrypt from "bcryptjs";
import type { Role } from "./roles";

export interface DemoUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const DEMO_USERS: DemoUser[] = [
  { id: "u_admin", email: "admin@worksphere.test", name: "Asha Admin", role: "platform_admin" },
  { id: "u_owner", email: "owner@worksphere.test", name: "Omar Owner", role: "organization_owner" },
  { id: "u_manager", email: "manager@worksphere.test", name: "Maya Manager", role: "project_manager" },
  { id: "u_member", email: "member@worksphere.test", name: "Tara Member", role: "team_member" },
];

let cachedHash: string | undefined;
function demoPasswordHash(): string {
  if (!cachedHash) {
    const password = process.env.DEMO_PASSWORD ?? "ChangeMe123!";
    cachedHash = bcrypt.hashSync(password, 10);
  }
  return cachedHash;
}

/** Returns the user when credentials match, otherwise null (never says which part was wrong). */
export async function authenticate(email: string, password: string): Promise<DemoUser | null> {
  const user = DEMO_USERS.find((u) => u.email === email.trim().toLowerCase());
  // Always run a hash comparison so response time does not reveal whether the email exists.
  const passwordOk = await bcrypt.compare(password, demoPasswordHash());
  return user && passwordOk ? user : null;
}
