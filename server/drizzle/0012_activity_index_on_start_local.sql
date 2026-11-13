DROP INDEX "activity_start_at_idx";--> statement-breakpoint
CREATE INDEX "activity_start_local_idx" ON "activity" USING btree ("start_local");