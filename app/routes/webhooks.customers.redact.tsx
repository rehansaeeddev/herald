import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";

/**
 * GDPR mandatory webhook — Shopify sends this 10 days after a customer asks
 * a merchant to delete their personal data. Herald must permanently remove
 * every record tied to that customer.
 *
 * Deletion must be idempotent — Shopify may re-send the webhook if it doesn't
 * see a 200 in time. Real deletion runs in Phase 2 against the multi-tenant
 * data model; today we log the request for audit.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  const customer = (payload as { customer?: { id?: number; email?: string; phone?: string } })
    .customer;

  console.log(`[gdpr] ${topic} for ${shop}`, {
    customerId: customer?.id,
    email: customer?.email,
    phone: customer?.phone,
    ordersToRedact:
      (payload as { orders_to_redact?: number[] }).orders_to_redact ?? [],
  });

  // Real deletion flow (Phase 2):
  // 1. Delete matching Contact rows for this shop + customer phone/email.
  // 2. Redact message bodies while keeping metadata (opt-in status, aggregates)
  //    where lawful basis persists.
  // 3. Write a redaction receipt to the audit log.

  return new Response();
};
