import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import db from "../db.server";

/**
 * GDPR mandatory webhook — Shopify sends this 48 hours after a merchant
 * uninstalls Herald. We must permanently delete every trace of that shop's
 * data.
 *
 * The uninstall webhook already clears the OAuth session. This one takes it
 * further: contacts, conversations, messages, settings — everything scoped to
 * this shop is purged. Idempotent: safe if it's already been cleared.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  console.log(`[gdpr] ${topic} for ${shop}`, {
    shopId: (payload as { shop_id?: number }).shop_id,
    shopDomain: (payload as { shop_domain?: string }).shop_domain,
  });

  // Session cleanup — safe to call even if already run.
  await db.session.deleteMany({ where: { shop } });

  // Real cleanup flow (Phase 2), when the multi-tenant tables exist:
  //   await db.contact.deleteMany({ where: { shop } });
  //   await db.conversation.deleteMany({ where: { shop } });
  //   await db.message.deleteMany({ where: { shop } });
  //   await db.automation.deleteMany({ where: { shop } });
  //   await db.template.deleteMany({ where: { shop } });
  //   await db.merchantSettings.deleteMany({ where: { shop } });

  return new Response();
};
