import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  ChoiceList,
  DataTable,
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
import { WhatsAppPreview } from "../components/WhatsAppPreview";
import { useAppToast } from "../hooks/useAppToast";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    campaigns: [
      ["Eid Sale · Weekend Blast", "Sent", "3,214", "72.1%", "24.2%", "$8,420"],
      ["New Arrivals · Kids Edit", "Scheduled", "—", "—", "—", "—"],
      ["VIP · Early Access", "Draft", "—", "—", "—", "—"],
      ["Winter Restock", "Sent", "1,842", "68.4%", "18.9%", "$3,110"],
    ],
    segments: [
      { label: "All opted-in customers · 4,128", value: "all" },
      { label: "VIP customers · 214", value: "vip" },
      { label: "Repeat buyers (3+) · 512", value: "repeat" },
      { label: "First-time buyers · 1,204", value: "first_time" },
      { label: "Abandoned cart last 7d · 88", value: "abandoned" },
    ],
    templates: [
      { label: "eid_sale_2026", value: "eid_sale_2026" },
      { label: "new_arrivals_kids", value: "new_arrivals_kids" },
      { label: "vip_early_access", value: "vip_early_access" },
    ],
  };
};

export default function CampaignsRoute() {
  const { campaigns, segments, templates } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [segment, setSegment] = useState("vip");
  const [template, setTemplate] = useState(templates[0].value);
  const [scheduleMode, setScheduleMode] = useState<string[]>(["now"]);
  const [scheduleAt, setScheduleAt] = useState("");

  const send = () => {
    if (!name.trim()) {
      toast.error("Give the campaign a name.");
      return;
    }
    const selectedSegment = segments.find((s) => s.value === segment)?.label ?? segment;
    toast.success(
      scheduleMode.includes("later") && scheduleAt
        ? `${name} scheduled for ${scheduleAt} to ${selectedSegment}.`
        : `${name} sent to ${selectedSegment}.`,
    );
    setShowNew(false);
    setName("");
  };

  return (
    <Page
      title="Campaigns"
      subtitle="One-off broadcasts to a segment. For repeatable sends, use Automations."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: showNew ? "Cancel" : "New campaign",
        onAction: () => setShowNew((v) => !v),
      }}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Past & upcoming" />
                <DataTable
                  columnContentTypes={["text", "text", "numeric", "numeric", "numeric", "numeric"]}
                  headings={["Campaign", "Status", "Sent", "Delivered", "Reply rate", "Revenue"]}
                  rows={campaigns}
                />
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        {showNew ? (
          <Card>
            <BlockStack gap="400">
              <SectionHeading
                title="New campaign"
                subtitle="Pick a segment, a template, when to send."
              />
              <TextField
                label="Campaign name"
                autoComplete="off"
                value={name}
                onChange={setName}
                placeholder="e.g. Black Friday · Full-price customers"
              />
              <InlineStack gap="400" wrap>
                <div style={{ minWidth: 260, flex: 1 }}>
                  <Select label="Segment" value={segment} onChange={setSegment} options={segments} />
                </div>
                <div style={{ minWidth: 260, flex: 1 }}>
                  <Select label="Template" value={template} onChange={setTemplate} options={templates} />
                </div>
              </InlineStack>
              <ChoiceList
                title="Schedule"
                choices={[
                  { label: "Send now", value: "now" },
                  { label: "Schedule for later", value: "later" },
                ]}
                selected={scheduleMode}
                onChange={setScheduleMode}
              />
              {scheduleMode.includes("later") ? (
                <TextField
                  label="Send at (local time)"
                  autoComplete="off"
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={setScheduleAt}
                />
              ) : null}
              <Box paddingBlockStart="200">
                <WhatsAppPreview
                  header="Preview"
                  messages={[
                    {
                      from: "business",
                      text: "Eid Mubarak, Ali! Enjoy 20% off your next order with code EID20. Ends Sunday.",
                      time: "Now",
                      template: true,
                    },
                  ]}
                />
              </Box>
              <InlineStack align="end" gap="200">
                <Button
                  onClick={() =>
                    toast.success("Test send delivered to your own WhatsApp.")
                  }
                >
                  Test send
                </Button>
                <Button variant="primary" onClick={send}>
                  {scheduleMode.includes("later") ? "Schedule" : "Send now"}
                </Button>
              </InlineStack>
              <Box>
                <Text as="p" tone="subdued" variant="bodySm">
                  We'll only send to contacts who have documented opt-in. Everyone else
                  is skipped silently to keep your Meta quality rating healthy.
                </Text>
              </Box>
            </BlockStack>
          </Card>
        ) : null}
      </BlockStack>
    </Page>
  );
}
