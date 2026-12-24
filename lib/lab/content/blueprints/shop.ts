import { scene, vary } from "../../scene";
import type { Blueprint } from "../../types";

const ten = scene({
  nodes: {
    shoppers: { kind: "users", at: [1, 1], count: 2, label: "Shoppers", sub: "400 visits a day" },
    app: { kind: "server", at: [2, 0], label: "Shop server" },
    db: { kind: "db", at: [4, 1], sub: "managed, backed up", load: 1 },
    pay: { kind: "external", at: [3, 2], icon: "coin", label: "Card payments" },
  },
  links: ["shoppers <> app", "app <> db", "app > pay @z"],
  flows: ["req+res 0.6: shoppers > app > db", "req+res 0.15: app > pay"],
});

const hundred = vary(ten, {
  nodes: {
    shoppers: { count: 4, sub: "4,000 visits a day" },
    cdn: { kind: "cdn", at: [1, 0], label: "Photo CDN" },
    worker: { kind: "worker", at: [5, -1], sub: "emails, invoices" },
    db: { sub: "orders and jobs", load: 2 },
  },
  links: ["shoppers <> cdn", "db > worker | jobs @z"],
  flows: ["req+res 0.9: shoppers > app > db", "req+res 1: shoppers > cdn", "req+res 0.2: app > pay", "event 0.4: db > worker"],
});

const thousand = vary(hundred, {
  nodes: {
    shoppers: { count: 6, sub: "40,000 visits a day" },
    lb: { kind: "balancer", at: [2, 1] },
    app: { label: "App servers", tag: "×2" },
    db: { sub: undefined, load: 9 },
    copy: { kind: "db", at: [4, 0], label: "Standby", state: "off", tag: "another building" },
  },
  links: ["shoppers <> lb", "lb <> app", "db ~> copy"],
  unlink: ["shoppers > app"],
  flows: ["req+res 1.2: shoppers > lb > app > db", "req+res 1: shoppers > cdn", "req+res 0.2: app > pay", "event 0.4: db > worker", "write 0.5: db > copy"],
});

const tenThousand = vary(thousand, {
  nodes: {
    shoppers: { count: 8, sub: "400,000 visits a day" },
    app: { tag: "×3" },
    cache: { kind: "cache", at: [2, -1], label: "Product cache" },
    search: { kind: "search", at: [3, -2], sub: "40,000 products" },
    db: { load: 24 },
    copy: { tag: undefined },
  },
  links: ["app <> cache", "app <> search @z", "worker > search"],
  flows: [
    "req+res 1.6: shoppers > lb > app > cache",
    "req+res 0.5: app > search",
    "req+res 0.4: app > db",
    "req+res 0.8: shoppers > cdn",
    "req+res 0.2: app > pay",
    "event 0.3: db > worker > search",
    "write 0.4: db > copy",
  ],
});

const hundredThousand = vary(tenThousand, {
  nodes: {
    shoppers: { count: 10, sub: "4M visits a day" },
    lb: { label: "Front door", sub: "queue on sale days" },
    app: { label: "Browsing", tag: "×8" },
    checkout: { kind: "server", at: [3, 1], label: "Checkout", icon: "cart", tag: "×4" },
    copy: { label: "Read replicas", state: undefined },
    search: { sub: undefined },
    db: { load: 16 },
    log: { kind: "log", at: [5, 0], label: "Order events", fill: [4, 7] },
    worker: { label: "Workers", sub: "mail, books, parcels" },
  },
  links: ["lb <> checkout", "checkout <> db", "checkout > pay", "app <> copy", "db > log", "log > worker"],
  unlink: ["app > db", "app > pay", "db > worker"],
  flows: [
    "req+res 1.4: shoppers > lb > app > cache",
    "req+res 0.3: app > search",
    "req+res 0.3: app > copy",
    "req+res 0.7: shoppers > cdn",
    "write+res 0.5: shoppers > lb > checkout > db",
    "req+res 0.3: checkout > pay",
    "event 0.5: db > log > worker",
    "write 0.3: db > copy",
    "event 0.2: worker > search",
  ],
});

const million = vary(hundredThousand, {
  nodes: {
    shoppers: { count: 12, sub: "40M visits a day" },
    app: { tag: "×80" },
    cache: { label: "Whole catalogue", sub: "in memory" },
    checkout: { tag: "×12" },
    stock: { kind: "db", at: [3, 0], label: "Stock", tone: "green", icon: "box", sub: "held 10 minutes" },
    copy: null,
    db: { label: "Orders", sub: "8 shards, by customer", load: 14 },
    pay: { label: "Card payments", sub: "two providers" },
    log: { label: "Shop events", fill: [6, 7] },
  },
  links: ["app <> stock", "checkout <> stock", "stock > log", "worker > cache"],
  flows: [
    "req+res 1.4: shoppers > lb > app > cache",
    "req+res 0.3: app > search",
    "req+res 0.3: app > stock",
    "req+res 0.6: shoppers > cdn",
    "write+res 0.6: shoppers > lb > checkout > db",
    "write+res 0.4: checkout > stock",
    "req+res 0.3: checkout > pay",
    "event 0.4: db|stock > log > worker",
    "event 0.4: worker > cache|search",
  ],
});

export const shop: Blueprint = {
  id: "shop",
  title: "An online shop",
  blurb: "Almost everyone looks, a few people buy, and the last tin on the shelf may only be sold once.",
  example: "a tea shop that keeps growing",
  icon: "cart",
  tone: "orange",
  traits: ["Many look, few buy", "Stock must be right", "Money changes hands", "Crowds on sale days"],
  unit: "orders a day",
  gauges: [
    { key: "rps", label: "Peak requests", unit: "/s" },
    { key: "p95", label: "Page p95", unit: "ms", warn: 300, bad: 800 },
    { key: "db", label: "Database load", unit: "%", warn: 65, bad: 85 },
    { key: "cost", label: "Monthly cost", unit: "$" },
  ],
  parts: {
    shoppers: {
      name: "Shoppers",
      what: "People with a browser or a phone. Most of them look and leave: about one visit in forty ends with an order. They come in the evening, and all at once when there is a sale.",
      see: "estimation/4",
    },
    cdn: {
      name: "Photo CDN",
      what: "The product photos live in an object store, and the CDN keeps copies of them in many cities. Nearly all image requests are answered there, so your own machines never see them.",
      see: "cdn/3",
    },
    lb: {
      name: "Load balancer",
      what: "The one address the shop is reached at. It passes each request to a server that is healthy, later sends paying customers to servers of their own, and on sale days lets people in at a pace the shop can stand.",
      see: "load-balancing/2",
    },
    app: {
      name: "App servers",
      what: "They build the pages. At first one server does everything, including checkout. From 100,000 orders a day these machines look after browsing and nothing else.",
      see: "scaling/5",
    },
    cache: {
      name: "Product cache",
      what: "Product details in memory, so that a popular tea isn’t looked up in the database ten thousand times an hour. At the largest size it holds the complete catalogue, kept current by events.",
      see: "caching/2",
    },
    search: {
      name: "Search index",
      what: "A second copy of the product texts, arranged by word. It forgives spelling mistakes and sorts by relevance. It runs a few seconds behind the database, and that is fine.",
      see: "choosing-a-database/7",
    },
    checkout: {
      name: "Checkout servers",
      what: "Servers that handle baskets and payments only. They run the same code as the others but have their own processors, threads and database connections, so a crowd on the product pages can’t use them up.",
      see: "retries/9",
    },
    pay: {
      name: "Payment provider",
      what: "A company connected to the banks. It takes the card number, asks the bank and reports back, sometimes minutes later. Every request to it carries the payment’s own ID, so asking twice never charges twice.",
      see: "payments/5",
    },
    db: {
      name: "Database",
      what: "The truth about orders, payments and, until it moves out, stock. A relational database suits it: an order, its lines and its payment change together or not at all.",
      see: "transactions/2",
    },
    copy: {
      name: "Database copy",
      what: "Follows the primary change by change. At first it only waits to take over. From 100,000 orders a day there are two or three of them, and they also answer the questions of people who are browsing.",
      see: "replication/2",
    },
    stock: {
      name: "Stock service",
      what: "Knows how many of each product are left, and holds a piece for whoever is paying. The count is taken down by one statement that also checks it doesn’t go below zero.",
      see: "transactions/10",
    },
    log: {
      name: "Event log",
      what: "Every order that is paid is written here once. Whoever needs to know reads it at their own pace, and a new reader can start from last week.",
      see: "event-logs/2",
    },
    worker: {
      name: "Workers",
      what: "They do what nobody should wait for: emails, invoices, parcel labels, the books, and keeping the search index up to date. If one crashes, its job is done again by another.",
      see: "queues/2",
    },
  },
  stages: [
    {
      mark: "10",
      title: "One server and a card form",
      story: [
        "Ten people a day buy tea from you. One server shows the shop and takes the orders, a managed database keeps them, and a payment provider deals with the cards.",
        "In the busiest hour that is **one request every five seconds**. Nothing here is slow. Spend your time on the tea, and on being sure that no order gets lost.",
      ],
      adds: [
        { part: "app", name: "One server", why: "Pages, basket, checkout and the list of orders, all in one program. If it restarts for a minute, hardly anyone will notice.", see: "scaling/9" },
        { part: "db", name: "A managed database", why: "Rent it, and the backups come with it. The list of orders is the one thing here that you couldn’t buy again.", see: "choosing-a-database/3" },
        { part: "pay", why: "The provider serves the form the card is typed into, so the number never touches our servers. We store a token in its place, which keeps most card-security rules off our desk.", see: "payments/2" },
      ],
      notYet: [
        { name: "Your own software, perhaps", why: "A hosted shop does all of this for a monthly fee. Build one if yours has to do something theirs can’t." },
        { name: "A second server", why: "It would double the bill to protect ten orders a day." },
      ],
      grow: ["Photos take more than half of the time a product page needs", "Buyers wait over two seconds while the confirmation email is sent", "A flash of attention, such as a newspaper article, brings 50 orders in a day"],
      also: [
        { text: "Give each basket one payment ID, so that a second click on “Pay” doesn’t pay again.", see: "payments/5" },
        { text: "Restore a backup once, on a spare machine. Until then you only hope that you have one.", see: "replication/10" },
      ],
      values: { rps: 0.2, p95: 260, db: 1, cost: 40 },
      scene: ten,
    },
    {
      mark: "100",
      title: "Photos and emails move out",
      story: [
        "The shop feels slow, yet the server has almost nothing to do. Each product page carries two megabytes of photos, and buyers sit waiting while an email is written and an invoice drawn.",
        "Neither belongs on the server that answers. **Photos can come from nearby, and emails can go out ten seconds later.**",
      ],
      adds: [
        { part: "cdn", why: "Copies of the photos wait in cities near your customers. Your own server sends only the page, about 40 KB instead of 2 MB.", see: "cdn/3" },
        { part: "worker", name: "A worker for slow jobs", why: "The order and a note saying “email this person” are saved together, as rows in the database. A second small program works through the notes.", see: "queues/2" },
      ],
      notYet: [
        { name: "A message queue", why: "You have a few hundred jobs a day. A table in the database does the same, and gets backed up with everything else." },
        { name: "A search engine", why: "The database’s own text search copes well with a few hundred teas." },
      ],
      grow: ["An hour of downtime costs more than a second server does in a month", "Updates wait for the night, because each one takes the shop offline", "Traffic passes 10 requests a second in the evening"],
      also: [
        { text: "Take stock with a single statement that also checks there is some left, so the last tin is sold once.", see: "transactions/10" },
        { text: "Give a changed photo a new name. Then no old copy can ever be shown.", see: "cdn/8" },
      ],
      values: { rps: 2.3, p95: 170, db: 2, cost: 110 },
      scene: hundred,
    },
    {
      mark: "1K",
      title: "Nothing that exists only once",
      story: [
        "In the busiest hour about two hundred orders come in. If the server stops then, that is the price of an hour. So whatever can stop the sale gets **a second one in another building**: the app server, and the database with everything in it.",
        "Traffic isn’t the reason. One server could still carry it all.",
      ],
      adds: [
        { part: "lb", why: "Sends each request to a server that passes its health check. When one breaks, visitors stop landing on it after a few seconds.", see: "load-balancing/4" },
        { part: "app", name: "A second app server", why: "Either one can run the whole shop. That also lets you update in the middle of the day, one server at a time.", see: "deploys/2" },
        { part: "copy", name: "A standby database", why: "It receives every change as it happens and takes over within a minute or so. For now, waiting is its whole job.", see: "failover/4" },
      ],
      notYet: [
        { name: "A cache", why: "The database is at 9%. You would gain nothing you can measure, and now and then show an old price." },
        { name: "Separate services", why: "One team can keep one program in its head. Draw clear lines inside the code instead." },
      ],
      grow: ["Product pages cause more than 90% of the database queries", "Searches take over half a second, or one in ten finds nothing", "The database passes 60% in the evening"],
      also: [
        { text: "Keep baskets and sign-ins in the database: the next click may land on the other server.", see: "stateless/4" },
        { text: "Get woken when orders per minute drop. A busy processor can wait until morning.", see: "observability/7" },
      ],
      values: { rps: 23, p95: 180, db: 9, cost: 650 },
      scene: thousand,
    },
    {
      mark: "10K",
      title: "Most people only look",
      story: [
        "There are forty visits for each order. Of the 230 requests a second at the peak, **fewer than one is a purchase**. The rest ask for the same popular products over and over, and that alone would bring the database to 90%.",
        "So looking gets helpers of its own. The database keeps the work only it can do: orders, stock and money.",
      ],
      adds: [
        { part: "cache", why: "Keeps names, descriptions and prices for five minutes. Nine product pages in ten are built without the database. Checkout never trusts it, and reads the real price.", see: "caching/2" },
        { part: "search", why: "You now sell 40,000 products, and people type “earl gray”. A search index forgives spelling, filters by price and size, and answers in about 50 ms.", see: "choosing-a-database/7" },
      ],
      notYet: [
        { name: "Sharding", why: "Ten thousand orders a day is less than one a second, even at the peak. One machine writes that without effort." },
        { name: "A checkout of its own", why: "On ordinary days there is room for everyone, and one program is still the easiest to change." },
      ],
      grow: ["On a sale day the database goes past 80%", "Checkout gets slower whenever browsing gets busier", "Three or more systems want to hear about every order"],
      also: [
        { text: "Hold the goods for ten minutes while somebody pays, and keep no row locked while the bank thinks.", see: "transactions/11" },
        { text: "When a price changes, delete the cached copy. Don’t wait five minutes.", see: "caching/5" },
        { text: "Put a time limit on the call to the payment provider.", see: "retries/2" },
      ],
      values: { rps: 230, p95: 130, db: 24, cost: 3200 },
      scene: tenThousand,
    },
    {
      mark: "100K",
      title: "Checkout gets its own servers",
      story: [
        "A hundred thousand orders a day is still only **six a second** at the peak. The hard part is the sale. At nine the doors open, and within a minute five times the usual crowd is there, nearly all of them to look.",
        "So the two halves are separated. People who look can still slow each other down. They can no longer slow down somebody who is paying.",
      ],
      adds: [
        { part: "checkout", why: "The same program on machines of its own. Basket and payment pages are sent here, so the crowd on the product pages can’t take its threads.", see: "load-balancing/7" },
        { part: "copy", name: "Browsing reads from copies", why: "What the cache doesn’t have comes from read replicas, perhaps a second old. The primary now hears from checkout and nobody else.", see: "replication/2" },
        { part: "log", why: "Each paid order is written down once, in the same transaction as the order itself. Warehouse, bookkeeping and mail read it when they are ready.", see: "sagas/8" },
        { part: "lb", name: "A waiting room", why: "On sale days it admits as many people as checkout can serve and gives the others a place in line. Waiting ten minutes is better than an error page.", see: "rate-limiting/11" },
      ],
      notYet: [
        { name: "Sharding the orders", why: "Even on a sale day it is about 30 orders a second. One large primary manages that, and you keep simple queries and joins." },
        { name: "A service for everything", why: "Checkout left because its load and its risks are different. Reviews and gift cards have no such reason." },
      ],
      grow: ["The primary passes 80% on sale days, and only one larger machine is left to move to", "Hundreds of buyers wait for the same row when one product is popular", "The order history grows by more than a terabyte a year"],
      also: [
        { text: "Start the extra servers before the sale opens. Automatic scaling notices minutes too late.", see: "stateless/9" },
        { text: "Compare your payments with the provider’s list every night, line by line.", see: "payments/9" },
      ],
      values: { rps: 2300, p95: 120, db: 16, cost: 24000 },
      scene: hundredThousand,
    },
    {
      mark: "1M",
      title: "Orders by customer, stock by product",
      story: [
        "On a sale day 290 orders a second come in. With items, payments and stock that is **7,000 writes a second**, too close to what one machine can do. So the data is divided along the questions people ask. A customer asks about their own orders. A buyer asks whether this one product is still there.",
        "Those are two different keys, so orders and stock part ways.",
      ],
      adds: [
        { part: "db", name: "Orders in eight shards", why: "All orders of one customer sit in the same shard, so “my orders” asks one machine. Each shard has a standby of its own, which isn’t drawn any more.", see: "sharding/3" },
        { part: "stock", why: "A service with its own database, divided by product. For the few products everybody wants, the count is spread over several rows so that buyers don’t queue for one.", see: "sharding/7" },
        { part: "cache", name: "The whole catalogue in memory", why: "Every product, ready to show and updated by events. Staff edit products in a small database of their own, which isn’t drawn here.", see: "event-logs/3" },
        { part: "pay", name: "A second payment provider", why: "An hour without card payments now costs 40,000 orders. New payments can go to the other provider. Unanswered ones wait for the first.", see: "payments/11" },
      ],
      notYet: [
        { name: "Selling from two regions at once", why: "They would have to agree about every last tin. The CDN already brings the heavy part of each page close to people." },
        { name: "Exact stock on product pages", why: "“In stock” may be a minute old there. Only checkout has to be right." },
      ],
      grow: ["Warehouses on a second continent: give them their own stock and orders, and share the catalogue", "Other people selling through your shop, which means paying them as well as being paid", "Enough history to guess on Monday what each warehouse will need on Friday"],
      also: [
        { text: "When a payment is refused, giving the stock back is a planned step with its own retries.", see: "sagas/4" },
        { text: "Make order numbers on the spot, without a central counter.", see: "unique-ids/7" },
        { text: "Switch off a whole building on a quiet morning and see whether the shop keeps selling.", see: "failover/11" },
      ],
      values: { rps: 23000, p95: 110, db: 14, cost: 190000 },
      scene: million,
    },
  ],
  assumes:
    "one order for every 40 visits, ten requests to our servers per visit (photos not counted), and a busiest hour at five times the average. A sale day brings five times that again. Costs are rough, without card fees.",
  reads: ["systems-at-scale/09-selling-the-last-seat", "systems-at-scale/04-caching-with-care"],
};
