CREATE TABLE "payment_connections" (
	"creator_id" uuid PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"key_id" text NOT NULL,
	"key_secret_sealed" text NOT NULL,
	"webhook_secret_sealed" text NOT NULL,
	"mode" text NOT NULL,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"webhook_seen_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "tips" ADD COLUMN "gateway_account" text;--> statement-breakpoint
ALTER TABLE "payment_connections" ADD CONSTRAINT "payment_connections_creator_id_creators_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creators"("id") ON DELETE cascade ON UPDATE no action;