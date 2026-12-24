import type { Sheet } from "../../types";

export const guardingSheet: Sheet = {
  id: "guarding",
  module: "guarding",
  title: "Guarding and shipping",
  about: "Passwords, permissions, keys and safe releases.",
  summary: "Who is asking, what they may do, who can read it on the way, and how to change the system while people are using it.",
  icon: "shield",
  sections: [
    {
      kind: "cards",
      title: "Who is asking?",
      lesson: "authentication",
      cards: [
        {
          title: "Storing passwords",
          blocks: [
            {
              pairs: [
                ["SHA-256", "20 billion guesses a second"],
                ["Argon2id", "about 1,000"],
              ],
            },
            {
              list: [
                { text: "Argon2id, or bcrypt, from your framework’s library", see: "authentication/3" },
                { text: "A random salt for each, so equal passwords look different", see: "authentication/3" },
                { text: "Raise the cost setting every few years", see: "authentication/3" },
              ],
            },
          ],
          see: ["authentication/3"],
        },
        {
          title: "Session or token?",
          blocks: [
            {
              table: {
                head: ["Compare", "Session", "Signed token"],
                rows: [
                  ["Each request", "one lookup", "none"],
                  ["Signing out", "at once", "when it expires"],
                  ["Many services", "all ask one store", "each checks alone"],
                ],
              },
            },
            { p: "One website: sessions. Apps and many services: a ten-minute access token, plus a refresh token that is used once and can be cancelled." },
            { warn: "Signed isn’t secret. Anybody holding a token can read it." },
          ],
          see: ["authentication/11"],
        },
        {
          title: "At the door",
          blocks: [
            {
              list: [
                { text: "Cookie: `HttpOnly`, `Secure`, `SameSite`, a new number at login", see: "authentication/4" },
                { text: "Refuse passwords known from leaks, slow down guessing per account and per source", see: "authentication/8" },
                { text: "Same answer for every failure; reset links once, for 30 minutes", see: "authentication/8" },
                { text: "Codes can be phished, passkeys resist it", see: "authentication/9" },
                { text: "Or let an identity provider do it (OpenID Connect)", see: "authentication/10" },
              ],
            },
          ],
          see: ["authentication/9"],
        },
      ],
    },
    {
      kind: "cards",
      title: "What may they do?",
      lesson: "authorization",
      cards: [
        {
          title: "From simple to flexible",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Rule about", "Example", "Move on when"],
                rows: [
                  { cells: ["Ownership", "`WHERE id = ? AND company = ?`, company from the session", "never: every route keeps this"], see: "authorization/2" },
                  { cells: ["Roles", "a bookkeeper reads and sends", "role names start to contain customers and months"], see: "authorization/3" },
                  { cells: ["Relationships", "she works at the firm that is their accountant", "conditions matter more than connections"], see: "authorization/5" },
                  { cells: ["Attributes", "under $5,000, office hours only", "add these on top of the others"], see: "authorization/5" },
                ],
              },
            },
            { p: "Refuse whatever isn’t listed. For somebody else’s object answer 404, since 403 confirms that it exists." },
          ],
          see: ["authorization/1"],
        },
        {
          title: "Easy to forget",
          blocks: [
            {
              list: [
                { text: "Search, counters, exports and old links: put the limit into the query", see: "authorization/7" },
                { text: "Services: their own identity, the least they need, and for whom they act", see: "authorization/8" },
                { text: "Remembered answers: minutes for reading, none for money", see: "authorization/9" },
                { text: "An audit log nobody can edit", see: "authorization/10" },
              ],
            },
            { tip: "On every release, log in as one customer and ask for another’s things." },
          ],
          see: ["authorization/6"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Encryption",
      lesson: "encryption",
      cards: [
        {
          title: "What protects you from what",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Someone…", "TLS", "Disk", "Envelope keys", "End to end"],
                rows: [
                  { cells: ["listens on the wifi", "yes", "no", "no", "yes"], see: "encryption/3" },
                  { cells: ["buys your old disk", "no", "yes", "yes", "yes"], see: "encryption/6" },
                  { cells: ["copies the live database", "no", "no", "yes", "yes"], see: "encryption/7" },
                  { cells: ["is inside the running server", "no", "no", "no", "yes"], see: "encryption/10" },
                ],
              },
            },
            { p: "End to end has a price: no search on the server, no previews, no help with a lost passphrase. A stolen login gets past the first three." },
          ],
          see: ["encryption/10"],
        },
        {
          title: "Looking after keys",
          blocks: [
            {
              list: [
                { text: "The master key never leaves the key service", see: "encryption/7" },
                { text: "Rotate by locking the small keys again: 12 MB instead of 3 TB", see: "encryption/8" },
                { text: "Delete one key, and that diary is gone from every backup", see: "encryption/9" },
                { text: "Master key: waiting period, two people, copies elsewhere", see: "encryption/9" },
                { text: "Certificates renew themselves, or they expire on a Sunday", see: "encryption/5" },
              ],
            },
            { warn: "Never turn certificate checks off, and never invent a cipher." },
          ],
          see: ["encryption/8"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Shipping without fear",
      lesson: "deploys",
      cards: [
        {
          title: "Four ways to release",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Way", "A bug reaches", "Undo", "Price"],
                rows: [
                  { cells: ["Rolling", "everybody, bit by bit", "about 12 min", "almost none: the default"], see: "deploys/2" },
                  { cells: ["Blue-green", "everybody at once", "10 s", "twice the servers for a while"], see: "deploys/4" },
                  { cells: ["Canary", "5% of people", "30 s", "enough traffic, and good graphs"], see: "deploys/5" },
                  { cells: ["Feature flag", "whoever you choose", "2 s", "old branches to clean up"], see: "deploys/7" },
                ],
              },
            },
            { p: "A health check says that it runs, never that it is right. Compare with the old version at the same hour, and wait for enough requests to tell." },
          ],
          see: ["deploys/6"],
        },
        {
          title: "Changing a column",
          blocks: [
            { steps: ["Add the new column", "Write both", "Copy the old rows, in batches", "Read the new one", "Weeks later, drop the old one"] },
            { warn: "Old and new code share one database during every gradual release. A rename breaks one of them." },
            { p: "Trouble? Go back first, ask why later. Dropped columns and sent emails don’t go back." },
          ],
          see: ["deploys/9"],
        },
      ],
    },
  ],
};
