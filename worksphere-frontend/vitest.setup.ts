import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-123";

afterEach(() => cleanup());
