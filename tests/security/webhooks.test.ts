import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock the database
const mockDb = {
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockReturnThis(),
  onConflictDoUpdate: vi.fn().mockReturnThis(),
  onConflictDoNothing: vi.fn().mockResolvedValue(undefined),
  returning: vi.fn().mockResolvedValue([{ id: "user_123", email: "test@example.com" }]),
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
  query: {
    users: { findFirst: vi.fn() },
    shareTokens: { findMany: vi.fn().mockResolvedValue([]) },
    tripCollaborators: { findFirst: vi.fn() },
    webhookEvents: { findFirst: vi.fn().mockResolvedValue(null) },
  },
};

vi.mock("@/lib/db/client", () => ({
  getDb: vi.fn(() => mockDb),
  schema: {
    users: {},
    shareTokens: {},
    tripCollaborators: {},
    webhookEvents: {},
    auditLogs: {},
  },
  resetDb: vi.fn(),
}));

vi.mock("@/lib/db/schema", () => ({
  webhookEvents: {},
  users: {},
  shareTokens: {},
  tripCollaborators: {},
  auditLogs: {},
  eq: vi.fn(),
  and: vi.fn(),
}));

import { handleClerkWebhook, isWebhookProcessed, markWebhookProcessed, verifyClerkWebhook } from "@/lib/auth/webhooks";

describe("Clerk Webhook Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env["CLERK_WEBHOOK_SECRET"] = "whsec_test123456789012345678901234";
    
    // Reset mock implementations
    mockDb.insert.mockReturnThis();
    mockDb.values.mockReturnThis();
    mockDb.onConflictDoUpdate.mockReturnThis();
    mockDb.onConflictDoNothing.mockResolvedValue(undefined);
    mockDb.returning.mockResolvedValue([{ id: "user_123", email: "test@example.com" }]);
    mockDb.update.mockReturnThis();
    mockDb.set.mockReturnThis();
    mockDb.where.mockReturnThis();
    mockDb.delete.mockReturnThis();
    mockDb.query.users.findFirst.mockReset();
    mockDb.query.shareTokens.findMany.mockResolvedValue([]);
    mockDb.query.tripCollaborators.findFirst.mockReset();
    mockDb.query.webhookEvents.findFirst.mockResolvedValue(null);
  });

  afterEach(() => {
    delete process.env["CLERK_WEBHOOK_SECRET"];
  });

  describe("verifyClerkWebhook", () => {
    it("throws when secret not configured", async () => {
      delete process.env["CLERK_WEBHOOK_SECRET"];
      await expect(verifyClerkWebhook("{}", {})).rejects.toThrow("CLERK_WEBHOOK_SECRET not configured");
    });

    it("rejects invalid payload format", async () => {
      process.env["CLERK_WEBHOOK_SECRET"] = "whsec_test123456789012345678901234";
      await expect(verifyClerkWebhook("not json", {})).rejects.toThrow();
    });
  });

  describe("handleClerkWebhook", () => {
    it("handles user.created", async () => {
      const event = {
        type: "user.created",
        object: "event" as const,
        data: {
          id: "user_123",
          email_addresses: [{ email_address: "test@example.com", id: "email_1" }],
          first_name: "Test",
          last_name: "User",
          image_url: "https://example.com/avatar.png",
          created_at: Date.now(),
          updated_at: Date.now(),
          deleted_at: null,
        },
      };
      await expect(handleClerkWebhook(event)).resolves.toBeUndefined();
    });

    it("handles user.updated", async () => {
      const event = {
        type: "user.updated",
        object: "event" as const,
        data: {
          id: "user_123",
          email_addresses: [{ email_address: "test@example.com", id: "email_1" }],
          first_name: "Test",
          last_name: "User",
          image_url: "https://example.com/avatar.png",
          created_at: Date.now(),
          updated_at: Date.now(),
          deleted_at: null,
        },
      };
      await expect(handleClerkWebhook(event)).resolves.toBeUndefined();
    });

    it("handles user.deleted", async () => {
      const event = {
        type: "user.deleted",
        object: "event" as const,
        data: {
          id: "user_123",
          email_addresses: [{ email_address: "test@example.com", id: "email_1" }],
          first_name: "Test",
          last_name: "User",
          image_url: "https://example.com/avatar.png",
          created_at: Date.now(),
          updated_at: Date.now(),
          deleted_at: Date.now(),
        },
      };
      await expect(handleClerkWebhook(event)).resolves.toBeUndefined();
    });

    it("ignores unknown event types", async () => {
      const event = {
        type: "organization.created",
        object: "event" as const,
        data: { id: "org_123" },
      };
      await expect(handleClerkWebhook(event)).resolves.toBeUndefined();
    });
  });

  describe("Idempotency", () => {
    it("detects already processed events", async () => {
      mockDb.query.webhookEvents.findFirst.mockResolvedValueOnce({ id: "evt_123" });
      
      const processed = await isWebhookProcessed("evt_123");
      expect(processed).toBe(true);
    });

    it("marks events as processed", async () => {
      await markWebhookProcessed("evt_123", "user.created", {});
      expect(mockDb.insert).toHaveBeenCalled();
    });

    it("prevents duplicate processing", async () => {
      mockDb.query.webhookEvents.findFirst.mockResolvedValueOnce({ id: "evt_123" });
      
      const processed = await isWebhookProcessed("evt_123");
      expect(processed).toBe(true);
    });
  });

  describe("Secret Missing in Development", () => {
    it("throws when secret missing", async () => {
      delete process.env["CLERK_WEBHOOK_SECRET"];
      await expect(verifyClerkWebhook("{}", {})).rejects.toThrow("CLERK_WEBHOOK_SECRET not configured");
    });
  });
});