import type { Interview } from "../../types";

export const interview: Interview = {
  id: "canal-lock-lld",
  title: "Object design: a powered canal lock",
  kind: "lld",
  level: "Senior",
  minutes: 50,
  summary: "Design the control objects for a canal lock: who sends which events, a state table that cannot open both gates, a water-saving rule, announcements, and two keepers at once.",
  brief: `A canal trust is fitting powered gates and paddles to a busy lock, worked by a volunteer lock keeper from a panel at each end, and wants the control software designed.

A lock is a chamber between a higher and a lower stretch of canal, with a gate at each end. Each gate has **paddles**: small sluices that let water in or out. To take a boat **up**: with the chamber low, open the bottom gate, the boat goes in, close the gate, open the top paddles until the chamber is level with the upper canal, open the top gate, and the boat leaves. Going **down** is the same in reverse. Boats wait at both ends.

Three rules matter most. A gate may only open when the water is level on both sides of it. The two gates are never open at once. And water is precious: every time the chamber is filled and emptied, a lockful of water runs downhill for good.

You will design the objects in five beats. Write your answers as you would say them in the room, short and decided, with the reason for each choice.

The debrief shows a model answer for each beat and a rubric. Tick only what you actually wrote.`,
  chapters: ["objects-with-purpose/01-start-from-behaviour", "objects-with-purpose/04-rules-you-can-swap", "objects-with-purpose/05-things-that-change-state", "objects-with-purpose/06-letting-others-know"],
  beats: [
    {
      id: "senders",
      title: "What happens, and who says so",
      minutes: 8,
      prompt: `List the events at this lock and **who or what** sends each one. Include the ones no person starts.`,
      rubric: [
        "Lists boats arriving at either end, going in and coming out, gates and paddles opening and closing, and the chamber becoming level.",
        "Names the senders: the boater, the keeper at a panel, the level sensors, the clock and the equipment.",
        "Treats 'the chamber is level' as an event from a sensor, not something the software assumes after a fixed time.",
        "Includes faults: a sensor that stops reporting, a gate that will not move, a power cut.",
      ],
      model: `| Event | Sent by |
| --- | --- |
| a boat arrives at the top or the bottom and joins the queue | the boater at a call point, or the keeper |
| open or close a gate; open or close paddles | the keeper, at either panel |
| the boat is clear of the gateway | a light beam across it, or the keeper |
| the chamber is level with the upper or lower canal | the level sensors |
| a fill is taking too long; a called boat has not moved | the clock |
| a gate is jammed, a sensor is silent, the power failed | the equipment |

The sensors and the clock are senders just like the keeper. The software must never decide the chamber is full because eight minutes have passed. It waits for the sensors, and treats "twelve minutes and still not level" as a fault.`,
    },
    {
      id: "states",
      title: "The lock's states",
      minutes: 12,
      prompt: `Write the lock's states and the moves between them as a table. Then explain how your design makes it impossible to open both gates at once.`,
      rubric: [
        "Writes a from, event, to table with named states, rather than a set of yes-or-no flags.",
        "Has no state in which both gates are open, so the dangerous case cannot even be expressed.",
        "Makes filling and emptying states of their own, left only when a sensor reports level.",
        "Attaches actions to moves, such as opening the top paddles when filling starts, not to states.",
        "Has an out-of-service state that every state can reach on a fault, and a guard that a gate closes only when the gateway is clear.",
      ],
      model: `Five yes-or-no flags (each gate open, each set of paddles open, chamber full) give 2⁵ = 32 combinations, and most of them are dangerous or meaningless. Name the safe situations instead:

| From | Event | To | Action |
| --- | --- | --- | --- |
| low, bottom open | close bottom gate | low, closed | |
| low, closed | open bottom gate | low, bottom open | |
| low, closed | fill | filling | open top paddles |
| filling | level with top (sensor) | high, closed | close top paddles |
| high, closed | open top gate | high, top open | |
| high, top open | close top gate | high, closed | |
| high, closed | empty | emptying | open bottom paddles |
| emptying | level with bottom (sensor) | low, closed | close bottom paddles |
| any | fault | out of service | close all paddles, page maintenance |
| out of service | keeper resets, sensors agree | low or high, closed | |

There is no state with both gates open, so no sequence of buttons can reach one. A gate can only open from a closed state at its own level. Every change goes through one \`apply(event)\` method, which refuses any pair not in the table and records each move in a history. One guard sits beside the table: a gate may close only when the beam says the gateway is clear.`,
    },
    {
      id: "next-boat",
      title: "Who goes next",
      minutes: 10,
      prompt: `Boats wait at both ends. Design the rule that picks the next boat so that it saves water but no boat waits for ever. The trust expects to change this rule.`,
      rubric: [
        "Prefers a boat on the side the chamber is already level with.",
        "Explains the saving with the water: two boats in opposite directions share one lockful, two in the same direction use two.",
        "Puts a limit on waiting, such as a longest wait after which a boat goes next.",
        "Makes the choice a separate policy object that the lock asks, with the queues, the level and the time passed in.",
        "Keeps the policy from moving anything itself: it only names a boat.",
      ],
      model: `A **NextBoatPolicy** answers one question: \`choose(level, topQueue, bottomQueue, now) -> boat or none\`. The lock asks it whenever the chamber is closed and empty of boats, then works the lock for the boat it names. The policy never touches a gate.

The default policy:
1. If a boat at either end has waited more than 30 minutes, take whichever has waited longest.
2. Otherwise take the first boat on the side the chamber is level with: a full chamber takes a boat going down, an empty one a boat going up.
3. Otherwise take the first boat at the other end, which costs one fill or empty with nobody in the chamber.

Why it saves water: a boat going up needs one fill. If the next boat also goes up, the chamber must be emptied with nobody in it and filled again, so two boats cost two lockfuls. If the next boat goes down, the water already in the chamber takes it down, so two boats cost one lockful.

The 30-minute rule stops a steady stream in one direction from starving the other. When the trust changes the rule, say for a summer drought, a new policy class replaces this one and nothing else changes.`,
    },
    {
      id: "announce",
      title: "Letting others know",
      minutes: 8,
      prompt: `The screen for waiting boaters, the trust's water log, the maintenance team and the next lock upstream all want to hear what happens here. How does the lock tell them without depending on them?`,
      rubric: [
        "The lock announces events named after what happened, such as ChamberFilled or BoatPassed, and does not call each listener by name.",
        "Sends a frozen copy of the facts (time, direction, boat), not the lock object itself.",
        "Catches a failing listener so that a broken screen or water log never stops a gate.",
        "Writes events that must not be lost, such as faults and water used, to a stored log as part of saving the move, rather than only announcing them in memory.",
      ],
      model: `The lock does not know who listens. After each move it announces a fact, in the past tense, as a frozen value:
- \`BoatPassed(boat, direction, at)\`
- \`ChamberFilled(at)\` and \`ChamberEmptied(at)\`
- \`LockFaulted(reason, at)\`

The boaters' screen shows the queue and "your turn". The water log counts fills. Maintenance is paged on faults. The next lock up is told a boat is on its way.

A listener that throws is caught and logged, so a broken screen never holds a gate halfway. But announcements in memory vanish if the panel restarts, and the trust must report its water use and every fault. So those events are written to a stored log in the same step as saving the move, and the water log and the pager read that log from their last position, skipping events they have already handled.`,
    },
    {
      id: "failure",
      title: "Two keepers, a stuck sensor, a power cut",
      minutes: 12,
      prompt: `Both panels can be used at once. A level sensor can stick. The power can go off halfway through a fill. Say what happens in each case and how your design keeps the lock safe.`,
      rubric: [
        "Sends every command through the one lock object, applied one at a time, so two panels cannot act on the same state together.",
        "Refuses a command based on a state that has since changed, and shows the keeper the new state.",
        "Turns 'not level after the expected time' into a fault, so a sensor stuck on 'not level' cannot stall the lock silently.",
        "Does not let software be the only guard against a sensor that wrongly reports level: compares two sensors, or relies on an interlock in the gate itself.",
        "After a restart, reads the real positions and levels and starts out of service until a keeper confirms, instead of trusting the last saved state.",
      ],
      model: `**Two panels.** Commands from both panels go into one queue for the lock and are applied one at a time. Each command carries the state the panel was showing: "open top gate, seen at: high, closed". If the lock has moved on since, the command is refused and the panel shows the new state. The keeper at the bottom therefore cannot act on a chamber the keeper at the top has just started emptying.

**A stuck sensor.** A fill normally takes six to eight minutes. If the sensor sticks on "not level", the clock sends \`fill overdue\` at twelve minutes, which in the filling state leads to out of service: paddles closed, maintenance paged. A sensor stuck on "level" is the dangerous one, because it would let a gate open against a head of water. So read a sensor on each side of every gate and require both to agree, and keep the gate's own interlock, which will not drive a gate open while the levels differ by more than a few centimetres. Software is one guard, not the only one.

**A power cut.** On restart the software does not trust its saved state: it said "filling", but someone may have wound the paddles shut by hand. It reads the gate and paddle positions and both levels, starts in out of service, and waits for a keeper to confirm before normal working resumes. The stored event log shows what was happening when the power went.`,
    },
  ],
};
