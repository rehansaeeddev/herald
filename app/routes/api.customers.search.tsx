import type { LoaderFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";

/**
 * Searches Shopify customers for the Inbox "New conversation" picker. Returns
 * only customers who have a phone number (you can't WhatsApp without one).
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (!q) return { customers: [] };

  let response;
  try {
    response = await admin.graphql(
      `#graphql
      query SearchCustomers($query: String!) {
        customers(first: 15, query: $query) {
          edges {
            node {
              id
              firstName
              lastName
              phone
              numberOfOrders
            }
          }
        }
      }`,
      { variables: { query: q } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Customer search failed.";
    const protectedData = /Customer object|protected|not approved/i.test(message);
    return {
      customers: [],
      error: protectedData
        ? "Customer search needs Protected Customer Data Access (Partner Dashboard → API access). Use manual entry below for now."
        : message,
    };
  }

  const body = (await response.json()) as {
    data?: {
      customers?: {
        edges?: Array<{
          node: {
            id: string;
            firstName?: string | null;
            lastName?: string | null;
            phone?: string | null;
            numberOfOrders?: string | null;
          };
        }>;
      };
    };
  };

  const customers = (body.data?.customers?.edges ?? [])
    .map((e) => e.node)
    .filter((n) => Boolean(n.phone))
    .map((n) => ({
      id: n.id,
      name: [n.firstName, n.lastName].filter(Boolean).join(" ") || "Customer",
      phone: n.phone as string,
      email: null as string | null,
      ordersCount: Number(n.numberOfOrders ?? 0),
    }));

  return { customers };
};
