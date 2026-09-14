import { Link } from "react-router";
import type { ReactNode } from "react";

/**
 * linkComponent for Polaris's AppProvider.
 *
 * Polaris renders every `url` link (Link, Button url, ResourceItem, etc.)
 * through this. Internal paths go through react-router for client-side (SPA)
 * navigation — which the old @shopify/shopify-app-remix AppProvider used to
 * wire up for us — while external/absolute URLs fall back to a plain anchor.
 */
type PolarisLinkProps = {
  url: string;
  children?: ReactNode;
  external?: boolean;
  target?: string;
  [key: string]: unknown;
};

function isExternal(url: string, external?: boolean) {
  return Boolean(external) || /^(https?:)?\/\//.test(url) || url.startsWith("mailto:") || url.startsWith("tel:");
}

export function PolarisLink({ url, children, external, target, ...rest }: PolarisLinkProps) {
  if (isExternal(url, external)) {
    return (
      <a
        href={url}
        target={target ?? (external ? "_blank" : undefined)}
        rel={external ? "noopener noreferrer" : undefined}
        {...rest}
      >
        {children}
      </a>
    );
  }
  return (
    <Link to={url} {...rest}>
      {children}
    </Link>
  );
}
