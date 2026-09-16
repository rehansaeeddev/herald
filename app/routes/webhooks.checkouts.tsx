import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { upsertCheckoutFromWebhook } from "../lib/orders.server";

// checkouts/create + checkouts/update → ingest for abandoned-cart recovery.
// authenticate.webhook verifies Shopify's HMAC signature for us.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic, payload } = await authenticate.webhook(request);
  console.log(`Received ${topic} webhook for ${shop}`);
  await upsertCheckoutFromWebhook(shop, payload);
  return new Response();
};
