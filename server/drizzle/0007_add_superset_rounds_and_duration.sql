ALTER TABLE "activity_superset" ADD COLUMN "rounds" smallint;--> statement-breakpoint
ALTER TABLE "activity_superset" ADD COLUMN "duration_seconds" smallint;--> statement-breakpoint
ALTER TABLE "activity_superset" ADD CONSTRAINT "activity_superset_rounds_in_range" CHECK ("activity_superset"."rounds" between 1 and 20);--> statement-breakpoint
ALTER TABLE "activity_superset" ADD CONSTRAINT "activity_superset_duration_in_range" CHECK ("activity_superset"."duration_seconds" between 1 and 600);