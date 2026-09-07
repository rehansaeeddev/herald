import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  InlineStack,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

type Status = "approved" | "pending" | "rejected";

const TEMPLATES: {
  name: string; status: Status; category: string; lang: string; when: string; body: string; reason?: string;
}[] = [
  {
    name: "order_confirmation_v2",
    status: "approved",
    category: "TRANSACTIONAL",
    lang: "en",
    when: "Approved 3d ago",
    body: "🎉 Hi {{1}}, thanks for your order at {{2}}! Order {{3}} for {{4}} is confirmed. We'll send tracking shortly.",
  },
  {
    name: "shipping_update_v1",
    status: "approved",
    category: "TRANSACTIONAL",
    lang: "en",
    when: "Approved 12d ago",
    body: "📦 Your order {{1}} is on its way! Track it here: {{2}}. Estimated delivery: {{3}}.",
  },
  {
    name: "abandoned_cart_h1",
    status: "pending",
    category: "MARKETING",
    lang: "en",
    when: "Submitted 6h ago",
    body: "Hey {{1}}, we noticed you left something in your cart at {{2}}. Ready to grab it? {{3}}",
  },
  {
    name: "confirmacion_pedido_es",
    status: "approved",
    category: "TRANSACTIONAL",
    lang: "es-MX",
    when: "Approved 21d ago",
    body: "🎉 Hola {{1}}, ¡gracias por tu pedido en {{2}}! Tu pedido {{3}} por {{4}} está confirmado.",
  },
  {
    name: "review_request_v1",
    status: "rejected",
    category: "MARKETING",
    lang: "en",
    when: "Rejected 2d ago",
    body: "Hi {{1}}, how did you like your {{2}}? Leave a review for 10% off: {{3}}",
    reason: "Incentive language not allowed in marketing category.",
  },
];

const statusBadge = (s: Status) =>
  s === "approved" ? <Badge tone="success">Approved</Badge> :
  s === "pending"  ? <Badge tone="attention">Pending</Badge> :
                     <Badge tone="critical">Rejected</Badge>;

export default function TemplatesRoute() {
  const counts = {
    all: TEMPLATES.length,
    approved: TEMPLATES.filter((t) => t.status === "approved").length,
    pending: TEMPLATES.filter((t) => t.status === "pending").length,
    rejected: TEMPLATES.filter((t) => t.status === "rejected").length,
  };
  return (
    <Page
      title="Templates"
      subtitle="Meta-approved message templates. Business-initiated messages must use one."
      primaryAction={{ content: "New template" }}
      secondaryActions={[{ content: "Sync with Meta" }]}
    >
      <Layout>
        <Layout.Section>
          <InlineStack gap="200" wrap>
            <Badge>{`All · ${counts.all}`}</Badge>
            <Badge tone="success">{`Approved · ${counts.approved}`}</Badge>
            <Badge tone="attention">{`Pending · ${counts.pending}`}</Badge>
            <Badge tone="critical">{`Rejected · ${counts.rejected}`}</Badge>
          </InlineStack>
        </Layout.Section>

        {TEMPLATES.map((t) => (
          <Layout.Section key={t.name}>
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between" blockAlign="center">
                  <InlineStack gap="200" blockAlign="center">
                    <Text as="h3" variant="headingMd">{t.name}</Text>
                    {statusBadge(t.status)}
                  </InlineStack>
                  <InlineStack gap="200">
                    <Button size="slim">Edit</Button>
                    {t.status === "rejected" ? (
                      <Button size="slim" variant="primary">Resubmit</Button>
                    ) : null}
                  </InlineStack>
                </InlineStack>

                <Box
                  background="bg-surface-secondary"
                  padding="400"
                  borderRadius="200"
                  borderColor="border"
                  borderWidth="025"
                >
                  <Text as="p">{t.body}</Text>
                </Box>

                <InlineStack gap="300">
                  <Text as="span" tone="subdued" variant="bodySm">
                    {t.category} · {t.lang} · {t.when}
                  </Text>
                  {t.reason ? (
                    <Text as="span" tone="critical" variant="bodySm">
                      Reason: {t.reason}
                    </Text>
                  ) : null}
                </InlineStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        ))}
      </Layout>
    </Page>
  );
}
