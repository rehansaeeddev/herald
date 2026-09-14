import { flatRoutes } from "@react-router/fs-routes";
import type { RouteConfig } from "@react-router/dev/routes";

// Flat-file routing (same convention as before): app/routes/*.tsx, with the
// trailing-underscore escape (e.g. app.templates_.$id) opting a route out of
// its parent's layout.
export default flatRoutes({ ignoredRouteFiles: ["**/.*"] }) satisfies RouteConfig;
