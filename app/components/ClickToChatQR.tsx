import {
  BlockStack,
  Box,
  Button,
  InlineStack,
  Spinner,
  Text,
  TextField,
} from "@shopify/polaris";
import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";

import { useAppToast } from "../hooks/useAppToast";

type ClickToChatQRProps = {
  /** Business number in international format, e.g. "+92 317 6683449". */
  phone: string;
  /** Default pre-filled message the customer sends. */
  defaultMessage?: string;
};

function toWaMe(phone: string, message: string): string {
  // wa.me wants digits only, no +, spaces, or dashes.
  const digits = phone.replace(/[^0-9]/g, "");
  const q = message.trim() ? `?text=${encodeURIComponent(message.trim())}` : "";
  return `https://wa.me/${digits}${q}`;
}

/**
 * Generates a click-to-chat QR code (wa.me link) the merchant can print on
 * packaging, receipts, or their storefront so CUSTOMERS scan it to start a
 * WhatsApp conversation. Rendered entirely client-side via the `qrcode` lib —
 * nothing leaves the browser, so it works inside Shopify's CSP iframe.
 */
export function ClickToChatQR({ phone, defaultMessage = "Hi! I have a question about my order." }: ClickToChatQRProps) {
  const toast = useAppToast();
  const [message, setMessage] = useState(defaultMessage);
  const [dataUrl, setDataUrl] = useState<string>("");
  const [rendering, setRendering] = useState(true);

  const link = useMemo(() => toWaMe(phone, message), [phone, message]);

  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    QRCode.toDataURL(link, { width: 512, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setRendering(false);
        }
      })
      .catch(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [link]);

  const copyLink = () => {
    navigator.clipboard
      ?.writeText(link)
      .then(() => toast.success("Chat link copied."))
      .catch(() => toast.error("Copy failed — select the link and copy manually."));
  };

  const download = () => {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = "whatsapp-qr.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast.success("QR code downloaded.");
  };

  return (
    <InlineStack gap="500" wrap blockAlign="start">
      <Box
        background="bg-surface"
        borderColor="border"
        borderWidth="025"
        borderRadius="300"
        padding="400"
        minWidth="200px"
      >
        {rendering ? (
          <Box minHeight="180px" minWidth="180px">
            <InlineStack align="center" blockAlign="center">
              <Spinner accessibilityLabel="Generating QR code" size="small" />
            </InlineStack>
          </Box>
        ) : dataUrl ? (
          <img
            src={dataUrl}
            alt="WhatsApp click-to-chat QR code"
            width={180}
            height={180}
            style={{ display: "block" }}
          />
        ) : (
          <Text as="span" tone="subdued" variant="bodySm">
            Couldn't render QR.
          </Text>
        )}
      </Box>

      <BlockStack gap="300">
        <BlockStack gap="100">
          <Text as="span" variant="bodyMd" fontWeight="semibold">
            Let customers start a chat by scanning
          </Text>
          <Text as="span" tone="subdued" variant="bodySm">
            Print it on packaging, receipts, or your storefront. Scanning opens WhatsApp
            with your number and this message pre-filled.
          </Text>
        </BlockStack>
        <TextField
          label="Pre-filled message"
          autoComplete="off"
          value={message}
          onChange={setMessage}
          helpText="What the customer's message says before they hit send."
        />
        <Box
          background="bg-surface-secondary"
          borderColor="border"
          borderWidth="025"
          borderRadius="200"
          padding="200"
        >
          <Text as="span" tone="subdued" variant="bodySm" breakWord>
            {link}
          </Text>
        </Box>
        <InlineStack gap="200">
          <Button variant="primary" onClick={download} disabled={!dataUrl}>
            Download PNG
          </Button>
          <Button onClick={copyLink}>Copy link</Button>
        </InlineStack>
      </BlockStack>
    </InlineStack>
  );
}
