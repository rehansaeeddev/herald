import type { TemplateSendSpec } from "./templates.data";

/**
 * Client-safe helpers to collect and build the parameters a template send needs,
 * from its TemplateSendSpec. Keeps the send modals and the action in sync so we
 * never send params that don't match the template (Meta error 132012).
 */

export type ParamValues = {
  headerMedia: string; // URL for an image/video/document header
  headerText: string; // value for a {{var}} in a text header
  body: Record<string, string>; // body var name → value
  buttons: Record<number, string>; // button index → value (coupon or url suffix)
};

export type OutboundButton = {
  subType: string;
  index: string;
  parameters: unknown[];
};

export type OutboundArgs = {
  variables: string[];
  header?: { type: "text" | "image" | "video" | "document"; value: string };
  buttons: OutboundButton[];
};

export function initParamValues(
  spec: TemplateSendSpec | undefined,
  sampleValues: Record<string, string> = {},
): ParamValues {
  const body: Record<string, string> = {};
  for (const v of spec?.bodyVars ?? []) body[v] = sampleValues[v] ?? "";
  return { headerMedia: "", headerText: "", body, buttons: {} };
}

/** True when every param the template requires has a value. */
export function paramsComplete(spec: TemplateSendSpec | undefined, values: ParamValues): boolean {
  if (!spec) return true;
  if (["IMAGE", "VIDEO", "DOCUMENT"].includes(spec.headerFormat) && !values.headerMedia.trim()) {
    return false;
  }
  if (spec.headerHasVar && !values.headerText.trim()) return false;
  for (const v of spec.bodyVars) if (!(values.body[v] ?? "").trim()) return false;
  for (const b of spec.buttons) if (b.needsParam && !(values.buttons[b.index] ?? "").trim()) return false;
  return true;
}

/** Build the exact send arguments for sendTemplateMessage. */
export function buildOutboundArgs(
  spec: TemplateSendSpec | undefined,
  values: ParamValues,
): OutboundArgs {
  const variables = (spec?.bodyVars ?? []).map((v) => values.body[v] ?? "");

  let header: OutboundArgs["header"];
  if (spec) {
    if (spec.headerFormat === "IMAGE") header = { type: "image", value: values.headerMedia };
    else if (spec.headerFormat === "VIDEO") header = { type: "video", value: values.headerMedia };
    else if (spec.headerFormat === "DOCUMENT") header = { type: "document", value: values.headerMedia };
    else if (spec.headerFormat === "TEXT" && spec.headerHasVar)
      header = { type: "text", value: values.headerText };
  }

  const buttons: OutboundButton[] = [];
  for (const b of spec?.buttons ?? []) {
    const value = values.buttons[b.index] ?? "";
    if (b.needsParam === "coupon") {
      buttons.push({
        subType: "copy_code",
        index: String(b.index),
        parameters: [{ type: "coupon_code", coupon_code: value }],
      });
    } else if (b.needsParam === "url_suffix") {
      buttons.push({
        subType: "url",
        index: String(b.index),
        parameters: [{ type: "text", text: value }],
      });
    }
  }

  return { variables, header, buttons };
}
