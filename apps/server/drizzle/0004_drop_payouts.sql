ALTER TABLE "tips" DROP CONSTRAINT IF EXISTS "tips_withdrawal_id_withdrawals_id_fk";--> statement-breakpoint
DROP TABLE "payout_accounts" CASCADE;--> statement-breakpoint
DROP TABLE "withdrawals" CASCADE;--> statement-breakpoint
DROP INDEX IF EXISTS "tips_creator_settlement_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "tips_withdrawal_idx";--> statement-breakpoint
ALTER TABLE "tips" DROP COLUMN "gateway_transfer_id";--> statement-breakpoint
ALTER TABLE "tips" DROP COLUMN "settlement";--> statement-breakpoint
ALTER TABLE "tips" DROP COLUMN "withdrawal_id";--> statement-breakpoint
DROP TYPE "public"."payout_status";--> statement-breakpoint
DROP TYPE "public"."tip_settlement";--> statement-breakpoint
DROP TYPE "public"."withdrawal_status";
