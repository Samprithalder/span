import "@testing-library/jest-dom";
import { vi, beforeAll, afterAll } from "vitest";
import React from "react";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

// Mock next/image
vi.mock("next/image", () => ({
  default: ({ src, alt, ...props }: any) => React.createElement("img", { src, alt, ...props }),
}));

// Mock react-three-fiber
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: any) => React.createElement("div", { "data-testid": "canvas" }, children),
  useFrame: vi.fn(),
  useThree: () => ({
    scene: {},
    camera: {},
    gl: {},
  }),
}));

// Mock @react-three/drei
vi.mock("@react-three/drei", () => ({
  Globe: ({ children }: any) => React.createElement("div", { "data-testid": "globe" }, children),
  OrbitControls: () => null,
  Stars: () => null,
  Html: ({ children }: any) => React.createElement("div", null, children),
}));

// Mock maplibre-gl
vi.mock("maplibre-gl", () => ({
  default: class Map {
    constructor() {}
    addControl = vi.fn();
    on = vi.fn();
    remove = vi.fn();
  },
}));

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn((key: string) => {
    const data: Record<string, string> = {
      "span-trips": "[]",
      "span-currency-history": "[]",
      "span-research-history": "[]",
    };
    return data[key] || null;
  }),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
Object.defineProperty(window, "localStorage", { value: localStorageMock });

// Mock IntersectionObserver
global.IntersectionObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Mock ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Suppress console.error in tests (React 18 act warnings)
const originalError = console.error;
beforeAll(() => {
  console.error = (...args: any[]) => {
    if (
      args[0]?.includes?.("Warning: An update to") ||
      args[0]?.includes?.("act(...)")
    ) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});