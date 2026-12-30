import type { Config } from "@netlify/functions";
import { desk } from "../../../server/desk";
import { inBlobs } from "../../../server/store";

// In a folder of its own because of macOS: on an exFAT drive it keeps a hidden ._ twin beside each file,
// and Netlify would take the twin of a lone desk.mts for a second function.
export default (request: Request) => desk(request, inBlobs());

export const config: Config = {
  path: "/api/desk/*",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
