import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";

vi.mock("react-oidc-context", () => ({
  useAuth: () => ({ isAuthenticated: false, isLoading: false }),
}));

const unexpectedRequests: string[] = [];

function blockRequest(channel: string): never {
  unexpectedRequests.push(channel);
  throw new Error(`Solicitud sin mock (${channel})`);
}

beforeEach(() => {
  vi.stubGlobal("fetch", () => blockRequest("fetch"));
  vi.spyOn(XMLHttpRequest.prototype, "send").mockImplementation(() => blockRequest("XHR"));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  expect(unexpectedRequests.splice(0)).toEqual([]);
});

// Compatibilidad con los espías de las pruebas que también ejecuta Karma.
Object.assign(globalThis, {
  spyOn(target: typeof globalThis, key: "fetch") {
    const spy = vi.spyOn(target, key);
    return {
      and: {
        returnValue(value: ReturnType<typeof fetch>) {
          return Object.assign(spy.mockReturnValue(value), {
            calls: { mostRecent: () => ({ args: spy.mock.lastCall }) },
          });
        },
      },
    };
  },
  jasmine: { createSpy: () => vi.fn() },
  fail(message: string) {
    throw new Error(message);
  },
});
