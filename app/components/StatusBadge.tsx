import { Badge } from "@shopify/polaris";

type Tone = "info" | "success" | "warning" | "critical" | "attention" | undefined;

const AUTOMATION_TONE: Record<string, Tone> = {
  active: "success",
  paused: undefined,
  draft: "info",
  error: "critical",
};

const MESSAGE_TONE: Record<string, Tone> = {
  sent: "info",
  delivered: "success",
  read: "success",
  failed: "critical",
  pending: "attention",
};

const TEMPLATE_TONE: Record<string, Tone> = {
  approved: "success",
  pending: "attention",
  rejected: "critical",
  paused: "warning",
};

export function AutomationStatus({ status }: { status: string }) {
  return <Badge tone={AUTOMATION_TONE[status]}>{status[0].toUpperCase() + status.slice(1)}</Badge>;
}

export function MessageStatus({ status }: { status: string }) {
  return <Badge tone={MESSAGE_TONE[status]}>{status[0].toUpperCase() + status.slice(1)}</Badge>;
}

export function TemplateStatus({ status }: { status: string }) {
  return <Badge tone={TEMPLATE_TONE[status]}>{status[0].toUpperCase() + status.slice(1)}</Badge>;
}

// Connection state without a colour fill: the `progress` prop renders a small
// neutral dot inside a default (outlined, not filled) badge, so connected /
// pending / disconnected stay distinguishable without a green/red pill.
const CONNECTION_PROGRESS: Record<string, "complete" | "partiallyComplete" | "incomplete"> = {
  connected: "complete",
  pending: "partiallyComplete",
  disconnected: "incomplete",
};

export function ConnectionStatus({ status }: { status: string }) {
  return (
    <Badge progress={CONNECTION_PROGRESS[status] ?? "incomplete"}>
      {status[0].toUpperCase() + status.slice(1)}
    </Badge>
  );
}
