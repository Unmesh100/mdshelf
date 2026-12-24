import type { Sheet } from "../../types";

export const splittingSheet: Sheet = {
  id: "splitting",
  module: "splitting",
  title: "Splitting up",
  about: "Services, discovery, sagas and streams, and when to skip them.",
  summary: "How to take a program apart with a way back at every step, how the parts find each other, and how to stay correct without one big transaction.",
  icon: "hex",
  sections: [
    {
      kind: "table",
      title: "Do you need it at all?",
      note: "Each of these solves a real problem and adds permanent work. Check the right-hand column first.",
      table: {
        head: ["Idea", "Worth it when", "Leave it when"],
        rows: [
          { cells: ["Services", "teams or workloads keep getting in each other’s way", "a small team releases easily"], see: "services/9" },
          { cells: ["Your own service registry", "machines come and go and nothing keeps track", "your platform already does it"], see: "service-discovery/5" },
          { cells: ["API gateway", "phones call many services", "there is one program to call"], see: "service-discovery/8" },
          { cells: ["Sagas", "one job changes data in several services", "the data could live in one database"], see: "sagas/11" },
          { cells: ["Stream processing", "somebody acts on the number within minutes", "it is read once a day"], see: "stream-processing/11" },
        ],
      },
    },
    {
      kind: "cards",
      title: "From monolith to services",
      lesson: "services",
      cards: [
        {
          title: "Taking a piece out",
          wide: true,
          blocks: [
            {
              steps: [
                "Draw the lines inside the program: modules with a small public side. A wrong line is cheap to move here.",
                "Pick a piece with its own load, its own schedule and few ties. The most important piece is usually the worst first choice.",
                "Build it beside the old code and send it 5% of the work, then 25, then all.",
                "Give it its own data. Others use the API, or keep a copy of what they need.",
                "Put a queue in between wherever the caller can go on without an answer.",
                "Delete the old code.",
              ],
            },
          ],
          see: ["services/5"],
        },
        {
          title: "What changes",
          blocks: [
            {
              list: [
                { text: "A call takes milliseconds and can fail. Two at 99.9% make 99.8%.", see: "services/8" },
                { text: "No joins and no transactions across the line", see: "services/7" },
                { text: "Each service needs a pipeline, dashboards and someone on call", see: "services/9" },
              ],
            },
            { warn: "Services that share tables or must be released together have the costs of both designs." },
          ],
          see: ["services/6"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Gateways and discovery",
      lesson: "service-discovery",
      cards: [
        {
          title: "Who picks the address?",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Way", "Gain", "Price"],
                rows: [
                  { cells: ["The caller, from a list", "no extra hop", "a small balancer in every language you use"], see: "service-discovery/4" },
                  { cells: ["A balancer in the middle", "callers know one name", "one more hop, one more thing to keep up"], see: "service-discovery/5" },
                  { cells: ["A proxy beside each service (mesh)", "same rules everywhere, no libraries", "many proxies to run"], see: "service-discovery/5" },
                ],
              },
            },
            { p: "The list is always a little old. Connect with a short timeout, then try **one other address**. If only the answer went missing, the work may already be done." },
          ],
          see: ["service-discovery/6"],
        },
        {
          title: "Coming, going, and the door",
          blocks: [
            {
              list: [
                { text: "Heartbeat every 5 s, off the list after 15", see: "service-discovery/3" },
                { text: "Leaving: off the list first, finish the work, then stop", see: "service-discovery/6" },
                { text: "Registry down: keep using the last list", see: "service-discovery/10" },
                { text: "Gateway: TLS, login, limits, routing. No business rules.", see: "service-discovery/9" },
                { text: "Calls between services don’t go through it", see: "service-discovery/10" },
              ],
            },
          ],
          see: ["service-discovery/8"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Sagas and the outbox",
      lesson: "sagas",
      cards: [
        {
          title: "A saga",
          blocks: [
            {
              steps: ["Cut the job into local transactions", "Write an undo for each", "Put steps without an undo last", "Save progress before and after every step", "Make every step safe to repeat"],
            },
            { p: "Others see the middle, so give it a name and an expiry time: **held**. If an undo keeps failing, hand it to a person." },
          ],
          see: ["sagas/3"],
        },
        {
          title: "The outbox",
          blocks: [
            {
              steps: ["In one transaction, save the change and a row in `outbox`", "A relay reads new rows and sends them", "Receivers store the ids they have handled, together with their work"],
            },
            { warn: "Save, then send: a crash in between loses the message. Send, then save: it announces something that never happened." },
          ],
          see: ["sagas/8"],
        },
        {
          title: "Conductor or events?",
          blocks: [
            {
              table: {
                head: ["Compare", "Orchestrator", "Choreography"],
                rows: [
                  ["Who knows the process", "one service", "nobody"],
                  ["New listener", "change the conductor", "it joins by itself"],
                  ["Suits", "more than three steps", "two or three steps"],
                ],
              },
            },
            { p: "Two-phase commit would keep locks in all of them while waiting. Fine inside one database product, rare between services." },
          ],
          see: ["sagas/6"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Stream processing",
      lesson: "stream-processing",
      cards: [
        {
          title: "The vocabulary",
          wide: true,
          blocks: [
            {
              pairs: [
                ["Event time", "when it happened. Count by this one."],
                ["Processing time", "when you saw it. Everything held up in a tunnel lands at once."],
                ["Window", "a slice of time with its own total: end to end, or overlapping"],
                ["Watermark", "“I have probably seen everything up to here”: newest event minus, say, two minutes"],
                ["Checkpoint", "totals and log position saved together, every 30 seconds or so"],
              ],
            },
            { p: "Waiting 10 s catches 91% of plays, 2 minutes 98%, an hour 99.4%. Publish early, correct later, and count what you drop." },
          ],
          see: ["stream-processing/5"],
        },
        {
          title: "Staying correct",
          blocks: [
            {
              list: [
                { text: "Set the result for a key and a minute, never add to it", see: "stream-processing/8" },
                { text: "Split a hot key: `song#1`, `#2`, `#3`, then add up. Works for sums, not for medians.", see: "stream-processing/10" },
                { text: "Keep the raw events, and settle money from them in a batch", see: "stream-processing/11" },
              ],
            },
            { tip: "Exactly once means that the effect shows up once. The work itself may be repeated." },
          ],
          see: ["stream-processing/7"],
        },
      ],
    },
  ],
};
