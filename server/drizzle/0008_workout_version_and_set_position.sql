ALTER TABLE "activity" ADD COLUMN "workout_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "activity_set" ADD COLUMN "position" smallint;--> statement-breakpoint
UPDATE "activity_set" SET "position" = "numbered"."position" FROM (SELECT "id", (row_number() OVER (PARTITION BY "activity_id" ORDER BY "created_at", "id") - 1) AS "position" FROM "activity_set") AS "numbered" WHERE "activity_set"."id" = "numbered"."id";--> statement-breakpoint
ALTER TABLE "activity_set" ALTER COLUMN "position" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_activity_position_unique" UNIQUE("activity_id","position");
