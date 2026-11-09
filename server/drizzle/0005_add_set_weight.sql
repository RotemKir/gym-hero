ALTER TABLE "activity_set" ADD COLUMN "weight_kg" numeric(4, 1);--> statement-breakpoint
ALTER TABLE "activity_set" ADD COLUMN "weight_count" smallint;--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_weight_in_range" CHECK ("activity_set"."weight_kg" between 3 and 100 and "activity_set"."weight_kg" * 2 = round("activity_set"."weight_kg" * 2));--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_weight_count_in_range" CHECK ("activity_set"."weight_count" between 1 and 2);--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_weight_with_count" CHECK (("activity_set"."weight_kg" is null) = ("activity_set"."weight_count" is null));