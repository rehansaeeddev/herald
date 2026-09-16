import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { fetchMediaBytes } from "../lib/whatsapp.server";

/**
 * Proxies an inbound WhatsApp media file to the embedded app. The browser can't
 * hit Meta's auth-gated media URL directly, and an <img src> wouldn't carry the
 * Shopify session token — so the Inbox fetches this route via App Bridge
 * (token attached), we authenticate, pull the bytes from Meta, and stream them.
 */
export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const mediaId = params.id;
  if (!mediaId) return new Response("Not found", { status: 404 });

  const media = await fetchMediaBytes(session.shop, mediaId);
  if (!media) return new Response("Media unavailable", { status: 404 });

  return new Response(media.data, {
    status: 200,
    headers: {
      "Content-Type": media.mime,
      // Media ids are immutable; let the browser cache within the session.
      "Cache-Control": "private, max-age=3600",
    },
  });
};
