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

/** They take turns as the puzzle of the day, in this order. */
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
  {
    id: "a-payment-in-a-blink",
    title: "A Payment in a Blink",
    difficulty: "Medium",
    description:
      "A payment company wants a model to look at every card payment and guess whether the card is stolen, while the customer waits at the till. The truth arrives weeks later, when someone reads their statement.",
    functional: ["Give every payment a risk score before it is approved", "Approve it, refuse it, or send it to a person", "Keep what the reviewers decided and what customers disputed", "Try a new model on live payments before it decides anything"],
    nonFunctional: ["A score within 100 milliseconds, 99 times in 100", "If scoring fails, payments go on under simple rules", "The facts a model learns from are the facts it will see at the till"],
    assumptions: ["About 1 payment in 1,000 is fraud", "Disputes arrive up to 60 days after the payment"],
    usage: ["40 million payments a day: about 460 a second, 2,000 at the peak", "About 40,000 fraudulent payments a day"],
    answer: {
      nodes: [
        { id: "till", part: "client", x: 0, y: 1, label: "Till" },
        { id: "pay", part: "api", x: 1, y: 1, label: "Payments + rules" },
        { id: "model", part: "model-server", x: 2, y: 1, label: "Risk model" },
        { id: "registry", part: "model-registry", x: 3, y: 1, label: "Models" },
        { id: "people", part: "client", x: 2, y: 0, label: "Reviewers" },
        { id: "truth", part: "relational-db", x: 4, y: 0, label: "Verdicts, disputes" },
        { id: "bus", part: "pub-sub", x: 0, y: 2.2, label: "Every payment" },
        { id: "count", part: "worker", x: 1, y: 2.2, label: "Running counts" },
        { id: "facts", part: "feature-store", x: 2, y: 2.2, label: "Card and shop facts" },
        { id: "train", part: "training-job", x: 4, y: 2.2, label: "Weekly training" },
      ],
      edges: [
        { from: "till", to: "pay" },
        { from: "pay", to: "model", label: "score" },
        { from: "facts", to: "model", label: "facts" },
        { from: "pay", to: "people", label: "in doubt" },
        { from: "people", to: "truth" },
        { from: "pay", to: "bus" },
        { from: "bus", to: "count" },
        { from: "count", to: "facts" },
        { from: "facts", to: "train", label: "as they were then" },
        { from: "truth", to: "train", label: "60 days late" },
        { from: "train", to: "registry" },
        { from: "registry", to: "model", label: "silent first" },
      ],
      notes: [
        "Counts such as payments with this card in the last ten minutes are kept up to date by a worker, so the till only reads them.",
        "Training uses each fact as it stood at the moment of the payment. Today's value would let the model see the future.",
        "A new model scores live payments in silence for a while. Only then does it decide for one payment in a hundred, then for all.",
        "The score has a time limit. When it is not back in time, the payment service falls back to a few plain rules.",
      ],
    },
  },
  {
    id: "answers-with-sources",
    title: "Answers with Sources",
    difficulty: "Medium",
    description:
      "The staff of a travel company spend their days looking things up: baggage rules, refunds, whether a parrot may fly. Build an assistant that answers from the company's own documents and shows where each answer came from.",
    functional: ["Answer a question in plain words, with links to the passages used", "Say so when the documents have no answer", "Staff only get answers from documents they may open", "A changed document counts within ten minutes"],
    nonFunctional: ["The first words appear within two seconds", "No answer without a passage behind it", "When the language model is down, staff still get the passages"],
    assumptions: ["Documents are text or can be turned into text", "A wrong rule told to a customer costs more than no answer"],
    usage: ["400 people and 6,000 questions a day, one a second at the peak", "12,000 documents, cut into about 100,000 passages", "About 300 MB of vectors, at 768 numbers of 4 bytes each"],
    answer: {
      nodes: [
        { id: "staff", part: "client", x: 0, y: 1, label: "Staff" },
        { id: "ask", part: "api", x: 1, y: 1, label: "Assistant" },
        { id: "may", part: "authorization", x: 1, y: 0, label: "What may they read?" },
        { id: "near", part: "vector-index", x: 2.2, y: 0, label: "Passages by meaning" },
        { id: "words", part: "nosql-db", x: 2.2, y: 1, label: "Passages by word" },
        { id: "llm", part: "model-server", x: 2.2, y: 2.2, label: "Language model" },
        { id: "log", part: "relational-db", x: 1, y: 2.2, label: "Questions, votes" },
        { id: "cut", part: "worker", x: 3.4, y: 0.5, label: "Cut and embed" },
        { id: "docs", part: "object-storage", x: 4.4, y: 0.5, label: "Documents" },
      ],
      edges: [
        { from: "staff", to: "ask" },
        { from: "ask", to: "may" },
        { from: "ask", to: "near", label: "1. find" },
        { from: "ask", to: "words", label: "1. find" },
        { from: "ask", to: "llm", label: "2. write" },
        { from: "ask", to: "log" },
        { from: "docs", to: "cut", label: "changed" },
        { from: "cut", to: "near" },
        { from: "cut", to: "words" },
      ],
      notes: [
        "What someone may read is a filter inside the search. A passage they may not open never reaches the model, so it cannot leak into an answer.",
        "Search by meaning finds the parrot under live animals. Search by word finds fare code KX7. Use both and merge the two lists.",
        "When no passage is close enough, the assistant says it does not know and names a person to ask.",
        "New passages go in and the old version's come out in one step, so two versions of a rule are never live together.",
      ],
    },
  },
  {
    id: "what-to-play-next",
    title: "What to Play Next",
    difficulty: "Hard",
    description:
      "A podcast app has two million episodes and twenty places on its opening screen. Choose the twenty for each listener, every time the app opens, before they start to scroll.",
    functional: ["Twenty episodes for this listener, now", "What they played a minute ago already counts", "New episodes get a chance to be heard", "Never suggest what was finished or hidden"],
    nonFunctional: ["The list is ready within 200 milliseconds", "If ranking is slow, a decent list still appears", "What was shown is kept, not only what was played"],
    assumptions: ["Scoring two million episodes for one person takes far too long", "Most episodes are never found by search"],
    usage: ["30 million lists a day: about 350 a second, 1,500 at the peak", "20,000 new episodes a day"],
    answer: {
      nodes: [
        { id: "app", part: "client", x: 0, y: 1, label: "App" },
        { id: "list", part: "api", x: 1, y: 1, label: "Suggestions" },
        { id: "near", part: "vector-index", x: 2.2, y: 0, label: "Two million episodes" },
        { id: "rank", part: "model-server", x: 2.2, y: 1, label: "Ranker" },
        { id: "facts", part: "feature-store", x: 2.2, y: 2.2, label: "Listener, episode facts" },
        { id: "plays", part: "pub-sub", x: 0, y: 2.2, label: "Shown and played" },
        { id: "fresh", part: "worker", x: 1, y: 2.2, label: "Fresh facts" },
        { id: "popular", part: "cache", x: 1, y: 0, label: "Popular today" },
        { id: "registry", part: "model-registry", x: 3.4, y: 1, label: "Models" },
        { id: "train", part: "training-job", x: 4.4, y: 2.2, label: "Nightly training" },
      ],
      edges: [
        { from: "app", to: "list" },
        { from: "list", to: "near", label: "1. find 500" },
        { from: "list", to: "facts", label: "2. look up" },
        { from: "list", to: "rank", label: "3. order" },
        { from: "list", to: "popular", label: "if late" },
        { from: "app", to: "plays" },
        { from: "plays", to: "fresh" },
        { from: "fresh", to: "facts" },
        { from: "facts", to: "train" },
        { from: "train", to: "registry" },
        { from: "registry", to: "rank" },
        { from: "registry", to: "near", label: "new vectors" },
      ],
      notes: [
        "Work goes from cheap to careful: the index narrows two million to 500, the ranker scores those 500, and plain rules make the final twenty varied.",
        "The place on the screen is stored with each showing. Things at the top get played because they are at the top, and training has to allow for that.",
        "Two of the twenty places go to new episodes. Without them the app only ever learns about what it already suggests.",
        "The ranker and the vectors in the index come from the same training run, and they must change together.",
      ],
    },
  },
  {
    id: "one-model-many-voices",
    title: "One Model, Many Voices",
    difficulty: "Hard",
    description:
      "Six teams want to use the same open language model, and it runs on your own graphics cards. Some send one line, some send forty pages, and everyone wants to see the answer being written.",
    functional: ["Send each answer word by word, as it is written", "Give each team a limit of its own", "Serve long documents and short questions side by side", "Move to a new version without cutting anyone off"],
    nonFunctional: ["The first word of a short question within one second", "One busy team cannot slow the others", "A lost machine costs only the answers it was writing"],
    assumptions: ["One machine writes about 2,500 tokens a second when its batch is full", "Many prompts from one team begin with the same page of instructions"],
    usage: ["50 questions a second at the peak", "1,500 tokens to read and 300 to write for each, on average", "So 75,000 tokens a second to read and 15,000 to write"],
    answer: {
      nodes: [
        { id: "teams", part: "client", x: 0, y: 1, label: "Six teams" },
        { id: "door", part: "api", x: 1, y: 1, label: "Front door" },
        { id: "keys", part: "authentication", x: 1, y: 0, label: "Team keys" },
        { id: "spent", part: "cache", x: 1, y: 2.2, label: "Tokens spent" },
        { id: "wait", part: "message-queue", x: 2, y: 1, label: "One queue a team" },
        { id: "route", part: "load-balancer", x: 3, y: 1, label: "Router" },
        { id: "a", part: "model-server", x: 4.2, y: 0, label: "Model server 1" },
        { id: "b", part: "model-server", x: 4.2, y: 1, label: "Model server 2" },
        { id: "c", part: "model-server", x: 4.2, y: 2.2, label: "and six more" },
        { id: "registry", part: "model-registry", x: 3, y: 2.2, label: "Versions" },
      ],
      edges: [
        { from: "teams", to: "door", label: "stream" },
        { from: "door", to: "keys" },
        { from: "door", to: "spent", label: "count" },
        { from: "door", to: "wait" },
        { from: "wait", to: "route", label: "in turn" },
        { from: "route", to: "a", label: "same start" },
        { from: "route", to: "b" },
        { from: "route", to: "c" },
        { from: "registry", to: "c", label: "new version" },
      ],
      notes: [
        "15,000 tokens a second at 2,500 for each machine is six machines. Eight leave room for one to fail while another is being changed.",
        "Each machine builds its batch anew for every token. A question joins as soon as another one finishes, and nobody waits for a whole batch to end.",
        "The router prefers the machine that has already read the same opening page, unless that machine has a long queue.",
        "Limits count tokens and not questions, since forty pages cost far more than one line. Queues take turns, so a busy team waits behind itself.",
        "For a new version, start new machines, send them a growing share, and let the old ones finish what they are writing.",
      ],
    },
  },
];

export const puzzles = typeset(written, ["title", "description", "functional", "nonFunctional", "assumptions", "usage", "notes"]);

export const getPuzzle = (id: string): Puzzle | undefined => puzzles.find((p) => p.id === id);
