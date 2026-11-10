CREATE TABLE "activity_superset" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"activity_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_set" ADD COLUMN "superset_id" uuid;--> statement-breakpoint
ALTER TABLE "activity_superset" ADD CONSTRAINT "activity_superset_activity_id_activity_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activity"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_set" ADD CONSTRAINT "activity_set_superset_id_activity_superset_id_fk" FOREIGN KEY ("superset_id") REFERENCES "public"."activity_superset"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_set_superset_id_idx" ON "activity_set" USING btree ("superset_id");