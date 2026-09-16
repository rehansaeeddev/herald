import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { upsertOrderFromWebhook } from "../lib/orders.server";

// orders/create + orders/paid + orders/updated → ingest for order updates, COD
// confirmation, and cart-recovery attribution. authenticate.webhook verifies
// Shopify's HMAC signature for us.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic, payload } = await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);
  await upsertOrderFromWebhook(shop, payload);
  return new Response();
};
