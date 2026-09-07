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

type Status = "complete" | "scheduled" | "draft" | "sending";

const CAMPAIGNS: {
  name: string; when: string; audience: string; template: string; status: Status;
  sent: string; read: string; replied: string; revenue: string;
}[] = [
  { name: "Eid promo · 20% off",       when: "Sent Sep 5, 09:00 GST", audience: "GCC · opted-in",  template: "promo_eid_v1",    status: "complete",  sent: "1,240", read: "1,022", replied: "218", revenue: "$3,412" },
  { name: "Back-in-stock · Ivory linen", when: "Sent Sep 3, 11:00 CST", audience: "Waitlist · ivory", template: "bis_generic_v2",  status: "complete",  sent: "312",   read: "261",   replied: "44",  revenue: "$680" },
  { name: "New drop · fall lookbook",  when: "Scheduled Sep 10, 10:00", audience: "VIP",            template: "newdrop_fall_v1", status: "scheduled", sent: "—",     read: "—",     replied: "—",   revenue: "—" },
  { name: "Winback · lapsed 60d",      when: "Draft",                   audience: "Lapsed > 60d",   template: "winback_v1",      status: "draft",     sent: "—",     read: "—",     replied: "—",   revenue: "—" },
];

const statusBadge = (s: Status) =>
  s === "complete"  ? <Badge tone="success">Complete</Badge> :
  s === "scheduled" ? <Badge tone="attention">Scheduled</Badge> :
  s === "sending"   ? <Badge tone="info">Sending</Badge> :
                      <Badge>Draft</Badge>;

export default function CampaignsRoute() {
  return (
    <Page
      title="Campaigns"
      subtitle="One-off broadcasts to opted-in customers or a segment. Opt-in enforced."
      primaryAction={{ content: "New campaign" }}
    >
      <Layout>
        <Layout.Section>
          <Card padding="0">
            <IndexTable
              resourceName={{ singular: "campaign", plural: "campaigns" }}
              itemCount={CAMPAIGNS.length}
              selectable={false}
              headings={[
                { title: "Campaign" },
                { title: "Audience" },
                { title: "Template" },
                { title: "Status" },
                { title: "Sent" },
                { title: "Read" },
                { title: "Replied" },
                { title: "Revenue" },
              ]}
            >
              {CAMPAIGNS.map((c, i) => (
                <IndexTable.Row id={c.name} key={c.name} position={i}>
                  <IndexTable.Cell>
                    <div>
                      <Text as="span" fontWeight="semibold">{c.name}</Text>
                      <div>
                        <Text as="span" tone="subdued" variant="bodySm">{c.when}</Text>
                      </div>
                    </div>
                  </IndexTable.Cell>
                  <IndexTable.Cell><Badge>{c.audience}</Badge></IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" numeric>{c.template}</Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>{statusBadge(c.status)}</IndexTable.Cell>
                  <IndexTable.Cell><Text as="span" numeric>{c.sent}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span" numeric>{c.read}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span" numeric>{c.replied}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span" numeric fontWeight="semibold">{c.revenue}</Text></IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
