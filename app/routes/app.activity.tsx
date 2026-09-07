import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  Card,
  IndexTable,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

type Tone = "success" | "info" | "attention" | "critical" | undefined;

const ROWS: {
  when: string; actor: string; event: string; object: string; result: string; tone: Tone;
}[] = [
  { when: "14:22:04",     actor: "Numan A.",  event: "Sent reply",              object: "conv_9F32",          result: "delivered",         tone: "success"  },
  { when: "14:04:11",     actor: "System",    event: "Order confirmation queued", object: "#1042",              result: "sent",              tone: "success"  },
  { when: "13:47:22",     actor: "Ari (bot)", event: "Auto-reply",              object: "conv_8AE1",          result: "handled",           tone: "info"     },
  { when: "12:04:00",     actor: "System",    event: "Shopify webhook",         object: "fulfillments/create",result: "200 · 42ms",        tone: "success"  },
  { when: "10:38:30",     actor: "System",    event: "Template approved by Meta", object: "order_confirmation_v2", result: "approved",     tone: "success"  },
  { when: "09:12:00",     actor: "Aisha S.",  event: "Enabled automation",      object: "Shipping update",    result: "ok",                tone: "success"  },
  { when: "Sep 6 · 22:11", actor: "System",   event: "Send failed",             object: "#1031",              result: "not on WhatsApp",   tone: "critical" },
  { when: "Sep 6 · 09:03", actor: "Numan A.", event: "Rotated Meta token",      object: "whatsapp_account 1", result: "encrypted at rest", tone: "success"  },
];

export default function ActivityRoute() {
  return (
    <Page
      title="Activity log"
      subtitle="Every consequential thing that happened in Herald — for audits and debugging."
      backAction={{ url: "/app/settings" }}
      secondaryActions={[{ content: "Export" }]}
    >
      <Layout>
        <Layout.Section>
          <Card padding="0">
            <IndexTable
              resourceName={{ singular: "event", plural: "events" }}
              itemCount={ROWS.length}
              selectable={false}
              headings={[
                { title: "When" },
                { title: "Actor" },
                { title: "Event" },
                { title: "Object" },
                { title: "Result" },
              ]}
            >
              {ROWS.map((r, i) => (
                <IndexTable.Row id={`${i}`} key={i} position={i}>
                  <IndexTable.Cell><Text as="span" numeric>{r.when}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span">{r.actor}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span">{r.event}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span" numeric>{r.object}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Badge tone={r.tone}>{r.result}</Badge></IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
