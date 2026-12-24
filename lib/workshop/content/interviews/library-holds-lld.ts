import type { Interview } from "../../types";

export const interview: Interview = {
  id: "library-holds-lld",
  title: "Object design: holds at a town library",
  kind: "lld",
  level: "Mid",
  minutes: 45,
  summary: "Design the classes behind book holds: who owns what, the tricky moment when a copy comes back, and a change of rules.",
  brief: `A town library lets members place a **hold** on a book. When a copy comes back, the next member in line is told it is waiting for them, and they have three days to collect it before it goes to the next person.

You will design the objects for this in five beats. There is no code to run: write your answer as you would say it in the room, short and decided, with the reason for each choice.

The debrief shows a model answer for each beat and a rubric. Tick only what you actually wrote.`,
  chapters: ["objects-with-purpose/01-start-from-behaviour", "objects-with-purpose/02-drawing-the-lines", "objects-with-purpose/05-things-that-change-state"],
  beats: [
    {
      id: "behaviour",
      title: "Start from what happens",
      minutes: 7,
      prompt: `Before naming any class, list what the system must **do**. Write the main actions as short verb phrases, and who or what starts each one.`,
      rubric: [
        "Lists place a hold, cancel a hold, return a copy, collect a held copy, and let a hold expire.",
        "Names who starts each action (member, desk staff, the clock).",
        "Notices that expiry is started by time passing, not by a person.",
      ],
      model: `- A **member** places a hold on a title, and can cancel it.
- **Desk staff** check a copy back in.
- When a copy is checked in, the system **offers** it to the first member waiting for that title.
- The member **collects** the copy within three days.
- If they do not, the **clock** expires the offer and the copy is offered to the next member.

Expiry is the easy one to forget, because no person starts it.`,
    },
    {
      id: "owners",
      title: "Give each action an owner",
      minutes: 10,
      prompt: `Now name the classes. For each action above, say which object owns it and what it needs to know. Keep the list short.`,
      rubric: [
        "Separates a Title (the book) from a Copy (one physical item).",
        "Has a queue of holds owned per title, not one global list.",
        "Puts the 'who is next' rule inside the queue rather than in a controller.",
        "Keeps notification (email, text) out of the core objects, behind an interface.",
      ],
      model: `- **Title**: the book as a work. Owns a **HoldQueue**.
- **Copy**: one physical item, with a state: on shelf, on loan, held for someone.
- **Hold**: a member's place in line for a title, with when it was placed and its state (waiting, offered, collected, expired, cancelled).
- **HoldQueue**: ordered holds for one title. Owns "who is next" and "offer this copy".
- **Notifier**: an interface the queue calls to tell a member. Email or text sit behind it.

The queue owns the rule about who is next, so the desk code never reaches inside it.`,
    },
    {
      id: "return-flow",
      title: "Walk through a return",
      minutes: 10,
      prompt: `A copy of a title with three members waiting is checked in. Walk through the calls between your objects, in order. Then say what happens if the first member's offer expires.`,
      rubric: [
        "The copy is set aside for exactly one hold and changes state.",
        "The offer records a deadline, three days ahead.",
        "Expiry moves to the next waiting hold and offers the same copy.",
        "Handles the queue running out: the copy goes back on the shelf.",
      ],
      model: `1. Desk calls \`copy.checkIn()\`. The copy asks its title's queue: \`queue.offer(copy, now)\`.
2. The queue takes the first **waiting** hold, marks it **offered** with \`deadline = now + 3 days\`, and links it to the copy. The copy is now **held**.
3. The queue calls \`notifier.tell(member, "ready to collect")\`.

When the deadline passes, a daily job calls \`queue.expireOffers(now)\`. The expired hold becomes **expired**, and the queue offers the same copy to the next waiting hold. If nobody is waiting, the copy goes back **on shelf**.`,
    },
    {
      id: "change",
      title: "A change of rules",
      minutes: 10,
      prompt: `The library adds **priority members**: teachers' holds for class sets jump ahead of ordinary holds, but among themselves keep the order they were placed in. What changes in your design, and what stays the same?`,
      rubric: [
        "Changes only the queue's ordering rule, not the desk or copy code.",
        "Makes the ordering a swappable policy (a strategy) rather than if-statements in many places.",
        "Keeps first-come order within each priority level.",
        "Mentions a test that pins down the new order.",
      ],
      model: `Only **who is next** changes, and the queue owns that. I would pull the ordering into a small \`HoldOrder\` policy that the queue uses: \`sort by (priority, placedAt)\`. The default policy is just \`placedAt\`.

The copy, the desk and the notifier do not change at all. A test places an ordinary hold, then a teacher's hold, then checks that \`offer\` goes to the teacher.`,
    },
    {
      id: "edges",
      title: "What could go wrong",
      minutes: 8,
      prompt: `Name the edge cases you would test first, and any place where two things could happen at once.`,
      rubric: [
        "Two copies come back at once for the same queue: each goes to a different member.",
        "A member cancels while their offer is live: the copy moves on at once.",
        "A member with two holds on the same title is prevented or handled.",
        "Expiry and collection racing at the deadline has one defined winner.",
      ],
      model: `- Two copies return together: the queue must offer them to two **different** holds, so \`offer\` takes the next *waiting* hold, not the first one.
- A member cancels an **offered** hold: the copy goes to the next member straight away, not after the deadline.
- One member places two holds on one title: refuse the second.
- The member arrives at the desk as the expiry job runs: decide that collection before the deadline wins, and make both steps check the hold's state inside one transaction.`,
    },
  ],
};
