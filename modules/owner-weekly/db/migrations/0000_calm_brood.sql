CREATE TABLE "ow_checkins" (
	"id" text PRIMARY KEY NOT NULL,
	"business_id" text NOT NULL,
	"week_of" text NOT NULL,
	"created_by" uuid,
	"data" jsonb NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "ow_checkins" ADD CONSTRAINT "ow_checkins_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ow_checkins" ADD CONSTRAINT "ow_checkins_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ow_checkins_business" ON "ow_checkins" USING btree ("business_id","week_of");