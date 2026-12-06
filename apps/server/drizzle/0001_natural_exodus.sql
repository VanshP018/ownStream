CREATE TYPE "public"."tip_settlement" AS ENUM('auto', 'held', 'released');--> statement-breakpoint
CREATE TYPE "public"."withdrawal_status" AS ENUM('processing', 'paid', 'failed');--> statement-breakpoint
CREATE TABLE "withdrawals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"creator_id" uuid NOT NULL,
	"amount_minor" integer NOT NULL,
	"tip_count" integer NOT NULL,
	"status" "withdrawal_status" DEFAULT 'processing' NOT NULL,
	"bank_last4" text,
	"failure_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "payout_accounts" ADD COLUMN "bank_last4" text;--> statement-breakpoint
ALTER TABLE "payout_accounts" ADD COLUMN "bank_ifsc" text;--> statement-breakpoint
ALTER TABLE "payout_accounts" ADD COLUMN "beneficiary_name" text;--> statement-breakpoint
ALTER TABLE "payout_accounts" ADD COLUMN "bank_status" text;--> statement-breakpoint
ALTER TABLE "payout_accounts" ADD COLUMN "product_config_id" text;--> statement-breakpoint
ALTER TABLE "tips" ADD COLUMN "gateway_transfer_id" text;--> statement-breakpoint
ALTER TABLE "tips" ADD COLUMN "settlement" "tip_settlement" DEFAULT 'auto' NOT NULL;--> statement-breakpoint
ALTER TABLE "tips" ADD COLUMN "withdrawal_id" uuid;--> statement-breakpoint
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_creator_id_creators_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creators"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "withdrawals_creator_idx" ON "withdrawals" USING btree ("creator_id","created_at");--> statement-breakpoint
CREATE INDEX "withdrawals_status_idx" ON "withdrawals" USING btree ("status");--> statement-breakpoint
ALTER TABLE "tips" ADD CONSTRAINT "tips_withdrawal_id_withdrawals_id_fk" FOREIGN KEY ("withdrawal_id") REFERENCES "public"."withdrawals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tips_creator_settlement_idx" ON "tips" USING btree ("creator_id","settlement");--> statement-breakpoint
CREATE INDEX "tips_withdrawal_idx" ON "tips" USING btree ("withdrawal_id");