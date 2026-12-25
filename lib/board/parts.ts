/** The components a design can be built from, in the order the palette shows them. */
export const PART_GROUPS = [
  {
    name: "Web",
    parts: [
      { id: "client", name: "Client", hint: "A browser or an app" },
      { id: "server", name: "Server", hint: "Runs your code" },
      { id: "api", name: "API", hint: "The front door for requests" },
      { id: "worker", name: "Worker", hint: "Does jobs in the background" },
    ],
  },
  {
    name: "Load balancing",
    parts: [
      { id: "load-balancer", name: "Load balancer", hint: "Shares requests between servers" },
      { id: "global-balancer", name: "Global balancer", hint: "Sends people to a nearby region" },
    ],
  },
  {
    name: "Databases",
    parts: [
      { id: "relational-db", name: "Relational database", hint: "Tables and transactions" },
      { id: "nosql-db", name: "NoSQL database", hint: "Documents or keys, easy to spread" },
      { id: "distributed-db", name: "Distributed database", hint: "One database on many machines" },
    ],
  },
  {
    name: "Caches",
    parts: [
      { id: "cache", name: "Cache", hint: "Keeps recent answers in memory" },
      { id: "distributed-cache", name: "Distributed cache", hint: "A cache on many machines" },
    ],
  },
  {
    name: "Messages",
    parts: [
      { id: "message-queue", name: "Message queue", hint: "Each job goes to one worker" },
      { id: "pub-sub", name: "Pub/sub", hint: "Each message goes to every listener" },
    ],
  },
  {
    name: "Security",
    parts: [
      { id: "authentication", name: "Authentication", hint: "Who is this?" },
      { id: "authorization", name: "Authorization", hint: "May they do it?" },
      { id: "encryption", name: "Encryption", hint: "Unreadable without the key" },
      { id: "tls", name: "SSL/TLS", hint: "Protects data on the way" },
    ],
  },
  {
    name: "Storage",
    parts: [
      { id: "object-storage", name: "Object storage", hint: "Large files, found by name" },
      { id: "file-storage", name: "File storage", hint: "Folders shared by servers" },
    ],
  },
  {
    name: "Network",
    parts: [
      { id: "cdn", name: "CDN", hint: "Copies of files near people" },
      { id: "dns", name: "DNS", hint: "Turns names into addresses" },
    ],
  },
  {
    name: "Machine learning",
    parts: [
      { id: "model-server", name: "Model server", hint: "Holds a model and answers with it" },
      { id: "feature-store", name: "Feature store", hint: "Facts for the model, ready to read" },
      { id: "vector-index", name: "Vector index", hint: "Finds what is closest in meaning" },
      { id: "training-job", name: "Training job", hint: "Makes a model from past data" },
      { id: "model-registry", name: "Model registry", hint: "Every version, and which is live" },
    ],
  },
] as const;

export type PartId = (typeof PART_GROUPS)[number]["parts"][number]["id"];
export type Part = { id: PartId; name: string; hint: string };

const byId = new Map<string, Part>(PART_GROUPS.flatMap((g) => g.parts.map((p) => [p.id, p] as const)));

export const getPart = (id: string): Part | undefined => byId.get(id);
