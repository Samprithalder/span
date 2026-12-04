ALTER TABLE "activities" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."activity_type";--> statement-breakpoint
CREATE TYPE "public"."activity_type" AS ENUM('sightseeing', 'dining', 'experience', 'transfer', 'free-time', 'meeting', 'other');--> statement-breakpoint
ALTER TABLE "activities" ALTER COLUMN "type" SET DATA TYPE "public"."activity_type" USING "type"::"public"."activity_type";--> statement-breakpoint
ALTER TABLE "trips" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "trips" ALTER COLUMN "status" SET DEFAULT 'planning'::text;--> statement-breakpoint
DROP TYPE "public"."trip_status";--> statement-breakpoint
CREATE TYPE "public"."trip_status" AS ENUM('draft', 'planning', 'confirmed', 'in-progress', 'completed', 'cancelled');--> statement-breakpoint
ALTER TABLE "trips" ALTER COLUMN "status" SET DEFAULT 'planning'::"public"."trip_status";--> statement-breakpoint
ALTER TABLE "trips" ALTER COLUMN "status" SET DATA TYPE "public"."trip_status" USING "status"::"public"."trip_status";--> statement-breakpoint
ALTER TABLE "accommodations" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "activities" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "destinations" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "research_items" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "share_tokens" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "transports" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "trip_collaborators" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;