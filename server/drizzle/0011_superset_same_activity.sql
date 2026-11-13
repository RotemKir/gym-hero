ALTER TABLE "activity_superset" ADD CONSTRAINT "activity_superset_id_activity_unique" UNIQUE("id","activity_id");--> statement-breakpoint
ALTER TABLE "activity_set" DROP CONSTRAINT "activity_set_superset_id_activity_superset_id_fk";--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_superset_activity_fk" FOREIGN KEY ("superset_id","activity_id") REFERENCES "public"."activity_superset"("id","activity_id") ON DELETE set null ("superset_id") ON UPDATE no action;
