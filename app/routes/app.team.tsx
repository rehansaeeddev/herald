import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Avatar,
  Badge,
  Button,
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

const TEAM = [
  { id: "1", name: "Numan Aslam",     role: "Owner",  access: "Everything",                     last: "Now",       you: true,  invited: false },
  { id: "2", name: "Aisha Siddiqui",  role: "Admin",  access: "Inbox, Automations, Templates",  last: "14 min ago", you: false, invited: false },
  { id: "3", name: "Carlos Ruiz",     role: "Agent",  access: "Inbox only",                     last: "2h ago",    you: false, invited: false },
  { id: "4", name: "Ravi Mehta",      role: "Agent",  access: "Inbox only",                     last: "—",         you: false, invited: true },
];

export default function TeamRoute() {
  return (
    <Page
      title="Team & Roles"
      subtitle="Who can log in, and what they can do."
      backAction={{ url: "/app/settings" }}
      primaryAction={{ content: "Invite teammate" }}
    >
      <Layout>
        <Layout.Section>
          <Card padding="0">
            <IndexTable
              resourceName={{ singular: "member", plural: "members" }}
              itemCount={TEAM.length}
              selectable={false}
              headings={[
                { title: "Member" },
                { title: "Role" },
                { title: "Access" },
                { title: "Last active" },
                { title: "" },
              ]}
            >
              {TEAM.map((m, i) => (
                <IndexTable.Row id={m.id} key={m.id} position={i}>
                  <IndexTable.Cell>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Avatar customer name={m.name} size="sm" />
                      <Text as="span" fontWeight="semibold">{m.name}</Text>
                      {m.you ? <Badge>You</Badge> : null}
                      {m.invited ? <Badge tone="attention">Invited</Badge> : null}
                    </div>
                  </IndexTable.Cell>
                  <IndexTable.Cell><Text as="span">{m.role}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span" tone="subdued">{m.access}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span" tone="subdued">{m.last}</Text></IndexTable.Cell>
                  <IndexTable.Cell>
                    {m.you ? null : m.invited ? <Button size="slim">Resend</Button> : <Button size="slim">Manage</Button>}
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
