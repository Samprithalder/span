-- M2.3: Collaboration, Sharing & Migration
-- Created: 2026-12-05

-- ============================================================================
-- 1. Update share_tokens table (migrate from token to token_hash)
-- ============================================================================

-- Add new columns first
ALTER TABLE "share_tokens" 
  ADD COLUMN "id" text NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN "token_hash" text,
  ADD COLUMN "role" text NOT NULL DEFAULT 'viewer',
  ADD COLUMN "revoked_at" timestamp with time zone,
  ADD COLUMN "created_by" text;

-- Populate new columns from existing data
UPDATE "share_tokens" SET 
  "id" = gen_random_uuid(),
  "token_hash" = encode(sha256("token"::bytea), 'hex'),
  "role" = 'viewer',
  "created_by" = "trip_id"; -- Temporary: will need proper user lookup

-- Make new columns NOT NULL
ALTER TABLE "share_tokens" 
  ALTER COLUMN "id" SET NOT NULL,
  ALTER COLUMN "token_hash" SET NOT NULL,
  ALTER COLUMN "created_by" SET NOT NULL;

-- Add unique constraint on token_hash
CREATE UNIQUE INDEX "share_tokens_token_hash_idx" ON "share_tokens" ("token_hash");

-- Add indexes
CREATE INDEX "share_tokens_created_by_idx" ON "share_tokens" ("created_by");

-- Drop old token column
ALTER TABLE "share_tokens" DROP COLUMN "token";

-- Set primary key to id
ALTER TABLE "share_tokens" DROP CONSTRAINT IF EXISTS "share_tokens_pkey";
ALTER TABLE "share_tokens" ADD PRIMARY KEY ("id");

-- ============================================================================
-- 2. Create webhook_events table
-- ============================================================================

CREATE TABLE "webhook_events" (
  "id" text PRIMARY KEY NOT NULL,
  "type" text NOT NULL,
  "payload" jsonb NOT NULL,
  "processed_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX "webhook_events_type_idx" ON "webhook_events" ("type");
CREATE INDEX "webhook_events_processed_at_idx" ON "webhook_events" ("processed_at");

-- ============================================================================
-- 3. Create invitations table
-- ============================================================================

CREATE TABLE "invitations" (
  "id" text PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "token_hash" text NOT NULL UNIQUE,
  "trip_id" text NOT NULL REFERENCES "trips"("id") ON DELETE CASCADE,
  "email" text NOT NULL,
  "role" text NOT NULL DEFAULT 'viewer',
  "status" text NOT NULL DEFAULT 'pending',
  "invited_by" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "invited_at" timestamp with time zone DEFAULT now() NOT NULL,
  "accepted_at" timestamp with time zone,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX "invitations_trip_id_idx" ON "invitations" ("trip_id");
CREATE INDEX "invitations_email_idx" ON "invitations" ("email");
CREATE INDEX "invitations_status_idx" ON "invitations" ("status");

-- ============================================================================
-- 4. Create audit_logs table
-- ============================================================================

CREATE TABLE "audit_logs" (
  "id" text PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  "user_id" text REFERENCES "users"("id") ON DELETE SET NULL,
  "action" text NOT NULL,
  "resource_type" text NOT NULL,
  "resource_id" text NOT NULL,
  "metadata" jsonb,
  "ip_address" text,
  "user_agent" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs" ("user_id");
CREATE INDEX "audit_logs_resource_idx" ON "audit_logs" ("resource_type", "resource_id");
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" ("created_at" DESC);

-- ============================================================================
-- 5. Add foreign key constraints
-- ============================================================================

-- share_tokens.created_by -> users.id
ALTER TABLE "share_tokens" 
  ADD CONSTRAINT "share_tokens_created_by_users_id_fk" 
  FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE;

-- ============================================================================
-- 6. Update existing tables with new indexes/columns if needed
-- ============================================================================

-- The trips table already has shareToken and shareExpiresAt columns
-- These are kept for backward compatibility but new sharing uses share_tokens table