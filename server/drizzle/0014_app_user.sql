CREATE TABLE "app_user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"garmin_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_user_name_not_empty" CHECK (length(trim("app_user"."name")) > 0),
	CONSTRAINT "app_user_garmin_key_not_empty" CHECK (length(trim("app_user"."garmin_key")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "app_user_name_lower_unique" ON "app_user" USING btree (lower("name"));