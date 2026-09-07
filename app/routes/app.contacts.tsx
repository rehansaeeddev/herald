import type { LoaderFunctionArgs } from "@remix-run/node";
import { Link } from "@remix-run/react";
import {
  Avatar,
  Badge,
  BlockStack,
  Card,
  Filters,
  IndexTable,
  Layout,
  Page,
  Text,
  useIndexResourceState,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

const CONTACTS = [
  { id: "1", name: "Maria López",     phone: "+52 55 8234 4712", orders: 7, spend: "$412.60", optIn: "marketing",     last: "2m ago",  tags: ["VIP", "MX"] },
  { id: "2", name: "Ahmed Khan",      phone: "+92 300 4472 118", orders: 3, spend: "$168.00", optIn: "marketing",     last: "7m ago",  tags: ["PK"] },
  { id: "3", name: "Sofia Ramírez",   phone: "+54 11 6772 9014", orders: 2, spend: "$88.90",  optIn: "transactional", last: "13:12",   tags: ["AR"] },
  { id: "4", name: "Rahul Patel",     phone: "+91 98214 33018",  orders: 5, spend: "$284.10", optIn: "pending",       last: "12:04",   tags: ["IN"] },
  { id: "5", name: "Layla Mansour",   phone: "+971 50 442 8817", orders: 4, spend: "$319.00", optIn: "marketing",     last: "10:38",   tags: ["AE", "Repeat"] },
  { id: "6", name: "Jorge Díaz",      phone: "+52 33 1129 0044", orders: 1, spend: "$34.00",  optIn: "blocked",       last: "Wed",     tags: ["MX"] },
  { id: "7", name: "Fatima Siddiqui", phone: "+92 321 7822 601", orders: 0, spend: "$0.00",   optIn: "none",          last: "Tue",     tags: ["PK", "Lead"] },
  { id: "8", name: "David Chen",      phone: "+65 8123 4567",    orders: 12, spend: "$1,240", optIn: "marketing",     last: "Mon",     tags: ["SG", "VIP"] },
];

const optInBadge = (o: string) => {
  if (o === "marketing")     return <Badge tone="success">Marketing</Badge>;
  if (o === "transactional") return <Badge tone="info">Transactional</Badge>;
  if (o === "pending")       return <Badge tone="attention">Pending</Badge>;
  if (o === "blocked")       return <Badge tone="critical">Blocked</Badge>;
  return <Badge>Not opted-in</Badge>;
};

export default function ContactsRoute() {
  const [query, setQuery] = useState("");
  const rs = useIndexResourceState(CONTACTS);

  return (
    <Page
      title="Contacts"
      subtitle="Every customer we've messaged — opt-in state, orders and activity."
      primaryAction={{ content: "Add contact" }}
      secondaryActions={[
        { content: "Import CSV" },
        { content: "Segments", url: "/app/segments" },
      ]}
    >
      <Layout>
        <Layout.Section>
          <Card padding="0">
            <IndexTable
              resourceName={{ singular: "contact", plural: "contacts" }}
              itemCount={CONTACTS.length}
              selectedItemsCount={rs.allResourcesSelected ? "All" : rs.selectedResources.length}
              onSelectionChange={rs.handleSelectionChange}
              headings={[
                { title: "Contact" },
                { title: "Phone" },
                { title: "Orders" },
                { title: "Spend" },
                { title: "Opt-in" },
                { title: "Last activity" },
                { title: "Tags" },
              ]}
            >
              {CONTACTS.map((c, i) => (
                <IndexTable.Row
                  id={c.id}
                  key={c.id}
                  position={i}
                  selected={rs.selectedResources.includes(c.id)}
                >
                  <IndexTable.Cell>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Avatar customer name={c.name} size="sm" />
                      <Text as="span" fontWeight="semibold">{c.name}</Text>
                    </div>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" numeric>{c.phone}</Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" numeric>{c.orders}</Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" numeric fontWeight="semibold">{c.spend}</Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>{optInBadge(c.optIn)}</IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" tone="subdued">{c.last}</Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {c.tags.map((t) => <Badge key={t}>{t}</Badge>)}
                    </div>
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
