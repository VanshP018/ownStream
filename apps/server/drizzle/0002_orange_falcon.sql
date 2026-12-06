ALTER TABLE "tip_pages" ADD COLUMN "media_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "tip_pages" ADD COLUMN "media_min_amount_minor" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tips" ADD COLUMN "media" text;