import { typeset } from "@/lib/typography";
import type { PartId } from "./parts";

export type Difficulty = "Easy" | "Medium" | "Hard";

export type AnswerNode = { id: string; part: PartId; x: number; y: number; label?: string };
export type AnswerEdge = { from: string; to: string; label?: string };

export type Puzzle = {
  id: string;
  title: string;
  difficulty: Difficulty;
  description: string;
  functional: string[];
  nonFunctional: string[];
  assumptions: string[];
  usage: string[];
  /** One good design. Positions are in columns and rows, not pixels. */
  answer: { nodes: AnswerNode[]; edges: AnswerEdge[]; notes: string[] };
};

/** One for each day of the week, starting on Sunday. */
const written: Puzzle[] = [
  {
    id: "spread-the-load",
    title: "Spread the Load",
    difficulty: "Easy",
    description:
      "A theatre sells tickets from a single web server. On the morning a new show opens, it falls over. Add a second server, and make sure visitors never notice when one of them stops.",
    functional: ["Every visitor uses the same address", "Requests are shared between the servers", "A server that stops answering gets no more requests"],
    nonFunctional: ["Losing one server must not take the site down", "A server can be added without downtime", "Visitors stay signed in whichever server answers"],
    assumptions: ["The pages are the same for everyone, apart from the basket", "One database is fast enough for now"],
    usage: ["200 requests a second on a normal day", "3,000 a second when a show opens"],
    answer: {
      nodes: [
        { id: "client", part: "client", x: 0, y: 1 },
        { id: "dns", part: "dns", x: 0, y: 0 },
        { id: "lb", part: "load-balancer", x: 1, y: 1 },
        { id: "a", part: "server", x: 2, y: 0, label: "Server A" },
        { id: "b", part: "server", x: 2, y: 2, label: "Server B" },
        { id: "sessions", part: "cache", x: 3, y: 0, label: "Baskets" },
        { id: "db", part: "relational-db", x: 3, y: 2, label: "Tickets" },
      ],
      edges: [
        { from: "client", to: "dns", label: "look up" },
        { from: "client", to: "lb", label: "request" },
        { from: "lb", to: "a", label: "healthy?" },
        { from: "lb", to: "b", label: "healthy?" },
        { from: "a", to: "sessions" },
        { from: "b", to: "sessions" },
        { from: "a", to: "db" },
        { from: "b", to: "db", label: "buy" },
      ],
      notes: [
        "The balancer checks each server every few seconds and skips the ones that do not answer.",
        "Baskets live outside the servers, so any server can handle any request.",
        "The balancer is now the single point of failure. In practice you run two, or use a managed one.",
      ],
    },
  },
  {
    id: "short-links",
    title: "Short Links",
    difficulty: "Easy",
    description:
      "Turn a long web address into one that fits on a poster. When someone opens the short link, send them to the original straight away.",
    functional: ["Create a short link for any address", "Opening it leads to the original", "Links can have an end date", "Owners can see how often a link was opened"],
    nonFunctional: ["Redirects take less than 50 milliseconds on the server", "A link that was printed must never stop working by accident", "Codes should be hard to guess in order"],
    assumptions: ["Links are opened far more often than they are made", "Counts may be a minute behind"],
    usage: ["1 million new links a day", "100 million opens a day, or about 1,200 a second", "About 180 GB of links a year at 500 bytes each"],
    answer: {
      nodes: [
        { id: "client", part: "client", x: 0, y: 1 },
        { id: "lb", part: "load-balancer", x: 1, y: 1 },
        { id: "api", part: "api", x: 2, y: 1, label: "Link service" },
        { id: "cache", part: "cache", x: 3, y: 0, label: "Popular links" },
        { id: "db", part: "nosql-db", x: 3, y: 1, label: "Code → address" },
        { id: "queue", part: "message-queue", x: 2, y: 2, label: "Opens" },
        { id: "worker", part: "worker", x: 3, y: 2, label: "Counter" },
        { id: "stats", part: "relational-db", x: 4, y: 2, label: "Statistics" },
      ],
      edges: [
        { from: "client", to: "lb" },
        { from: "lb", to: "api" },
        { from: "api", to: "cache", label: "1. look here" },
        { from: "api", to: "db", label: "2. then here" },
        { from: "api", to: "queue", label: "opened" },
        { from: "queue", to: "worker" },
        { from: "worker", to: "stats", label: "add up" },
      ],
      notes: [
        "Looking up a code is a single read by key, which suits a key-value store and caches very well.",
        "Counting goes through a queue, so a slow report never slows down a redirect.",
        "Seven characters from 62 give 3.5 trillion codes. Pick them at random and try again on the rare clash.",
      ],
    },
  },
  {
    id: "file-drop",
    title: "File Drop",
    difficulty: "Easy",
    description:
      "People send large files to each other through a web page. The files are too big to pass through your web servers, and connections drop halfway.",
    functional: ["Upload files of up to 5 GB", "Continue after a lost connection", "Share a file with a private link", "Files are scanned before anyone can download them"],
    nonFunctional: ["Files must not be lost once the upload is confirmed", "Only people with the link can download", "Web servers must not become the bottleneck"],
    assumptions: ["Files are deleted after 14 days", "Most files are downloaded once or twice"],
    usage: ["50,000 uploads a day, 200 MB on average", "10 TB of new files a day, or about 140 TB stored"],
    answer: {
      nodes: [
        { id: "client", part: "client", x: 0, y: 1 },
        { id: "api", part: "api", x: 1, y: 0, label: "Upload service" },
        { id: "auth", part: "authorization", x: 2, y: 0, label: "Link check" },
        { id: "db", part: "relational-db", x: 3, y: 0, label: "File details" },
        { id: "store", part: "object-storage", x: 1, y: 2, label: "Files" },
        { id: "queue", part: "message-queue", x: 2, y: 2, label: "New files" },
        { id: "scan", part: "worker", x: 3, y: 2, label: "Scanner" },
      ],
      edges: [
        { from: "client", to: "api", label: "1. may I?" },
        { from: "api", to: "auth" },
        { from: "auth", to: "db" },
        { from: "client", to: "store", label: "2. pieces" },
        { from: "store", to: "queue", label: "3. arrived" },
        { from: "queue", to: "scan" },
        { from: "scan", to: "db", label: "4. safe" },
      ],
      notes: [
        "The service hands out a signed address that is valid for a few minutes. The file then goes straight to storage.",
        "Uploading in pieces means a lost connection costs one piece, not the whole file.",
        "A file stays hidden until the scanner marks it as safe.",
      ],
    },
  },
  {
    id: "chat-for-millions",
    title: "Chat for Millions",
    difficulty: "Medium",
    description:
      "A messaging app has outgrown its single server. Millions of people are connected at the same time, spread over hundreds of machines, and a message has to find the right one.",
    functional: ["One-to-one and group messages", "Messages wait for people who are offline", "History is available on every device"],
    nonFunctional: ["Messages in one chat appear in the same order for everyone", "A message shown as sent is never lost", "Adding servers adds capacity"],
    assumptions: ["Groups have up to 500 members", "Photos are handled separately"],
    usage: ["10 million people connected at the peak", "2 billion messages a day, or about 23,000 a second", "Roughly 50,000 connections on each server, so 200 servers"],
    answer: {
      nodes: [
        { id: "client", part: "client", x: 0, y: 1 },
        { id: "lb", part: "load-balancer", x: 1, y: 1 },
        { id: "chat", part: "server", x: 2, y: 1, label: "Chat servers" },
        { id: "where", part: "distributed-cache", x: 2, y: 0, label: "Who is where" },
        { id: "bus", part: "pub-sub", x: 3, y: 1, label: "Messages" },
        { id: "db", part: "distributed-db", x: 4, y: 0, label: "History" },
        { id: "push", part: "worker", x: 4, y: 2, label: "Push sender" },
      ],
      edges: [
        { from: "client", to: "lb", label: "WebSocket" },
        { from: "lb", to: "chat" },
        { from: "chat", to: "where", label: "I hold Ana" },
        { from: "chat", to: "bus", label: "send / receive" },
        { from: "bus", to: "db", label: "store" },
        { from: "bus", to: "push", label: "if offline" },
      ],
      notes: [
        "Each chat server records which people it holds. The sender's server uses that to reach the right one.",
        "Messages are divided by chat, and each chat is numbered in one place. That gives everyone the same order.",
        "Confirm a message to the sender only after it has been written to the log.",
      ],
    },
  },
  {
    id: "pictures-everywhere",
    title: "Pictures Everywhere",
    difficulty: "Medium",
    description:
      "A travel magazine keeps its photos in one city. Readers on the other side of the world wait seconds for each page. Bring the pictures closer without copying everything everywhere.",
    functional: ["Serve photos quickly around the world", "Offer each photo in several sizes", "Replace a photo and have the new one show up"],
    nonFunctional: ["Most photos arrive within 100 milliseconds", "The origin survives a story that suddenly becomes popular", "A failed region is not noticed by readers"],
    assumptions: ["A small share of photos gets most of the views", "Photos rarely change"],
    usage: ["500 million photo views a day", "95% should be answered close to the reader", "The remaining 5% is about 290 requests a second at the origin"],
    answer: {
      nodes: [
        { id: "client", part: "client", x: 0, y: 1, label: "Reader" },
        { id: "dns", part: "dns", x: 0, y: 0, label: "Nearest edge" },
        { id: "edge", part: "cdn", x: 1, y: 1, label: "Edge" },
        { id: "shield", part: "cache", x: 2, y: 1, label: "Regional cache" },
        { id: "resize", part: "server", x: 3, y: 1, label: "Resizer" },
        { id: "store", part: "object-storage", x: 4, y: 1, label: "Originals" },
        { id: "editor", part: "client", x: 4, y: 0, label: "Editor" },
      ],
      edges: [
        { from: "client", to: "dns", label: "where?" },
        { from: "client", to: "edge", label: "photo, 800 px" },
        { from: "edge", to: "shield", label: "if missing" },
        { from: "shield", to: "resize", label: "if missing" },
        { from: "resize", to: "store" },
        { from: "editor", to: "store", label: "new version" },
      ],
      notes: [
        "The regional cache collects misses from many edges, so the origin sees one request instead of a hundred.",
        "Put a version in each file name. A new photo gets a new name, and nothing has to be cleared.",
        "Sizes are made on first request and then cached. Limit the allowed sizes, or someone will ask for all of them.",
      ],
    },
  },
  {
    id: "a-growing-cache",
    title: "A Growing Cache",
    difficulty: "Hard",
    description:
      "One cache server is full. Build a cache from many machines that behaves like a single one, keeps working when a machine dies and does not forget everything when you add another.",
    functional: ["Get, set and delete a value by key", "Values can expire", "The least recently used values go first when memory is full"],
    nonFunctional: ["Answers within 1 millisecond inside the data centre", "Adding a machine moves only a small share of the keys", "Losing a machine must not flood the database"],
    assumptions: ["Values are at most 1 MB", "A slightly old value is acceptable", "The database remains the source of truth"],
    usage: ["1 million reads a second", "2 TB of data, so about 40 machines with 50 GB in use on each", "One very popular key can get 5% of all reads"],
    answer: {
      nodes: [
        { id: "app", part: "server", x: 0, y: 1, label: "App + key ring" },
        { id: "config", part: "distributed-db", x: 0, y: 0, label: "List of machines" },
        { id: "a", part: "cache", x: 1.6, y: 0, label: "Cache A" },
        { id: "b", part: "cache", x: 1.6, y: 1, label: "Cache B" },
        { id: "c", part: "cache", x: 1.6, y: 2, label: "Cache C" },
        { id: "a2", part: "cache", x: 3, y: 0, label: "Copy of A" },
        { id: "b2", part: "cache", x: 3, y: 1, label: "Copy of B" },
        { id: "c2", part: "cache", x: 3, y: 2, label: "Copy of C" },
        { id: "db", part: "relational-db", x: 0, y: 2.2, label: "Database" },
      ],
      edges: [
        { from: "config", to: "app", label: "who is alive" },
        { from: "app", to: "a", label: "keys a" },
        { from: "app", to: "b", label: "keys b" },
        { from: "app", to: "c", label: "keys c" },
        { from: "a", to: "a2", label: "copy" },
        { from: "b", to: "b2", label: "copy" },
        { from: "c", to: "c2", label: "copy" },
        { from: "app", to: "db", label: "if missing" },
      ],
      notes: [
        "Consistent hashing decides which machine owns a key. With 40 machines, adding one moves about a fortieth of them.",
        "Each machine has a copy that takes over, so a failure does not send all its keys to the database at once.",
        "Keep the most popular keys in the app's own memory for a second or two. No single machine should carry them.",
      ],
    },
  },
  {
    id: "live-support",
    title: "Live Support Chat",
    difficulty: "Hard",
    description:
      "Visitors talk to support staff in a small window on a shop's website. Both sides see typing and presence as it happens, and each shop's conversations stay private.",
    functional: ["Messages appear at once on both sides", "Show who is online and who is typing", "Pass a conversation to another colleague", "Staff can search old conversations"],
    nonFunctional: ["Messages arrive within 200 milliseconds", "Visitors reconnect without losing messages", "Shops can never see each other's data"],
    assumptions: ["Visitors are anonymous and staff sign in", "Typing and presence may be lost, but messages may not"],
    usage: ["5,000 shops and 300,000 open conversations at the peak", "20,000 messages a second, with five times as many typing events"],
    answer: {
      nodes: [
        { id: "visitor", part: "client", x: 0, y: 0, label: "Visitor" },
        { id: "staff", part: "client", x: 0, y: 2, label: "Staff" },
        { id: "tls", part: "tls", x: 1, y: 0, label: "TLS" },
        { id: "auth", part: "authentication", x: 1, y: 2, label: "Sign-in" },
        { id: "gateway", part: "server", x: 2, y: 1, label: "Live gateway" },
        { id: "presence", part: "distributed-cache", x: 2, y: 2.2, label: "Presence" },
        { id: "bus", part: "pub-sub", x: 3, y: 1, label: "Conversation events" },
        { id: "db", part: "nosql-db", x: 4, y: 0, label: "Messages, by shop" },
        { id: "index", part: "worker", x: 4, y: 2, label: "Search indexer" },
      ],
      edges: [
        { from: "visitor", to: "tls" },
        { from: "tls", to: "gateway", label: "WebSocket" },
        { from: "staff", to: "auth" },
        { from: "auth", to: "gateway", label: "shop + role" },
        { from: "gateway", to: "presence", label: "typing, online" },
        { from: "gateway", to: "bus", label: "messages" },
        { from: "bus", to: "db", label: "store" },
        { from: "bus", to: "index" },
      ],
      notes: [
        "Typing and presence take a cheap path that may drop events. Messages take a careful one that may not.",
        "The browser remembers the number of the last message it saw. After reconnecting, it asks for everything newer.",
        "The shop is part of every key and is checked at the gateway, so one shop's request cannot reach another's data.",
      ],
    },
  },
];

export const puzzles = typeset(written, ["title", "description", "functional", "nonFunctional", "assumptions", "usage", "notes"]);

export const getPuzzle = (id: string): Puzzle | undefined => puzzles.find((p) => p.id === id);
