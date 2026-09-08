import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Avatar,
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  InlineStack,
  Layout,
  Page,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { useAppToast } from "../hooks/useAppToast";

type Member = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "agent";
  status: "active" | "invited";
  conversations7d: number;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    members: [
      { id: "u1", name: "Numan Aslam", email: "numanaslam302@gmail.com", role: "owner", status: "active", conversations7d: 128 },
      { id: "u2", name: "Sana Ali", email: "sana@oveelab.com", role: "admin", status: "active", conversations7d: 74 },
      { id: "u3", name: "Rehan Saeed", email: "rehan@oveelab.com", role: "agent", status: "active", conversations7d: 41 },
      { id: "u4", name: "Ayesha Malik", email: "ayesha@oveelab.com", role: "agent", status: "invited", conversations7d: 0 },
    ] as Member[],
  };
};

export default function TeamRoute() {
  const { members } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("agent");

  const invite = () => {
    if (!inviteEmail.includes("@")) {
      toast.error("Enter a valid email.");
      return;
    }
    toast.success(`Invitation sent to ${inviteEmail}.`);
    setShowInvite(false);
    setInviteEmail("");
  };

  return (
    <Page
      title="Team"
      subtitle="Who can log into Herald and reply to customers."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: showInvite ? "Cancel" : "Invite teammate",
        onAction: () => setShowInvite((v) => !v),
      }}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Members" />
                <BlockStack gap="200">
                  {members.map((m) => (
                    <MemberRow key={m.id} member={m} />
                  ))}
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        {showInvite ? (
          <Card>
            <BlockStack gap="400">
              <SectionHeading title="Invite teammate" subtitle="They'll get an email with a sign-in link." />
              <InlineStack gap="400" wrap>
                <div style={{ minWidth: 320, flex: 1 }}>
                  <TextField
                    label="Email"
                    autoComplete="email"
                    type="email"
                    value={inviteEmail}
                    onChange={setInviteEmail}
                    placeholder="teammate@oveelab.com"
                  />
                </div>
                <div style={{ minWidth: 220 }}>
                  <Select
                    label="Role"
                    value={inviteRole}
                    onChange={setInviteRole}
                    options={[
                      { label: "Admin — can change settings", value: "admin" },
                      { label: "Agent — inbox only", value: "agent" },
                    ]}
                  />
                </div>
              </InlineStack>
              <InlineStack align="end" gap="200">
                <Button onClick={() => setShowInvite(false)}>Cancel</Button>
                <Button variant="primary" onClick={invite}>
                  Send invite
                </Button>
              </InlineStack>
            </BlockStack>
          </Card>
        ) : null}
      </BlockStack>
    </Page>
  );
}

function MemberRow({ member }: { member: Member }) {
  const toast = useAppToast();
  return (
    <Box
      background="bg-surface"
      borderColor="border"
      borderWidth="025"
      borderRadius="300"
      padding="400"
    >
      <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
        <InlineStack gap="300" blockAlign="center">
          <Avatar customer name={member.name} size="md" />
          <BlockStack gap="050">
            <InlineStack gap="200" blockAlign="center">
              <Text as="span" variant="bodyMd" fontWeight="semibold">
                {member.name}
              </Text>
              <Badge tone={member.role === "owner" ? "info" : undefined}>{member.role}</Badge>
              {member.status === "invited" ? <Badge tone="attention">Invited</Badge> : null}
            </InlineStack>
            <Text as="span" tone="subdued" variant="bodySm">
              {member.email} · {member.conversations7d} conversations last 7d
            </Text>
          </BlockStack>
        </InlineStack>
        <InlineStack gap="150">
          <Button
            disabled={member.role === "owner"}
            onClick={() => toast.success(`Role changed for ${member.name}.`)}
          >
            Change role
          </Button>
          <Button
            disabled={member.role === "owner"}
            tone="critical"
            variant="tertiary"
            onClick={() => toast.success(`${member.name} removed.`)}
          >
            Remove
          </Button>
        </InlineStack>
      </InlineStack>
    </Box>
  );
}
