import { connection } from "next/server";

/**
 * Business details for the policy pages, read at request time so one image serves any
 * deployment. The payment gateway checks these pages (name, contact, address) during KYC.
 */
export async function legalInfo() {
  await connection();
  return {
    entity: process.env.LEGAL_ENTITY_NAME || "OwnStream",
    email: process.env.SUPPORT_EMAIL || "support@ownstream.in",
    phone: process.env.SUPPORT_PHONE || null,
    address: process.env.LEGAL_ADDRESS || null,
    grievanceOfficer: process.env.GRIEVANCE_OFFICER || null,
    jurisdiction: process.env.LEGAL_JURISDICTION || "India",
    updated: process.env.LEGAL_LAST_UPDATED || "2026-12-12",
  };
}
