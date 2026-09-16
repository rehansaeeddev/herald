import db from "../db.server";
import { decryptSecret } from "./crypto.server";
import type { Template as DbTemplate } from "@prisma/client";
import {
  extractVariables,
  sampleValueFor,
  type Template,
  type TemplateStatus,
  type TemplateCategory,
  type TemplateButton,
  type TemplateSendSpec,
  type ButtonType,
} from "./templates.data";

/**
 * Live template access against the WhatsApp Cloud API.
 *
 * Meta's message-template model differs from our fixtures in two ways the
 * mapper below normalises:
 *  - variables are POSITIONAL ({{1}}, {{2}}) not named, and their example
 *    values come from components[BODY].example.body_text.
 *  - status/category are UPPER_SNAKE (APPROVED / MARKETING / …).
 *
 * Everything degrades gracefully: with no connection (or an expired token) the
 * fetch returns ok:false and the routes fall back to the sample fixtures.
 */

const GRAPH_VERSION = "v23.0";

/** WABA id + token for template management (dev override, else stored conn). */
export async function getTemplateCredentials(
  shop: string,
): Promise<{ wabaId: string; token: string } | null> {
  const devToken = process.env.WHATSAPP_DEV_TOKEN;
  const devWaba = process.env.WHATSAPP_DEV_WABA_ID;
  if (devToken && devWaba) return { wabaId: devWaba, token: devToken };

  const c = await db.whatsAppConnection.findUnique({ where: { shop } });
  if (!c?.wabaId || !c.accessTokenEncrypted) return null;
  return { wabaId: c.wabaId, token: decryptSecret(c.accessTokenEncrypted) };
}

// ---- Meta API response shapes (only the fields we use) --------------------

type MetaButton = {
  type: string; // URL | QUICK_REPLY | PHONE_NUMBER | COPY_CODE
  text: string;
  url?: string;
  phone_number?: string;
  example?: string[];
};

type MetaComponent = {
  type: string; // HEADER | BODY | FOOTER | BUTTONS
  format?: string; // TEXT | IMAGE | ...
  text?: string;
  buttons?: MetaButton[];
  example?: { body_text?: string[][]; header_text?: string[] };
};

type MetaTemplate = {
  id: string;
  name: string;
  language: string;
  status: string; // APPROVED | PENDING | REJECTED | ...
  category: string; // MARKETING | UTILITY | AUTHENTICATION
  components?: MetaComponent[];
};

// ---- Mapping to our Template shape ----------------------------------------

function mapStatus(s: string): TemplateStatus {
  switch (s.toUpperCase()) {
    case "APPROVED":
      return "approved";
    case "PENDING":
    case "IN_APPEAL":
    case "PENDING_DELETION":
      return "in_review";
    case "REJECTED":
      return "rejected";
    default:
      return "draft"; // DISABLED / PAUSED / DRAFT / unknown
  }
}

function mapCategory(c: string): TemplateCategory {
  switch (c.toUpperCase()) {
    case "UTILITY":
      return "Utility";
    case "AUTHENTICATION":
      return "Authentication";
    default:
      return "Marketing";
  }
}

function mapButtonType(t: string): ButtonType {
  switch (t.toUpperCase()) {
    case "URL":
      return "visit_website";
    case "PHONE_NUMBER":
      return "call";
    case "COPY_CODE":
      return "copy_code";
    default:
      return "quick_reply";
  }
}

/** Turn a Meta template into our Template (positional vars → "1","2",… keys). */
function toTemplate(meta: MetaTemplate, index: number, total: number): Template {
  const comps = meta.components ?? [];
  const bodyComp = comps.find((c) => c.type.toUpperCase() === "BODY");
  const headerComp = comps.find((c) => c.type.toUpperCase() === "HEADER");
  const footerComp = comps.find((c) => c.type.toUpperCase() === "FOOTER");
  const buttonsComp = comps.find((c) => c.type.toUpperCase() === "BUTTONS");

  const body = bodyComp?.text ?? "";

  // Positional example values: example.body_text is [[ex1, ex2, …]].
  const sampleValues: Record<string, string> = {};
  const examples = bodyComp?.example?.body_text?.[0] ?? [];
  examples.forEach((val, i) => {
    sampleValues[String(i + 1)] = val;
  });

  const buttonSpecs: TemplateButton[] = (buttonsComp?.buttons ?? []).map((b) => ({
    type: mapButtonType(b.type),
    text: b.text,
    value: b.url ?? b.phone_number,
  }));

  // Exact send requirements — what params Meta will expect for a send.
  const headerFmt = (headerComp?.format?.toUpperCase() ?? "NONE") as TemplateSendSpec["headerFormat"];
  const headerFormat = (["TEXT", "IMAGE", "VIDEO", "DOCUMENT"] as const).includes(
    headerFmt as "TEXT",
  )
    ? headerFmt
    : "NONE";
  const sendSpec: TemplateSendSpec = {
    headerFormat,
    headerHasVar: headerFormat === "TEXT" && /\{\{/.test(headerComp?.text ?? ""),
    bodyVars: extractVariables(body),
    buttons: (buttonsComp?.buttons ?? []).map((b, i) => {
      const t = b.type.toUpperCase();
      if (t === "COPY_CODE") return { index: i, subType: "copy_code" as const, needsParam: "coupon" as const };
      if (t === "URL")
        return {
          index: i,
          subType: "url" as const,
          needsParam: /\{\{/.test(b.url ?? "") ? ("url_suffix" as const) : null,
        };
      if (t === "PHONE_NUMBER") return { index: i, subType: "phone_number" as const, needsParam: null };
      return { index: i, subType: "quick_reply" as const, needsParam: null };
    }),
  };

  return {
    id: meta.name,
    metaId: meta.id,
    name: meta.name,
    body,
    status: mapStatus(meta.status),
    category: mapCategory(meta.category),
    language: meta.language,
    usedIn: null, // Meta doesn't know our internal usage
    updatedLabel: "synced",
    updatedRank: total - index, // preserve Meta's return order (top = newest)
    header:
      headerComp?.format?.toUpperCase() === "TEXT" ? headerComp.text : undefined,
    footer: footerComp?.text || undefined,
    buttons: buttonSpecs.length ? buttonSpecs.map((b) => b.text) : undefined,
    buttonSpecs: buttonSpecs.length ? buttonSpecs : undefined,
    sampleValues: Object.keys(sampleValues).length ? sampleValues : undefined,
    sendSpec,
  };
}

export type TemplatesFetch =
  | { ok: true; templates: Template[] }
  | { ok: false; error: string };

/** GET /{waba-id}/message_templates → our Template[]. */
export async function fetchMetaTemplates(shop: string): Promise<TemplatesFetch> {
  const creds = await getTemplateCredentials(shop);
  if (!creds) return { ok: false, error: "not_connected" };

  try {
    const url =
      `https://graph.facebook.com/${GRAPH_VERSION}/${creds.wabaId}/message_templates` +
      `?fields=name,status,category,language,components&limit=100`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${creds.token}` },
    });
    const data = (await res.json()) as {
      data?: MetaTemplate[];
      error?: { message?: string };
    };
    if (!res.ok) {
      return { ok: false, error: data?.error?.message ?? "Meta request failed." };
    }
    const list = data.data ?? [];
    const total = list.length;
    return { ok: true, templates: list.map((m, i) => toTemplate(m, i, total)) };
  } catch (err) {
    console.error("[templates] fetch error", err);
    return { ok: false, error: "Couldn't reach Meta." };
  }
}

// ---- Create / delete (template management) --------------------------------

/** Our language label (or a raw code) → Meta language code. */
const LANGUAGE_CODE: Record<string, string> = {
  English: "en_US",
  Urdu: "ur",
  Arabic: "ar",
  Spanish: "es",
};
function toLanguageCode(language: string): string {
  return LANGUAGE_CODE[language] ?? language;
}

/** Meta wants POSITIONAL {{1}} vars on create; convert our named body + collect
 * example values in the same order. */
function toPositionalBody(
  body: string,
  values: Record<string, string>,
): { text: string; examples: string[] } {
  const vars = extractVariables(body);
  let text = body;
  vars.forEach((key, i) => {
    text = text.replace(
      new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "gi"),
      `{{${i + 1}}}`,
    );
  });
  const examples = vars.map((k) => values[k] || sampleValueFor(k) || k);
  return { text, examples };
}

function toMetaButton(b: TemplateButton) {
  const text = b.text.trim();
  switch (b.type) {
    case "visit_website":
      return { type: "URL", text, url: b.value || "https://example.com" };
    case "call":
      return { type: "PHONE_NUMBER", text, phone_number: b.value || "" };
    case "copy_code":
      // COPY_CODE has a fixed label (no `text`) and a string coupon example.
      return { type: "COPY_CODE", example: b.value || "SAVE10" };
    default:
      return { type: "QUICK_REPLY", text };
  }
}

/** BODY (+ example) / FOOTER / BUTTONS components from our template input. */
function buildComponents(input: TemplateInput): Record<string, unknown>[] {
  const { text, examples } = toPositionalBody(input.body, input.values ?? {});
  const components: Record<string, unknown>[] = [
    {
      type: "BODY",
      text,
      ...(examples.length ? { example: { body_text: [examples] } } : {}),
    },
  ];
  if (input.footer?.trim()) {
    components.push({ type: "FOOTER", text: input.footer.trim() });
  }
  const metaButtons = (input.buttons ?? [])
    .filter((b) => b.text.trim().length > 0 || b.type === "copy_code")
    .map(toMetaButton);
  if (metaButtons.length) components.push({ type: "BUTTONS", buttons: metaButtons });
  return components;
}

export type TemplateInput = {
  name: string;
  category: TemplateCategory;
  language: string;
  body: string;
  footer?: string;
  buttons?: TemplateButton[];
  values?: Record<string, string>;
};

export type WriteResult = { ok: true; id?: string } | { ok: false; error: string };

/** POST /{waba-id}/message_templates — submits a new template for review. */
export async function createMetaTemplate(
  shop: string,
  input: TemplateInput,
): Promise<WriteResult> {
  const creds = await getTemplateCredentials(shop);
  if (!creds) return { ok: false, error: "WhatsApp isn't connected for this store." };

  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${creds.wabaId}/message_templates`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${creds.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: input.name.trim(),
          language: toLanguageCode(input.language),
          category: input.category.toUpperCase(),
          components: buildComponents(input),
        }),
      },
    );
    const data = (await res.json()) as { id?: string; error?: { message?: string } };
    if (!res.ok) return { ok: false, error: data?.error?.message ?? "Create failed." };
    return { ok: true, id: data.id };
  } catch (err) {
    console.error("[templates] create error", err);
    return { ok: false, error: "Couldn't reach Meta." };
  }
}

/**
 * POST /{template-id} — edits an existing template (and resubmits it for review).
 * Name and language can't change; category + components can.
 */
export async function editMetaTemplate(
  shop: string,
  metaId: string,
  input: TemplateInput,
): Promise<WriteResult> {
  const creds = await getTemplateCredentials(shop);
  if (!creds) return { ok: false, error: "WhatsApp isn't connected for this store." };
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${metaId}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        category: input.category.toUpperCase(),
        components: buildComponents(input),
      }),
    });
    const data = (await res.json()) as {
      success?: boolean;
      error?: { message?: string };
    };
    if (!res.ok) return { ok: false, error: data?.error?.message ?? "Update failed." };
    return { ok: true };
  } catch (err) {
    console.error("[templates] edit error", err);
    return { ok: false, error: "Couldn't reach Meta." };
  }
}

// ---- Local drafts (stored in the Template table with status "draft") ------

function draftToTemplate(d: DbTemplate): Template {
  const specs = (Array.isArray(d.buttons) ? d.buttons : []) as TemplateButton[];
  const values = (d.variablesExample && typeof d.variablesExample === "object"
    ? d.variablesExample
    : {}) as Record<string, string>;
  return {
    id: d.id,
    name: d.name,
    body: d.body,
    status: "draft",
    category: (d.category as TemplateCategory) || "Marketing",
    language: d.language || "English",
    usedIn: null,
    updatedLabel: "draft",
    // Drafts sort above synced templates (which use small index ranks).
    updatedRank: Math.floor(d.updatedAt.getTime() / 1000),
    footer: d.footer || undefined,
    buttons: specs.length ? specs.map((b) => b.text) : undefined,
    buttonSpecs: specs.length ? specs : undefined,
    sampleValues: Object.keys(values).length ? values : undefined,
  };
}

export async function listDrafts(shop: string): Promise<Template[]> {
  const rows = await db.template.findMany({
    where: { shop, status: "draft" },
    orderBy: { updatedAt: "desc" },
  });
  return rows.map(draftToTemplate);
}

export async function getDraft(shop: string, id: string): Promise<Template | null> {
  const d = await db.template.findFirst({ where: { shop, id, status: "draft" } });
  return d ? draftToTemplate(d) : null;
}

export type DraftInput = TemplateInput & { id?: string };

export async function saveDraft(shop: string, input: DraftInput): Promise<WriteResult> {
  const data = {
    name: input.name.trim(),
    category: input.category,
    language: input.language,
    body: input.body,
    footer: input.footer ?? null,
    status: "draft",
    buttons: (input.buttons ?? []) as object,
    variablesExample: (input.values ?? {}) as object,
  };
  try {
    if (input.id) {
      const updated = await db.template.update({ where: { id: input.id }, data });
      return { ok: true, id: updated.id };
    }
    const created = await db.template.create({ data: { shop, ...data } });
    return { ok: true, id: created.id };
  } catch (err) {
    console.error("[templates] saveDraft error", err);
    return { ok: false, error: "Couldn't save the draft. Is the name already used?" };
  }
}

export async function deleteDraft(shop: string, id: string): Promise<WriteResult> {
  await db.template.deleteMany({ where: { shop, id, status: "draft" } });
  return { ok: true };
}

/** DELETE /{waba-id}/message_templates?name= — removes every language of a template. */
export async function deleteMetaTemplate(
  shop: string,
  name: string,
): Promise<WriteResult> {
  const creds = await getTemplateCredentials(shop);
  if (!creds) return { ok: false, error: "WhatsApp isn't connected for this store." };
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${creds.wabaId}/message_templates` +
        `?name=${encodeURIComponent(name)}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${creds.token}` } },
    );
    const data = (await res.json()) as {
      success?: boolean;
      error?: { message?: string };
    };
    if (!res.ok) return { ok: false, error: data?.error?.message ?? "Delete failed." };
    return { ok: true };
  } catch (err) {
    console.error("[templates] delete error", err);
    return { ok: false, error: "Couldn't reach Meta." };
  }
}
