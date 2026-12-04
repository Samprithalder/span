import { headers } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { handleClerkWebhook, isWebhookProcessed, markWebhookProcessed, verifyClerkWebhook } from "@/lib/auth/webhooks";

/**
 * POST /api/webhooks/clerk
 * Clerk webhook endpoint for user lifecycle events
 * 
 * Security:
 * - Verifies Svix signature
 * - Idempotent processing via webhook_events table
 * - Never trusts unsigned data
 * - Handles user.created, user.updated, user.deleted
 */
export async function POST(request: NextRequest) {
  try {
    // Get raw body for signature verification
    const payload = await request.text();
    const headersList = await headers();
    const headersObj: Record<string, string> = {};
    
    headersList.forEach((value, key) => {
      headersObj[key] = value;
    });

    // Verify webhook signature
    let event;
    try {
      event = await verifyClerkWebhook(payload, headersObj);
    } catch (err) {
      console.error("Webhook signature verification failed:", err);
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    // Idempotency check
    const eventId = headersObj["svix-id"] || "";
    if (eventId && await isWebhookProcessed(eventId)) {
      console.log(`Webhook ${eventId} already processed, skipping`);
      return NextResponse.json({ received: true, duplicate: true });
    }

    // Process the webhook
    try {
      await handleClerkWebhook(event);
    } catch (err) {
      console.error("Webhook handler error:", err);
      return NextResponse.json({ error: "Handler failed" }, { status: 500 });
    }

    // Mark as processed
    if (eventId) {
      await markWebhookProcessed(eventId, event.type, event.data);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Webhook endpoint error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}