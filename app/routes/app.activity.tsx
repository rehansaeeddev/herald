import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Card,
  ChoiceList,
  InlineStack,
  Layout,
  Page,
  Text,
  TextField,
} from "@shopify/polaris";
import { useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { useAppToast } from "../hooks/useAppToast";

type Category = "send" | "reply" | "template" | "webhook" | "system";

type Event = {
  id: string;
  at: string;
  category: Category;
  tone: "success" | "info" | "attention" | "critical";
  text: string;
  meta?: string;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    events: [
      { id: "e1", at: "2m ago", category: "send", tone: "success", text: "Order confirmation sent to Ali Ahmed for #1042", meta: "template=order_confirmation_v2" },
      { id: "e2", at: "7m ago", category: "reply", tone: "info", text: "Sarah Khan replied — moved to Inbox", meta: "assigned=unassigned" },
      { id: "e3", at: "12m ago", category: "webhook", tone: "success", text: "Meta webhook delivered · messages event · 142ms", meta: "phone_number_id=1288672921002961" },
      { id: "e4", at: "18m ago", category: "send", tone: "success", text: "Shipping update sent for #1039 · delivered" },
      { id: "e5", at: "1h ago", category: "template", tone: "attention", text: "Template order_confirmation_v2 approved by Meta" },
      { id: "e6", at: "2h ago", category: "send", tone: "critical", text: "Send failed for #1031 · number not on WhatsApp", meta: "error=recipient_not_valid" },
      { id: "e7", at: "3h ago", category: "send", tone: "success", text: "Abandoned cart · Hour 1 triggered 6 times" },
      { id: "e8", at: "5h ago", category: "system", tone: "info", text: "Access token rotated by Numan" },
      { id: "e9", at: "1d ago", category: "template", tone: "critical", text: "Template promo_spring rejected · violates Commerce Policy", meta: "reason=repeated_content" },
      { id: "e10", at: "2d ago", category: "webhook", tone: "attention", text: "Webhook retry #3 succeeded after 2 failures" },
    ] as Event[],
  };
};

export default function ActivityRoute() {
  const { events } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<string[]>(["send", "reply", "template", "webhook", "system"]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (!categories.includes(e.category)) return false;
      if (!q) return true;
      return e.text.toLowerCase().includes(q) || (e.meta ?? "").toLowerCase().includes(q);
    });
  }, [events, categories, query]);

  return (
    <Page
      title="Activity"
      subtitle="Every send, reply and system event Herald has recorded."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: "Export",
        onAction: () => toast.success("Export queued — delivered by email."),
      }}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Filters" />
                <TextField
                  label="Search"
                  autoComplete="off"
                  value={query}
                  onChange={setQuery}
                  placeholder="e.g. order, template name"
                  clearButton
                  onClearButtonClick={() => setQuery("")}
                />
                <ChoiceList
                  allowMultiple
                  title="Category"
                  choices={[
                    { label: "Sends", value: "send" },
                    { label: "Replies", value: "reply" },
                    { label: "Templates", value: "template" },
                    { label: "Webhooks", value: "webhook" },
                    { label: "System", value: "system" },
                  ]}
                  selected={categories}
                  onChange={setCategories}
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading title={`Events · ${filtered.length}`} />
                <BlockStack gap="300">
                  {filtered.map((e) => (
                    <InlineStack key={e.id} align="space-between" blockAlign="start" gap="300">
                      <InlineStack gap="200" blockAlign="start">
                        <Badge tone={e.tone}>{e.category}</Badge>
                        <BlockStack gap="050">
                          <Text as="span" variant="bodyMd">{e.text}</Text>
                          {e.meta ? (
                            <Text as="span" tone="subdued" variant="bodySm">{e.meta}</Text>
                          ) : null}
                        </BlockStack>
                      </InlineStack>
                      <Text as="span" tone="subdued" variant="bodySm">{e.at}</Text>
                    </InlineStack>
                  ))}
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
