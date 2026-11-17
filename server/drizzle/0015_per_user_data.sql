-- Existing rows have no owner. UC-14 deletes them instead of assigning a default user.
-- Sets and supersets follow through their cascade. Exercises and users are kept.
DELETE FROM "activity";--> statement-breakpoint
DELETE FROM "sync_run";--> statement-breakpoint
ALTER TABLE "activity" DROP CONSTRAINT "activity_garmin_id_unique";--> statement-breakpoint
DROP INDEX "activity_start_local_idx";--> statement-breakpoint
DROP INDEX "sync_run_started_at_idx";--> statement-breakpoint
ALTER TABLE "activity" ADD COLUMN "user_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "sync_run" ADD COLUMN "user_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "activity" ADD CONSTRAINT "activity_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_run" ADD CONSTRAINT "sync_run_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_user_start_local_idx" ON "activity" USING btree ("user_id","start_local");--> statement-breakpoint
CREATE INDEX "sync_run_user_started_at_idx" ON "sync_run" USING btree ("user_id","started_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "activity" ADD CONSTRAINT "activity_user_garmin_id_unique" UNIQUE("user_id","garmin_id");