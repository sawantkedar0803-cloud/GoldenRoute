import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

function normalizeSiteUrl(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("SITE_URL must use http or https.");
    return url.origin;
  } catch {
    throw new Error("SITE_URL must be a valid absolute HTTP(S) URL.");
  }
}

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const siteUrl =
  normalizeSiteUrl(process.env.SITE_URL) ||
  (vercelHost ? normalizeSiteUrl(`https://${vercelHost}`) : undefined) ||
  (process.env.NODE_ENV === "development" ? "http://localhost:3000" : undefined);

export const APP_CONFIG = {
  name: "GoldenRoute AI",
  url: siteUrl,
  tagline: "The Right Hospital. Ready Before Arrival.",
  version: packageJson.version,
  copyright: `© ${currentYear}, GoldenRoute AI.`,
  meta: {
    title: "GoldenRoute AI | The Right Hospital. Ready Before Arrival.",
    description:
      "Emergency coordination platform for matching ambulance requirements with hospital readiness, resource availability and estimated travel conditions. Academic simulation with fictional data.",
  },
};
