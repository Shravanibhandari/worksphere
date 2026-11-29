import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const push = vi.fn();
const refresh = vi.fn();
let nextParam: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
  useSearchParams: () => ({ get: () => nextParam }),
}));

import { LoginForm } from "@/components/LoginForm";

function mockFetch(status: number, body: unknown) {
  global.fetch = vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }) as never;
}

beforeEach(() => {
  push.mockClear();
  refresh.mockClear();
  nextParam = null;
});

describe("LoginForm", () => {
  it("signs in and goes to the role's home (success path)", async () => {
    mockFetch(200, { data: { role: "team_member", redirectTo: "/member" } });
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "member@worksphere.test");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/member"));
  });

  it("shows validation errors and does not call the server for invalid input", async () => {
    mockFetch(200, {});
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/valid email address/i)).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("shows the server's safe message when credentials are wrong", async () => {
    mockFetch(401, { error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } });
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "member@worksphere.test");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    expect(push).not.toHaveBeenCalled();
  });

  it("shows a friendly message when the network fails (failure path)", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("boom")) as never;
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "member@worksphere.test");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/could not reach the server/i)).toBeInTheDocument();
    expect(screen.queryByText(/boom/)).not.toBeInTheDocument();
  });

  it("ignores a malicious ?next= redirect", async () => {
    nextParam = "https://evil.com";
    mockFetch(200, { data: { role: "project_manager", redirectTo: "/manager" } });
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "manager@worksphere.test");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/manager"));
  });
});
