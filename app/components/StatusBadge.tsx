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

const CONNECTION_TONE: Record<string, Tone> = {
  connected: "success",
  disconnected: "critical",
  pending: "attention",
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

export function ConnectionStatus({ status }: { status: string }) {
  return <Badge tone={CONNECTION_TONE[status]}>{status[0].toUpperCase() + status.slice(1)}</Badge>;
}
