CREATE TYPE "public"."activity_type" AS ENUM('sightseeing', 'dining', 'experience', 'transfer', 'free_time', 'meeting', 'other');--> statement-breakpoint
CREATE TYPE "public"."research_type" AS ENUM('article', 'guide', 'forum', 'video', 'official', 'blog', 'review');--> statement-breakpoint
CREATE TYPE "public"."transport_type" AS ENUM('flight', 'train', 'bus', 'car', 'ferry', 'transfer');--> statement-breakpoint
CREATE TYPE "public"."trip_role" AS ENUM('owner', 'editor', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."trip_status" AS ENUM('draft', 'planning', 'confirmed', 'in_progress', 'completed', 'cancelled');--> statement-breakpoint
CREATE TABLE "accommodations" (
	"id" text PRIMARY KEY NOT NULL,
	"trip_id" text NOT NULL,
	"property_id" text NOT NULL,
	"property_name" text NOT NULL,
	"room_id" text NOT NULL,
	"room_name" text NOT NULL,
	"check_in" timestamp with time zone NOT NULL,
	"check_out" timestamp with time zone NOT NULL,
	"address" text NOT NULL,
	"lat" numeric(10, 7) NOT NULL,
	"lng" numeric(10, 7) NOT NULL,
	"total_price_cents" integer NOT NULL,
	"currency" varchar(3) NOT NULL,
	"confirmation" text,
	"deep_link" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "activities" (
	"id" text PRIMARY KEY NOT NULL,
	"trip_id" text NOT NULL,
	"day" integer NOT NULL,
	"day_position" integer DEFAULT 0 NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"start_time" time,
	"end_time" time,
	"location" text,
	"lat" numeric(10, 7),
	"lng" numeric(10, 7),
	"type" "activity_type" NOT NULL,
	"cost_cents" integer,
	"currency" varchar(3),
	"booking_ref" text,
	"deep_link" text,
	"research_ids" text[] DEFAULT '{}',
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "currency_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"base_currency" varchar(3) DEFAULT 'USD' NOT NULL,
	"local_currency" varchar(3) DEFAULT 'EUR' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "destinations" (
	"id" text PRIMARY KEY NOT NULL,
	"trip_id" text NOT NULL,
	"position" integer NOT NULL,
	"city" text NOT NULL,
	"country" text NOT NULL,
	"lat" numeric(10, 7) NOT NULL,
	"lng" numeric(10, 7) NOT NULL,
	"timezone" text NOT NULL,
	"arrival_date" date NOT NULL,
	"departure_date" date NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "draft_trips" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_items" (
	"id" text PRIMARY KEY NOT NULL,
	"trip_id" text NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"source" text NOT NULL,
	"snippet" text,
	"type" "research_type" NOT NULL,
	"retrieved_at" timestamp with time zone NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"tags" text[] DEFAULT '{}',
	"day" integer,
	"is_verified" boolean DEFAULT false,
	"confidence" numeric(3, 2) DEFAULT '0.5',
	"domain" text,
	"author" text,
	"reading_time" integer,
	"image_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "share_tokens" (
	"token" text PRIMARY KEY NOT NULL,
	"trip_id" text NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transports" (
	"id" text PRIMARY KEY NOT NULL,
	"trip_id" text NOT NULL,
	"type" "transport_type" NOT NULL,
	"from_location" text NOT NULL,
	"to_location" text NOT NULL,
	"departure" timestamp with time zone NOT NULL,
	"arrival" timestamp with time zone NOT NULL,
	"provider" text,
	"reference" text,
	"flight_data" jsonb,
	"deep_link" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trip_collaborators" (
	"trip_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'viewer' NOT NULL,
	"invited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_at" timestamp with time zone,
	CONSTRAINT "trip_collaborators_trip_id_user_id_pk" PRIMARY KEY("trip_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "trips" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"cover_image" text,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"status" "trip_status" DEFAULT 'planning' NOT NULL,
	"base_currency" varchar(3) DEFAULT 'USD' NOT NULL,
	"local_currency" varchar(3) DEFAULT 'EUR' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"share_token" text,
	"share_expires_at" timestamp with time zone,
	CONSTRAINT "trips_share_token_unique" UNIQUE("share_token")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"image_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "accommodations" ADD CONSTRAINT "accommodations_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "currency_preferences" ADD CONSTRAINT "currency_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "destinations" ADD CONSTRAINT "destinations_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draft_trips" ADD CONSTRAINT "draft_trips_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_items" ADD CONSTRAINT "research_items_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "share_tokens" ADD CONSTRAINT "share_tokens_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transports" ADD CONSTRAINT "transports_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_collaborators" ADD CONSTRAINT "trip_collaborators_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_collaborators" ADD CONSTRAINT "trip_collaborators_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accommodations_trip_id_idx" ON "accommodations" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "activities_trip_id_idx" ON "activities" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "activities_day_idx" ON "activities" USING btree ("trip_id","day","day_position");--> statement-breakpoint
CREATE INDEX "destinations_trip_id_idx" ON "destinations" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "destinations_position_idx" ON "destinations" USING btree ("trip_id","position");--> statement-breakpoint
CREATE INDEX "draft_trips_user_id_idx" ON "draft_trips" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "draft_trips_expires_idx" ON "draft_trips" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "research_items_trip_id_idx" ON "research_items" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "research_items_day_idx" ON "research_items" USING btree ("trip_id","day");--> statement-breakpoint
CREATE INDEX "share_tokens_trip_id_idx" ON "share_tokens" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "share_tokens_expires_idx" ON "share_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "transports_trip_id_idx" ON "transports" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "transports_departure_idx" ON "transports" USING btree ("departure");--> statement-breakpoint
CREATE INDEX "trip_collaborators_trip_id_idx" ON "trip_collaborators" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "trip_collaborators_user_id_idx" ON "trip_collaborators" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "trips_user_id_idx" ON "trips" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "trips_status_idx" ON "trips" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "trips_share_token_idx" ON "trips" USING btree ("share_token");--> statement-breakpoint
CREATE INDEX "trips_created_at_idx" ON "trips" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");