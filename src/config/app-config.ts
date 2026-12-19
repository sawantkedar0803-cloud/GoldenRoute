import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

export const APP_CONFIG = {
  name: "GoldenRoute AI",
  url: "http://localhost:3000",
  repository: "https://github.com/arhamkhnz/next-shadcn-admin-dashboard",
  version: packageJson.version,
  copyright: `© ${currentYear}, GoldenRoute AI.`,
  meta: {
    title: "GoldenRoute AI | Emergency Intelligence",
    description: "Intelligent ambulance routing, hospital readiness and emergency coordination platform for Mumbai.",
  },
};
