import { Webhook } from "svix";
import { getDb, schema } from "@/lib/db/client";
import { eq } from "drizzle-orm";
import { users, trips, tripCollaborators, shareTokens } from "@/lib/db/schema";

export interface ClerkWebhookEvent {
  type: string;
  data: Record<string, unknown>;
  object: "event";
}

export interface ClerkUser {
  id: string;
  email_addresses: Array<{ email_address: string; id: string }>;
  first_name: string | null;
  last_name: string | null;
  image_url: string;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface ClerkWebhookPayload {
  type: "user.created" | "user.updated" | "user.deleted";
  data: ClerkUser;
}

/**
 * Verify Clerk webhook signature using Svix
 */
export async function verifyClerkWebhook(
  payload: string,
  headers: Record<string, string>
): Promise<ClerkWebhookEvent> {
  const webhookSecret = process.env["CLERK_WEBHOOK_SECRET"];

  if (!webhookSecret) {
    throw new Error("CLERK_WEBHOOK_SECRET not configured");
  }

  const wh = new Webhook(webhookSecret);

  try {
    const verified = wh.verify(payload, headers);
    return verified as unknown as ClerkWebhookEvent;
  } catch (err) {
    throw new Error("Invalid webhook signature");
  }
}

/**
 * Check if webhook event was already processed (idempotency)
 */
export async function isWebhookProcessed(eventId: string): Promise<boolean> {
  const db = getDb();
  const existing = await db.query.webhookEvents?.findFirst({
    where: (w, { eq }) => eq(w.id, eventId),
  });
  return !!existing;
}

/**
 * Mark webhook event as processed
 */
export async function markWebhookProcessed(eventId: string, type: string, payload: Record<string, unknown>): Promise<void> {
  const db = getDb();
  await db.insert(schema.webhookEvents).values({
    id: eventId,
    type,
    payload,
    processedAt: new Date(),
  }).onConflictDoNothing();
}

/**
 * Handle user.created event
 */
async function handleUserCreated(user: ClerkUser): Promise<void> {
  const db = getDb();
  const primaryEmail = user.email_addresses[0]?.email_address;
  if (!primaryEmail) return;

  await db.insert(schema.users).values({
    id: user.id,
    email: primaryEmail,
    name: `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim() || null,
    imageUrl: user.image_url,
    createdAt: new Date(user.created_at),
    updatedAt: new Date(user.updated_at),
  }).onConflictDoUpdate({
    target: schema.users.id,
    set: {
      email: primaryEmail,
      name: `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim() || null,
      imageUrl: user.image_url,
      updatedAt: new Date(user.updated_at),
    },
  });
}

/**
 * Handle user.updated event
 */
async function handleUserUpdated(user: ClerkUser): Promise<void> {
  const db = getDb();
  const primaryEmail = user.email_addresses[0]?.email_address;
  if (!primaryEmail) return;

  await db.update(schema.users)
    .set({
      email: primaryEmail,
      name: `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim() || null,
      imageUrl: user.image_url,
      updatedAt: new Date(user.updated_at),
    })
    .where(eq(schema.users.id, user.id));
}

/**
 * Handle user.deleted event
 * Soft delete: anonymize user data, remove collaborators, revoke shares
 */
async function handleUserDeleted(user: ClerkUser): Promise<void> {
  const db = getDb();

  // Soft delete user
  await db.update(schema.users)
    .set({
      email: `deleted_${user.id}@deleted.span.app`,
      name: "Deleted User",
      imageUrl: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, user.id));

  // Remove all collaborator entries for this user
  await db.delete(schema.tripCollaborators)
    .where(eq(schema.tripCollaborators.userId, user.id));

  // Revoke all share tokens created by this user
  const userShares = await db.query.shareTokens.findMany({
    where: (st, { eq }) => eq(st.createdBy, user.id),
  });

  for (const share of userShares) {
    await db.update(schema.shareTokens)
      .set({ revokedAt: new Date() })
      .where(eq(schema.shareTokens.id, share.id));
  }

  // For trips owned by deleted user, transfer to a system user or mark as orphaned
  // For now, we keep trips but they'll be inaccessible (no valid owner)
  // A cleanup job could archive these after 90 days
}

/**
 * Main webhook handler - routes to appropriate handler based on event type
 */
export async function handleClerkWebhook(event: ClerkWebhookEvent): Promise<void> {
  const { type, data } = event;

  switch (type) {
    case "user.created":
      await handleUserCreated(data as unknown as ClerkUser);
      break;
    case "user.updated":
      await handleUserUpdated(data as unknown as ClerkUser);
      break;
    case "user.deleted":
      await handleUserDeleted(data as unknown as ClerkUser);
      break;
    default:
      console.log(`Unhandled Clerk webhook event type: ${type}`);
  }
}