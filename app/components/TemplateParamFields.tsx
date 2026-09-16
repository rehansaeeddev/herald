import { BlockStack, Text, TextField } from "@shopify/polaris";

import type { TemplateSendSpec } from "../lib/templates.data";
import type { ParamValues } from "../lib/template-send";

/**
 * Renders exactly the parameter inputs a template requires — media-header URL,
 * text-header value, body variables, and per-button params (coupon / URL suffix)
 * — driven by the template's TemplateSendSpec. Shared by the recovery, COD and
 * campaign send modals.
 */
export function TemplateParamFields({
  spec,
  values,
  onChange,
}: {
  spec: TemplateSendSpec | undefined;
  values: ParamValues;
  onChange: (next: ParamValues) => void;
}) {
  if (!spec) return null;

  const isMediaHeader = ["IMAGE", "VIDEO", "DOCUMENT"].includes(spec.headerFormat);
  const hasFields =
    isMediaHeader || spec.headerHasVar || spec.bodyVars.length > 0 || spec.buttons.some((b) => b.needsParam);
  if (!hasFields) return null;

  return (
    <BlockStack gap="200">
      <Text as="span" variant="bodySm" tone="subdued">
        Fill the template’s content:
      </Text>

      {isMediaHeader ? (
        <TextField
          label={`Header ${spec.headerFormat.toLowerCase()} URL`}
          autoComplete="off"
          value={values.headerMedia}
          onChange={(v) => onChange({ ...values, headerMedia: v })}
          placeholder="https://…/image.jpg"
          helpText="A public link to the header media."
        />
      ) : null}

      {spec.headerHasVar ? (
        <TextField
          label="Header text"
          autoComplete="off"
          value={values.headerText}
          onChange={(v) => onChange({ ...values, headerText: v })}
        />
      ) : null}

      {spec.bodyVars.map((v) => (
        <TextField
          key={v}
          label={`{{${v}}}`}
          autoComplete="off"
          value={values.body[v] ?? ""}
          onChange={(val) => onChange({ ...values, body: { ...values.body, [v]: val } })}
        />
      ))}

      {spec.buttons
        .filter((b) => b.needsParam)
        .map((b) => (
          <TextField
            key={b.index}
            label={b.needsParam === "coupon" ? "Coupon code (button)" : "Button URL suffix"}
            autoComplete="off"
            value={values.buttons[b.index] ?? ""}
            onChange={(val) =>
              onChange({ ...values, buttons: { ...values.buttons, [b.index]: val } })
            }
            placeholder={b.needsParam === "coupon" ? "e.g. SAVE10" : "e.g. summer-sale"}
          />
        ))}
    </BlockStack>
  );
}
