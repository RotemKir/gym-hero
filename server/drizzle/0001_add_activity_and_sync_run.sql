CREATE TABLE "activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"garmin_id" bigint NOT NULL,
	"type" text NOT NULL,
	"name" text NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"start_local" timestamp NOT NULL,
	"duration_s" integer NOT NULL,
	"calories" integer,
	"active_calories" integer,
	"avg_hr" integer,
	"max_hr" integer,
	"hr_zone_1_s" integer,
	"hr_zone_2_s" integer,
	"hr_zone_3_s" integer,
	"hr_zone_4_s" integer,
	"hr_zone_5_s" integer,
	"aerobic_effect" numeric(2, 1),
	"anaerobic_effect" numeric(2, 1),
	"sweat_loss_ml" integer,
	"body_battery_change" integer,
	"raw_json" jsonb NOT NULL,
	CONSTRAINT "activity_garmin_id_unique" UNIQUE("garmin_id"),
	CONSTRAINT "activity_raw_json_is_object" CHECK (jsonb_typeof("activity"."raw_json") = 'object'),
	CONSTRAINT "activity_duration_non_negative" CHECK ("activity"."duration_s" >= 0),
	CONSTRAINT "activity_hr_zones_non_negative" CHECK (coalesce("activity"."hr_zone_1_s", 0) >= 0 and coalesce("activity"."hr_zone_2_s", 0) >= 0 and coalesce("activity"."hr_zone_3_s", 0) >= 0 and coalesce("activity"."hr_zone_4_s", 0) >= 0 and coalesce("activity"."hr_zone_5_s", 0) >= 0),
	CONSTRAINT "activity_effects_in_range" CHECK (coalesce("activity"."aerobic_effect", 0) between 0 and 5 and coalesce("activity"."anaerobic_effect", 0) between 0 and 5),
	CONSTRAINT "activity_non_negative_amounts" CHECK (coalesce("activity"."calories", 0) >= 0 and coalesce("activity"."active_calories", 0) >= 0 and coalesce("activity"."sweat_loss_ml", 0) >= 0)
);
--> statement-breakpoint
CREATE TABLE "sync_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone NOT NULL,
	"is_success" boolean NOT NULL,
	"error" text,
	"new_count" integer DEFAULT 0 NOT NULL,
	"updated_count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "sync_run_finished_after_started" CHECK ("sync_run"."finished_at" >= "sync_run"."started_at"),
	CONSTRAINT "sync_run_counts_non_negative" CHECK ("sync_run"."new_count" >= 0 and "sync_run"."updated_count" >= 0),
	CONSTRAINT "sync_run_error_matches_result" CHECK (("sync_run"."is_success" and "sync_run"."error" is null) or (not "sync_run"."is_success" and "sync_run"."error" is not null))
);
--> statement-breakpoint
CREATE INDEX "activity_start_at_idx" ON "activity" USING btree ("start_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "sync_run_started_at_idx" ON "sync_run" USING btree ("started_at" DESC NULLS LAST);