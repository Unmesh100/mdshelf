import type { Drill, DrillQuestion } from "../types";
import { short } from "../numbers";

/** Client code imports this file directly, so keep it free of anything heavy. */

const pick = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];

/** `count` different makers, in random order, each run once. */
const draw = (makers: (() => DrillQuestion)[], count = 5): DrillQuestion[] =>
  makers
    .map((make) => ({ make, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, count)
    .map(({ make }) => make());

const DAY = 100_000;
const n = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 });

/* ------------------------------------------------------------------ */

const traffic: Drill = {
  id: "traffic-math",
  kind: "drill",
  title: "Traffic on a napkin",
  blurb: "Turn people into requests a second, requests into servers, and pages into bandwidth. Anything within a factor of two counts.",
  level: "beginner",
  minutes: 5,
  lesson: "estimation",
  handy: ["A day is about 100,000 seconds", "Peak is often 2 to 5 times the average", "1 byte is 8 bits", "Run servers at around 60%, not 100%"],
  rule: "People × what each one does ÷ 100,000 gives the average per second. Multiply by the peak factor **last**, so you always know which number you are holding.",
  see: "estimation/3",
  round: () =>
    draw([
      () => {
        const people = pick([2, 5, 8, 20, 40]) * 1e6;
        const each = pick([5, 10, 20, 30]);
        const answer = (people * each) / DAY;
        return { text: `A weather app has ${short(people)} daily users, and each opens ${each} forecasts a day. How many requests a second is that, on average?`, unit: "a second", answer, working: [`${short(people)} × ${each} = ${short(people * each)} a day`, `${short(people * each)} ÷ 100,000 s = ${short(answer)} a second`] };
      },
      () => {
        const average = pick([300, 800, 1200, 2500, 6000]);
        const peak = pick([3, 4, 5]);
        const each = pick([200, 400, 500]);
        const safe = each * 0.6;
        const answer = Math.ceil((average * peak) / safe);
        return { text: `A lunch-ordering site averages ${n(average)} requests a second and peaks at ${peak} times that. One server copes with ${each} a second at full stretch. How many do you need, run at 60%?`, unit: "servers", answer, working: [`Peak: ${n(average)} × ${peak} = ${n(average * peak)} a second`, `One server at 60%: ${each} × 0.6 = ${safe} a second`, `${n(average * peak)} ÷ ${safe} ≈ ${n(answer)}, plus one or two to spare`] };
      },
      () => {
        const views = pick([5, 20, 50, 200]) * 1e6;
        const kb = pick([100, 250, 500]);
        const bytes = views * kb * 1e3;
        const answer = (bytes / DAY) * 8 / 1e9;
        return { text: `A recipe site serves ${short(views)} page views a day, and a page weighs ${kb} KB. What is the average bandwidth?`, unit: "Gbit/s", answer, working: [`${short(views)} × ${kb} KB = ${n(bytes / 1e12)} TB a day`, `÷ 100,000 s = ${n(bytes / DAY / 1e6)} MB a second`, `× 8 bits = ${n(answer)} Gbit/s`] };
      },
      () => {
        const tickets = pick([20, 50, 80, 150]) * 1e3;
        const minutes = pick([2, 5, 10]);
        const tries = pick([4, 6, 10]);
        const answer = (tickets * tries) / (minutes * 60);
        return { text: `${n(tickets)} fans all arrive within ${minutes} minutes of a ticket sale opening, and each makes ${tries} requests. How many requests a second?`, unit: "a second", answer, working: [`${n(tickets)} × ${tries} = ${short(tickets * tries)} requests`, `${minutes} minutes = ${minutes * 60} s`, `${short(tickets * tries)} ÷ ${minutes * 60} = ${short(answer)} a second`, "The daily average would have hidden this completely"] };
      },
      () => {
        const readers = pick([10, 30, 60]) * 1e6;
        const reads = pick([10, 20, 40]);
        const hit = pick([80, 90, 95]);
        const rate = (readers * reads) / DAY;
        const answer = rate * (1 - hit / 100);
        return { text: `A newspaper has ${short(readers)} readers a day, ${reads} articles each. The cache answers ${hit}%. How many reads a second still reach the database, on average?`, unit: "a second", answer, working: [`${short(readers)} × ${reads} ÷ 100,000 = ${short(rate)} reads a second`, `${100 - hit}% miss the cache`, `${short(rate)} × ${n((100 - hit) / 100)} = ${short(answer)} a second`] };
      },
      () => {
        const riders = pick([3, 10, 25]) * 1e3;
        const every = pick([2, 4, 5]);
        const answer = riders / every;
        return { text: `${n(riders)} couriers are on the road, and each phone reports its position every ${every} seconds. How many writes a second?`, unit: "a second", answer, working: [`Each courier writes 1 ÷ ${every} = ${n(1 / every)} times a second`, `${n(riders)} × ${n(1 / every)} = ${short(answer)} a second`, "No daily average needed: they all report all the time"] };
      },
    ]),
};

/* ------------------------------------------------------------------ */

const storage: Drill = {
  id: "storage-math",
  kind: "drill",
  title: "How much will it hold?",
  blurb: "Rows, photos, copies and memory. Work out which part of the design needs a warehouse and which would fit on a phone.",
  level: "beginner",
  minutes: 5,
  lesson: "estimation",
  handy: ["1,000 KB = 1 MB, then GB, then TB, then PB", "A year is about 400 days if you round up", "A small row with its indexes: 500 bytes to 1 KB", "A phone photo: about 2 MB"],
  rule: "Items a day × size × days kept × copies. Do the rows and the files **separately**: they usually differ by a factor of a thousand.",
  see: "estimation/5",
  round: () =>
    draw([
      () => {
        const rows = pick([1, 5, 20, 50]) * 1e6;
        const bytes = pick([200, 500, 1000]);
        const answer = (rows * bytes * 365) / 1e12;
        return { text: `A payments log adds ${short(rows)} rows a day at ${n(bytes)} bytes each. How much is that after a year?`, unit: "TB", answer, working: [`${short(rows)} × ${n(bytes)} bytes = ${n((rows * bytes) / 1e9)} GB a day`, `× 365 days = ${n(answer)} TB`] };
      },
      () => {
        const photos = pick([1, 4, 10, 30]) * 1e6;
        const mb = pick([1, 2, 3]);
        const answer = (photos * mb * 365) / 1e9;
        return { text: `People upload ${short(photos)} photos a day at ${mb} MB each. How much does a year of them take, before any copies?`, unit: "PB", answer, working: [`${short(photos)} × ${mb} MB = ${n((photos * mb) / 1e6)} TB a day`, `× 365 = ${n((photos * mb * 365) / 1e6)} TB a year`, `÷ 1,000 = ${n(answer)} PB`] };
      },
      () => {
        const items = pick([20, 50, 200]) * 1e6;
        const kb = pick([1, 2, 5]);
        const hot = pick([10, 20]);
        const answer = (items * kb * (hot / 100)) / 1e6;
        return { text: `A shop has ${short(items)} products, ${kb} KB each. You want the busiest ${hot}% in a cache. How much memory is that?`, unit: "GB", answer, working: [`${short(items)} × ${hot}% = ${short((items * hot) / 100)} products`, `× ${kb} KB = ${n(answer)} GB`, `The whole catalogue would be ${n((items * kb) / 1e6)} GB`] };
      },
      () => {
        const tb = pick([4, 10, 25, 60]);
        const copies = 3;
        const full = pick([60, 70]);
        const disk = pick([2, 4]);
        const answer = Math.ceil((tb * copies) / ((disk * full) / 100));
        return { text: `${tb} TB of data is kept in ${copies} copies. Each machine has a ${disk} TB disk that you don’t fill past ${full}%. How many machines?`, unit: "machines", answer, working: [`${tb} × ${copies} = ${tb * copies} TB in all`, `Usable per machine: ${disk} × ${full}% = ${n((disk * full) / 100)} TB`, `${tb * copies} ÷ ${n((disk * full) / 100)} ≈ ${answer}`] };
      },
      () => {
        const messages = pick([100, 500, 2000]) * 1e6;
        const days = pick([3, 7, 14]);
        const answer = (messages * 1e3 * days * 3) / 1e12;
        return { text: `An event log takes ${short(messages)} events a day of 1 KB each, keeps them for ${days} days, and stores 3 copies. How big is it?`, unit: "TB", answer, working: [`${short(messages)} × 1 KB = ${n(messages / 1e9)} TB a day`, `× ${days} days = ${n((messages / 1e9) * days)} TB`, `× 3 copies = ${n(answer)} TB`] };
      },
      () => {
        const hours = pick([500, 2000, 10000]);
        const gb = pick([3, 5]);
        const answer = (hours * gb * 365) / 1e3;
        return { text: `${n(hours)} hours of video arrive every day. All the versions of one hour add up to ${gb} GB. How much does a year take?`, unit: "TB", answer, working: [`${n(hours)} × ${gb} GB = ${n((hours * gb) / 1e3)} TB a day`, `× 365 = ${n(answer)} TB`, answer >= 1000 ? `That is ${n(answer / 1e3)} PB` : "Still short of a petabyte"] };
      },
    ]),
};

/* ------------------------------------------------------------------ */

const MONTH = 30 * 24 * 60;

const waiting: Drill = {
  id: "uptime-math",
  kind: "drill",
  title: "Nines, waits and queues",
  blurb: "What does 99.95% mean in minutes? How long until the queue is empty? Small sums that settle long arguments.",
  level: "intermediate",
  minutes: 6,
  lesson: "availability",
  handy: ["A month is about 43,000 minutes", "99.9% allows 43 minutes a month", "In series, multiply the availabilities", "In parallel, multiply the failure rates", "Requests in progress = arrivals a second × seconds each"],
  rule: "For high availability, add up the **downtime** instead of multiplying percentages: 99.9% and 99.95% in series lose about 0.1% + 0.05%.",
  see: "availability/2",
  round: () =>
    draw([
      () => {
        const target = pick([99, 99.5, 99.9, 99.95, 99.99]);
        const down = 100 - target;
        const answer = (MONTH * down) / 100;
        return { text: `You promise ${target}% availability. How many minutes may you be down in a month?`, unit: "minutes", answer, within: 1.5, working: [`100 − ${target} = ${n(down)}% of the time`, `43,200 minutes × ${n(down)}% = ${n(answer)} minutes`] };
      },
      () => {
        const parts = pick([4, 5, 8, 10]);
        const each = pick([99.9, 99.95]);
        const down = 100 - each;
        const answer = MONTH * (1 - (each / 100) ** parts);
        return { text: `A request needs ${parts} services, each up ${each}% of the time. How many minutes a month does the whole thing lose?`, unit: "minutes", answer, within: 1.5, working: [`Each is down ${n(down)}% of the time`, `In series that adds up to about ${parts} × ${n(down)} = ${n(parts * down)}%`, `43,200 × ${n(parts * down)}% ≈ ${n(Math.round(answer))} minutes`] };
      },
      () => {
        const each = pick([98, 99, 99.5]);
        const down = 1 - each / 100;
        const answer = (365 * 24 * 60) * down * down;
        return { text: `Two servers are each up ${each}% of the time, fail independently, and either one is enough. How many minutes a year are both down?`, unit: "minutes", answer, within: 1.5, working: [`Both down: ${n(down * 100)}% × ${n(down * 100)}% = ${Number((down * down * 100).toPrecision(3))}%`, `A year is 525,600 minutes`, `× ${Number((down * down * 100).toPrecision(3))}% ≈ ${n(Math.round(answer))} minutes`, "If they share a switch, forget this number"] };
      },
      () => {
        const waitingJobs = pick([60, 120, 300]) * 1e3;
        const incoming = pick([100, 200]);
        const workers = pick([400, 500, 700]);
        const answer = waitingJobs / (workers - incoming) / 60;
        return { text: `${n(waitingJobs)} jobs are waiting. ${incoming} more arrive every second, and the workers finish ${workers} a second. How long until the queue is empty?`, unit: "minutes", answer, within: 1.5, working: [`It shrinks by ${workers} − ${incoming} = ${workers - incoming} a second`, `${n(waitingJobs)} ÷ ${workers - incoming} = ${n(Math.round(waitingJobs / (workers - incoming)))} s`, `≈ ${n(Math.round(answer * 10) / 10)} minutes`] };
      },
      () => {
        const rate = pick([200, 500, 1500]);
        const ms = pick([50, 100, 300]);
        const slow = pick([2, 5]);
        const answer = rate * slow;
        return { text: `A server gets ${n(rate)} requests a second at ${ms} ms each. Its database slows down, and each request now takes ${slow} seconds. How many are in progress at once?`, unit: "requests", answer, working: [`Before: ${n(rate)} × ${ms / 1000} s = ${n((rate * ms) / 1000)} in progress`, `Now: ${n(rate)} × ${slow} s = ${n(answer)}`, "This is why slow dependencies use up connections and memory"] };
      },
      () => {
        const calls = pick([20, 50, 100]);
        const answer = (1 - 0.99 ** calls) * 100;
        return { text: `A page can only be shown once ${calls} services have replied. Any one of them has a 1% chance of a slow reply. On what share of page views is at least one reply slow?`, unit: "%", answer, within: 1.6, working: [`All fast: 0.99 multiplied by itself ${calls} times = ${n(Math.round(0.99 ** calls * 100) / 100)}`, `At least one slow: 1 − ${n(Math.round(0.99 ** calls * 100) / 100)} ≈ ${Math.round(answer)}%`] };
      },
      () => {
        const users = pick([10, 40, 100]) * 1e3;
        const spread = pick([10, 30]);
        const answer = users / spread;
        return { text: `A connection server restarts, and ${n(users)} phones reconnect. You make them spread out evenly over ${spread} seconds. How many connect each second?`, unit: "a second", answer, working: [`${n(users)} ÷ ${spread} s = ${n(Math.round(answer))} a second`, `Without the spread, all ${n(users)} arrive in about one second`] };
      },
    ]),
};

export const drills: Drill[] = [traffic, storage, waiting];
