import type { Sheet } from "../../types";

export const talkingSheet: Sheet = {
  id: "talking",
  module: "talking",
  title: "Talking",
  about: "API styles, queues, event logs and live updates.",
  summary: "Requests and replies, work set aside for later, news of what changed, and updates pushed to an open browser.",
  icon: "chat",
  sections: [
    {
      kind: "path",
      title: "Which way of talking?",
      note: "Ask these in order, for each arrow you draw.",
      steps: [
        { title: "Is the answer needed now?", text: "Then make a request, and wait with a timeout. If not, leave a message.", see: "queues/10" },
        { title: "Is it a job or a fact?", text: "One worker should do it: queue. Several teams want to know: event log.", see: "event-logs/10" },
        { title: "Who is calling?", text: "Strangers: REST. Your own varied screens: GraphQL or a backend per app. Your own services: gRPC.", see: "api-styles/10" },
        { title: "Who starts talking?", text: "If the server has the news, poll, stream or open a socket, by how fresh it must be.", see: "realtime/11" },
      ],
    },
    {
      kind: "cards",
      title: "API styles",
      lesson: "api-styles",
      cards: [
        {
          title: "Good at, weak at",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Style", "Good at", "Weak at"],
                rows: [
                  { cells: ["REST", "known to everybody, cached by browsers and CDNs", "screens that need many small answers"], see: "api-styles/2" },
                  { cells: ["Backend for frontend", "one trip per screen, plain HTTP", "every screen change needs a change here"], see: "api-styles/4" },
                  { cells: ["GraphQL", "the screen picks its fields, in one trip", "caching, N+1 queries, limits on cost"], see: "api-styles/5" },
                  { cells: ["gRPC", "compact, typed, code generated for both ends", "browsers, which need a proxy"], see: "api-styles/7" },
                ],
              },
            },
            { p: "One product may use all of them. A small team with one app is usually right to use REST for everything." },
          ],
          see: ["api-styles/10"],
        },
        {
          title: "House rules",
          blocks: [
            {
              list: [
                { text: "Few trips over slow networks: 4 × 150 ms is a slow screen", see: "api-styles/1" },
                { text: "Lists by cursor: “20 after `c8812`”. Page numbers repeat items and slow down.", see: "api-styles/8" },
                { text: "Add fields, never change them. Old apps stay on phones for years.", see: "api-styles/9" },
                { text: "Twenty items must not mean twenty-one queries: collect the ids, ask once", see: "api-styles/6" },
              ],
            },
          ],
          see: ["api-styles/9"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Message queues",
      lesson: "queues",
      cards: [
        {
          title: "The life of a job",
          wide: true,
          blocks: [
            {
              steps: [
                "Save what matters, leave a note with an id in it, answer the person.",
                "A worker takes the note, which is now hidden for the visibility timeout.",
                "Work done: acknowledge, and the note is deleted.",
                "No word in time: the note appears again. So a job can run **twice**, and repeats must be harmless.",
                "After about five attempts, with longer waits: dead-letter queue, and an alert to a person.",
              ],
            },
            { warn: "A visibility timeout shorter than the slowest job puts two workers on it at once." },
          ],
          see: ["queues/4"],
        },
        {
          title: "Keeping up",
          blocks: [
            { p: "**Time to clear = backlog ÷ (handled − arriving).** 13,500 ÷ (40 − 20 a second) is about 11 minutes." },
            {
              list: [
                { text: "Track how long the oldest job has been waiting. The site stays quick while the queue grows.", see: "queues/8" },
                { text: "Scale workers on that age, not on their CPU", see: "queues/9" },
                { text: "Check what stands behind the workers: its limit is yours", see: "queues/9" },
                { text: "Jobs may finish out of order, so keep dependent steps in one job", see: "queues/10" },
              ],
            },
          ],
          see: ["queues/9"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Event logs and pub/sub",
      lesson: "event-logs",
      cards: [
        {
          title: "Queue or log?",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Compare", "Queue", "Log"],
                rows: [
                  { cells: ["It holds", "work still to do", "what has happened"], see: "event-logs/11" },
                  { cells: ["An item goes to", "one worker", "every group that reads"], see: "event-logs/3" },
                  { cells: ["After reading", "deleted", "kept for days, or longer"], see: "event-logs/9" },
                  { cells: ["Order", "loose", "strict within a partition"], see: "event-logs/6" },
                  { cells: ["Read it again", "no", "move the offset back"], see: "event-logs/8" },
                  { cells: ["Most readers", "as many as you like", "one per partition in a group"], see: "event-logs/5" },
                ],
              },
            },
          ],
          see: ["event-logs/10"],
        },
        {
          title: "Running a log",
          blocks: [
            {
              list: [
                { text: "Key: whatever must stay in order with itself. Many values, no giants.", see: "event-logs/6" },
                { text: "Start with more partitions than you need; adding some moves keys", see: "event-logs/5" },
                { text: "Offsets are saved every few seconds, so a crash repeats events", see: "event-logs/7" },
                { text: "Keep events longer than your longest weekend: seven days is common", see: "event-logs/9" },
                { text: "Don’t replay a reader that sends text messages", see: "event-logs/8" },
              ],
            },
          ],
          see: ["event-logs/7"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Real-time updates",
      lesson: "realtime",
      cards: [
        {
          title: "Four ways to hear the news",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Way", "How late", "The cost", "Use it for"],
                rows: [
                  { cells: ["Polling", "half the interval, on average", "most answers are “nothing new”", "a minute late is fine"], see: "realtime/2" },
                  { cells: ["Long polling", "almost nothing", "a new request after every answer", "places where streams don’t get through"], see: "realtime/3" },
                  { cells: ["Server-sent events", "almost nothing", "one open connection each", "prices, scores, progress"], see: "realtime/4" },
                  { cells: ["WebSocket", "almost nothing", "your own reconnect, resume and heartbeat", "chat, games, bids"], see: "realtime/5" },
                ],
              },
            },
          ],
          see: ["realtime/11"],
        },
        {
          title: "When lines break",
          blocks: [
            {
              list: [
                { text: "Wait a random time before reconnecting, longer after each failure", see: "realtime/8" },
                { text: "Number the updates; on return, ask for everything after the last one", see: "realtime/9" },
                { text: "Heartbeat every 20 s, gone after 60 s of silence", see: "realtime/10" },
                { text: "More than one server: connect them with pub/sub", see: "realtime/7" },
                { text: "Multiply before sending: 5 a second × 150,000 people is 750,000", see: "realtime/11" },
              ],
            },
          ],
          see: ["realtime/9"],
        },
      ],
    },
  ],
};
