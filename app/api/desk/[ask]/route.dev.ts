import { desk } from "@/server/desk";
import { inMemory } from "@/server/store";

// Only `npm run dev` serves this file (see pageExtensions in next.config.ts). The live site is static
// files, and netlify/functions/desk/ answers there instead.
const store = inMemory();

export const POST = (request: Request) => desk(request, store);
