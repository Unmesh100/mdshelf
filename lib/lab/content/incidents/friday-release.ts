import { scene, vary } from "../../scene";
import type { Incident } from "../../types";

const start = scene({
  nodes: {
    guests: { kind: "users", at: [0, 0], count: 9, label: "Guests" },
    lb: { kind: "balancer", at: [1, 0] },
    old: { kind: "server", at: [2, -0.9], label: "3 servers", sub: "release 117", load: 45, state: "hot", tag: { text: "“no column phone”", tone: "bad" } },
    fresh: { kind: "server", at: [2, 0.9], label: "3 servers", sub: "release 118", tone: "green", load: 45 },
    db: { kind: "db", at: [3.4, -0.9], label: "Bookings", tag: { text: "column phone dropped", tone: "warn" } },
    texts: { kind: "worker", at: [4.7, -0.9], label: "Door codes by text", sub: "due at 18:00", icon: "chat", tag: { text: "“no column phone”", tone: "bad" } },
  },
  links: ["guests <> lb", "lb > old", "lb > fresh", "old x> db", "fresh <> db @x", "texts x> db"],
  flows: ["req+res 1.8: guests > lb", "req+bad 1: lb > old", "req+res 1: lb > fresh", "req+res 0.8: fresh > db", "bad 0.8: old > db !", "bad 0.3: texts > db !"],
});

const widened = vary(start, {
  nodes: {
    old: { state: undefined, tag: undefined },
    db: { sub: "old column and new table", tag: { text: "both kept in step", tone: "good" } },
    texts: { tag: undefined },
  },
  links: ["old <> db", "texts <> db"],
  flows: ["req+res 1.8: guests > lb", "req+res 2: lb > old|fresh", "req+res 0.8: old > db", "req+res 0.8: fresh > db", "req+res 0.3: texts > db"],
  note: { title: "In this order", rows: ["1  add phone, empty", "2  copy every change across", "3  fill in the old rows", "4  weeks later: drop it"] },
});

const back = vary(start, {
  nodes: {
    fresh: { sub: "release 117 again", tone: undefined, state: "hot", tag: { text: "“no column phone”", tone: "bad" } },
  },
  links: ["fresh x> db @x"],
  flows: ["req+bad 1.8: guests > lb", "req+bad 2: lb > old|fresh", "bad 0.8: old > db !", "bad 0.8: fresh > db !", "bad 0.3: texts > db !"],
});

const onwards = vary(start, {
  nodes: {
    old: { sub: "release 118", tone: "green", state: undefined, tag: undefined },
    db: { tag: { text: "nothing older runs on it", tone: "warn" } },
  },
  links: ["old <> db"],
  flows: ["req+res 1.8: guests > lb", "req+res 2: lb > old|fresh", "req+res 0.8: old > db", "req+res 0.8: fresh > db", "bad 0.4: texts > db !"],
});

const restored = vary(start, {
  nodes: {
    old: { state: undefined, tag: undefined },
    fresh: { sub: "release 117 again", tone: undefined },
    db: { sub: "as it was at 03:00", tag: { text: "310 bookings missing", tone: "bad" } },
    texts: { tag: undefined },
    backup: { kind: "store", at: [3.4, -2.4], label: "Last night’s backup", sub: "45 minutes to restore" },
  },
  links: ["old <> db", "texts <> db", "backup > db"],
  flows: ["req+res 1.4: guests > lb", "req+res 1.4: lb > old|fresh", "write 1: backup > db", "req+res 0.5: old > db", "req+res 0.5: fresh > db", "req+res 0.3: texts > db"],
  note: { title: "Friday, on this database", rows: [["03:00–17:35", "never happened"], ["from 17:35", "back to normal"]] },
});

const halved = vary(start, {
  nodes: {
    old: { state: "off", load: 0, tag: "no traffic" },
    fresh: { load: 90, state: "hot", tag: { text: "carrying all of Friday", tone: "warn" } },
  },
  links: ["lb .. old", "old .. db"],
  flows: ["req+res 1.8: guests > lb", "req+res 2: lb > fresh", "req+res 1.6: fresh > db", "bad 0.4: texts > db !"],
});

export const fridayRelease: Incident = {
  kind: "incident",
  id: "friday-release",
  title: "The Friday release",
  blurb: "A release has stopped halfway and half of all bookings fail. Forward, back, or something else?",
  level: "intermediate",
  minutes: 5,
  lesson: "deploys",
  brief: [
    "On Friday at 16:40, release 118 of a holiday-cottage site starts going out, one server at a time. By 16:47 **half of all bookings** end on an error page, and the rollout has paused itself with three of the six servers done.",
    "The errors come from the servers still on 117. Release 118 began by tidying the database: phone numbers moved to a table of their own, and the column `phone` was dropped. At 18:00 another team’s program texts tonight’s guests their door codes. It reads `phone` too, and its test run has failed.",
  ],
  ask: "Which way out do you take?",
  gauges: [
    { key: "fail", label: "Failed bookings", unit: "%", warn: 1, bad: 10 },
    { key: "mins", label: "Time to repair", unit: "min", warn: 15, bad: 30 },
    { key: "codes", label: "Door codes sent", unit: "%", warn: 99, bad: 90 },
    { key: "lost", label: "Bookings lost", warn: 1, bad: 50 },
  ],
  start: { scene: start, values: { fail: 50, mins: "–", codes: 0, lost: 0 } },
  options: [
    {
      text: "Put the phone column back, filled from the new table and kept in step with it by the database",
      verdict: "best",
      title: "Both shapes exist, so everybody works",
      why: [
        "Adding a column is quick and disturbs nobody. A trigger copies every change across, and a script fills in the existing rows, tonight’s guests first. Six minutes later 117, 118 and the texting program all find what they ask for.",
        "Now you can finish the rollout or go back, in peace. The old column goes in a later release, weeks from now, when nothing reads it. Making the change this way from the start is called **expand and contract**.",
      ],
      scene: widened,
      values: { fail: 0, mins: 6, codes: 100, lost: 0 },
    },
    {
      text: "Roll the three new servers back to 117, so that all six run the version that worked at lunchtime",
      verdict: "bad",
      title: "Now all six ask for a column that’s gone",
      why: [
        "Going back first is a good habit, and the code did go back. The database didn’t. Three servers were failing before, and now **every booking** does.",
        "Before a release, ask what the old version would find if you had to return to it. After a dropped column, the answer is an error.",
      ],
      scene: back,
      values: { fail: 100, mins: "never", codes: 0, lost: 0 },
    },
    {
      text: "Let the rollout finish, so that all six servers run 118 and look for phone numbers in the new place",
      verdict: "ok",
      title: "The site works, the door codes don’t",
      why: [
        "Eight minutes later every server knows the new table and bookings go through. If the website were the only reader, this would be a fair choice.",
        "The texting program isn’t part of the release and still reads `phone`, so at 18:00 **nobody gets a door code**. There is no way back either. If 118 turns out to have a fault of its own, 117 can’t run on this database.",
      ],
      scene: onwards,
      values: { fail: 0, mins: 8, codes: 0, lost: 0 },
    },
    {
      text: "Restore last night’s backup of the database, and put the three new servers back on 117",
      verdict: "bad",
      title: "The cure costs a day of bookings",
      why: [
        "The restore takes 45 minutes, and nobody can book in the meantime. The backup is from three in the morning, so the **310 bookings** made since then are gone, while the guests have the confirmation in their inbox.",
        "No phone number was ever lost. They are all in the new table. Keep a restore for data that you can’t get back in any other way.",
      ],
      scene: restored,
      values: { fail: 0, mins: 45, codes: 94, lost: 310 },
    },
    {
      text: "Take the three failing servers out of the balancer, and get through the evening on the other three",
      verdict: "ok",
      title: "Quick relief, on half the servers",
      why: [
        "This is a good first minute. The failing servers get no more guests, and most of the errors stop. But three servers now carry a Friday evening that was meant for six. At **90% busy** requests queue up, and some bookings time out.",
        "It does nothing for the door codes. Use it while somebody prepares the real repair, and don’t go home on it.",
      ],
      scene: halved,
      values: { fail: 4, mins: 1, codes: 0, lost: 0 },
    },
  ],
  takeaway: "During a release two versions of the code share one database. Add the new shape first, move every reader over, and drop the old shape in a later release.",
  see: "deploys/9",
};
