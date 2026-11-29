import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

let pathname = "/manager";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import { Sidebar } from "@/components/Sidebar";
import { ROLE_CONFIG } from "@/lib/roles";

describe("Sidebar", () => {
  it("renders the navigation for the role and marks the current page", () => {
    pathname = "/manager/projects";
    render(<Sidebar items={ROLE_CONFIG.project_manager.nav} />);
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });

  it("marks Overview as current on the role's home page", () => {
    pathname = "/manager";
    render(<Sidebar items={ROLE_CONFIG.project_manager.nav} />);
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  });

  it("does not show another role's links", () => {
    render(<Sidebar items={ROLE_CONFIG.team_member.nav} />);
    expect(screen.queryByRole("link", { name: "Organizations" })).not.toBeInTheDocument();
  });
});
