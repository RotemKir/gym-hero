ALTER TABLE "activity_set" ADD COLUMN "repetitions" smallint;--> statement-breakpoint
ALTER TABLE "activity_set" ADD COLUMN "duration_seconds" smallint;--> statement-breakpoint
ALTER TABLE "activity_set" ADD COLUMN "rounds" smallint;--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_repetitions_in_range" CHECK ("activity_set"."repetitions" between 1 and 100);--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_duration_in_range" CHECK ("activity_set"."duration_seconds" between 1 and 600);--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_rounds_in_range" CHECK ("activity_set"."rounds" between 1 and 20);--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_reps_or_duration" CHECK ("activity_set"."repetitions" is null or "activity_set"."duration_seconds" is null);