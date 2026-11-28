CREATE TABLE "ec_experiences" (
	"id" text PRIMARY KEY NOT NULL,
	"host_id" text NOT NULL,
	"status" text NOT NULL,
	"category" text NOT NULL,
	"data" jsonb NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ec_hosts" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"rep_user_id" uuid,
	"data" jsonb NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ec_intros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" text NOT NULL,
	"from_user_id" uuid NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ec_offers" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text NOT NULL,
	"data" jsonb NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ec_rsvps" (
	"user_id" uuid NOT NULL,
	"experience_id" text NOT NULL,
	"session_id" text NOT NULL,
	"status" text NOT NULL,
	"party_size" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ec_experiences" ADD CONSTRAINT "ec_experiences_host_id_ec_hosts_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."ec_hosts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ec_hosts" ADD CONSTRAINT "ec_hosts_rep_user_id_users_id_fk" FOREIGN KEY ("rep_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ec_intros" ADD CONSTRAINT "ec_intros_offer_id_ec_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."ec_offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ec_intros" ADD CONSTRAINT "ec_intros_from_user_id_users_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ec_offers" ADD CONSTRAINT "ec_offers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ec_rsvps" ADD CONSTRAINT "ec_rsvps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ec_rsvps" ADD CONSTRAINT "ec_rsvps_experience_id_ec_experiences_id_fk" FOREIGN KEY ("experience_id") REFERENCES "public"."ec_experiences"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ec_experiences_host" ON "ec_experiences" USING btree ("host_id");--> statement-breakpoint
CREATE INDEX "ec_hosts_status" ON "ec_hosts" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ec_intros_offer" ON "ec_intros" USING btree ("offer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ec_intros_once" ON "ec_intros" USING btree ("offer_id","from_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ec_offers_user" ON "ec_offers" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ec_rsvps_unique" ON "ec_rsvps" USING btree ("user_id","experience_id","session_id");--> statement-breakpoint
CREATE INDEX "ec_rsvps_experience" ON "ec_rsvps" USING btree ("experience_id");