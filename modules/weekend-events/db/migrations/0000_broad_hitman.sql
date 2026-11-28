CREATE TABLE "we_events" (
	"id" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"created_by" uuid,
	"data" jsonb NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "we_rsvps" (
	"user_id" uuid NOT NULL,
	"event_id" text NOT NULL,
	"occurrence" text DEFAULT '' NOT NULL,
	"status" text NOT NULL,
	"show_my_name" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "we_events" ADD CONSTRAINT "we_events_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "we_rsvps" ADD CONSTRAINT "we_rsvps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "we_rsvps" ADD CONSTRAINT "we_rsvps_event_id_we_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."we_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "we_events_starts" ON "we_events" USING btree ("starts_at");--> statement-breakpoint
CREATE INDEX "we_events_status" ON "we_events" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "we_rsvps_unique" ON "we_rsvps" USING btree ("user_id","event_id","occurrence");--> statement-breakpoint
CREATE INDEX "we_rsvps_event" ON "we_rsvps" USING btree ("event_id");