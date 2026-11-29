import { describe, expect, it } from "vitest";
import { canAccess, homePathFor, isRole, roleForPath, safeNextPath } from "@/lib/roles";

describe("roles", () => {
  it("sends each role to its own home", () => {
    expect(homePathFor("platform_admin")).toBe("/admin");
    expect(homePathFor("team_member")).toBe("/member");
  });

  it("lets a role open its own area and public pages", () => {
    expect(canAccess("project_manager", "/manager/projects")).toBe(true);
    expect(canAccess("project_manager", "/login")).toBe(true);
  });

  it("blocks a role from other roles' areas (authorization boundary)", () => {
    expect(canAccess("team_member", "/admin")).toBe(false);
    expect(canAccess("team_member", "/owner/team")).toBe(false);
    expect(canAccess("organization_owner", "/manager")).toBe(false);
  });

  it("does not confuse look-alike paths such as /administrator", () => {
    expect(roleForPath("/administrator")).toBeNull();
    expect(roleForPath("/admin/organizations")).toBe("platform_admin");
  });

  it("validates role values", () => {
    expect(isRole("team_member")).toBe(true);
    expect(isRole("root")).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });

  describe("safeNextPath (open-redirect protection)", () => {
    it("allows a local path the role owns", () => {
      expect(safeNextPath("/manager/projects", "project_manager")).toBe("/manager/projects");
    });
    it.each(["https://evil.com", "//evil.com", "/\\evil.com", "", null, undefined])(
      "falls back to home for %s",
      (value) => {
        expect(safeNextPath(value as string | null, "team_member")).toBe("/member");
      },
    );
    it("falls back to home for a path the role may not open", () => {
      expect(safeNextPath("/admin", "team_member")).toBe("/member");
    });
  });
});
