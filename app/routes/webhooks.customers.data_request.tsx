import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";

/**
 * GDPR mandatory webhook — Shopify sends this when a merchant customer asks
 * to receive a copy of the personal data your app has collected about them.
 *
 * We must respond 200 within 5 seconds or Shopify's compliance check flags
 * the app. Actual data export lands with Herald's multi-tenant data model in
 * Phase 2 — for now we log the request so it's visible in audit trails.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  console.log(`[gdpr] ${topic} for ${shop}`, {
    customer: (payload as { customer?: { id?: number; email?: string } }).customer,
    ordersRequested:
      (payload as { orders_requested?: number[] }).orders_requested ?? [],
    dataRequestId: (payload as { data_request?: { id?: number } }).data_request?.id,
  });

  // Real export flow (Phase 2):
  // 1. Look up every conversation, message, and contact record for this customer.
  // 2. Package as JSON + attachments.
  // 3. Email the download link to the shop owner's Shopify email.

  return new Response();
};
