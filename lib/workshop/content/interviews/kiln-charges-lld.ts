import type { Interview } from "../../types";

export const interview: Interview = {
  id: "kiln-charges-lld",
  title: "Object design: firing charges at a pottery studio",
  kind: "lld",
  level: "Junior",
  minutes: 40,
  summary: "Design the objects that price a pottery studio's kiln firings: values checked at the door, price rules you can swap, a cap, and prices that change on a date.",
  brief: `A community pottery studio fires its users' work in two electric kilns. Someone hands in a piece, a technician measures its height, and it goes on a shelf for the next firing. Every piece is fired twice: a **bisque** firing to harden the clay, and later a **glaze** firing.

The studio charges for each piece in each firing. Today's price list:

| Height | Bisque | Glaze |
| --- | --- | --- |
| up to 10 cm | 1.50 | 2.00 |
| over 10 cm, up to 20 cm | 3.00 | 4.00 |
| over 20 cm, up to 35 cm | 5.00 | 7.00 |

Members get 20% off; people on a taster course pay the full price. Nobody pays more than 25.00 for one firing, however many pieces they put in. Nothing taller than 35 cm fits the kilns.

You will design the objects for this in five parts. There is no code to run: write your answer as you would say it in the room, short and decided, with the reason for each choice.

The debrief shows a model answer for each part and a rubric. Tick only what you actually wrote.`,
  chapters: ["objects-with-purpose/01-start-from-behaviour", "objects-with-purpose/04-rules-you-can-swap", "objects-with-purpose/07-making-things-properly"],
  beats: [
    {
      id: "behaviour",
      title: "Start from what happens",
      minutes: 6,
      prompt: `Before naming any class, list what the system must **do**. Write the main actions as short verb phrases, and say who starts each one.`,
      rubric: [
        "Lists handing in a piece, measuring it, loading a firing, firing it and charging for it.",
        "Names who starts each action: the potter, the technician, the studio manager.",
        "Notices that a piece is charged twice, once per firing, so a charge belongs to a piece in a firing, not to the piece alone.",
        "Asks at least one rule question the brief leaves open, such as whether a piece that cracks in the kiln is still charged.",
      ],
      model: `- A **potter** hands in a piece. The **technician** measures its height and refuses it if it will not fit.
- The technician **loads** pieces into a firing of one kind, bisque or glaze, and **fires** it.
- The studio **charges** each person for their pieces in that firing.
- The **studio manager** changes the price list.

A piece is charged twice in its life, once in each firing, so a charge belongs to *a piece in a firing*.

Questions worth asking: is a piece that cracks in the kiln still charged? (Say yes: it used the space.) Is the charge made when the kiln is loaded or when it is fired? (When fired, so a piece taken back out costs nothing.)`,
    },
    {
      id: "values",
      title: "Values, things, and the door",
      minutes: 8,
      prompt: `Name the classes. Say which are **values** (equal when their parts are equal, never changed once made) and which are **things** with an identity that lasts. Where are bad inputs refused?`,
      rubric: [
        "Makes money a value in whole pence, never a floating-point number.",
        "Makes the height a value in whole millimetres that refuses zero or negative heights when it is made.",
        "Puts 'does it fit?' on the kiln, since a bigger kiln would change it, rather than in the height.",
        "Treats the potter, the piece and the firing as things compared by id.",
        "Works out the size band from the height in one place.",
      ],
      model: `Values, frozen once made:
- **Money**: whole pence, so 1.50 is \`Money(150)\`. Floating point cannot hold 0.10 exactly, and a penny out on a bill becomes an argument at the counter.
- **Height**: whole millimetres, so the band edges are exact: 100 mm is small, 101 mm is medium. It refuses zero and negative values when it is made, and answers \`band()\`: small, medium or large.
- **FiringKind**: bisque or glaze.

Things, each with an id that never changes:
- **Potter**: who pays, and whether they are a member or on a taster course.
- **Piece**: its owner and its height, measured once at hand-in, so both firings charge for the same measurement.
- **Firing**: a kiln, a date, a kind and the pieces loaded into it.
- **Kiln**: knows its own maximum height, 350 mm today, and refuses a piece that does not fit. A larger kiln next year changes one number in one place.

Checking at the door means the price code can trust every height it is given.`,
    },
    {
      id: "price-rule",
      title: "The price rule",
      minutes: 10,
      prompt: `Design how a piece in a firing gets its price, and how a person's bill for one firing is worked out. Prices change a few times a year, so show where a change would go.`,
      rubric: [
        "Has one rule interface (a price for a charge line, and a description) instead of if statements spread around.",
        "Keeps the price table as data: band and firing kind to pence.",
        "Applies the member discount as a wrapper around the base rule, not inside it.",
        "Puts the 25.00 cap on the person's bill for the firing, not on each piece.",
        "Shows each line and the cap on the bill, so a member can check it.",
      ],
      model: `\`\`\`text
interface PriceRule
    price(line: ChargeLine) -> Money
    describe() -> text

ChargeLine: band, firing kind, member or taster       (a value)

TablePrice(table)           (medium, glaze) -> 400
MemberDiscount(20%, rule)   asks the inner rule, takes 20% off for members
\`\`\`

A **Bill** for one person and one firing holds the lines, adds them up and applies the **cap**: \`min(total, 2500)\`. The cap cannot live in a per-piece rule, because no single piece knows the person's total.

Trace: a member puts two medium pieces and one large piece in a glaze firing. Lines: 320, 320 and 560 after 20% off, total 1200, under the cap: 12.00. With eight large pieces: 8 × 560 = 4480, capped at 2500.

The bill prints every line with its description and then the cap, so the member can see why 44.80 became 25.00.`,
    },
    {
      id: "change",
      title: "Prices that change on a date",
      minutes: 10,
      prompt: `Two changes arrive. For an open-studio fortnight, 1 to 14 June, every glaze firing costs a third less, and then prices go back. And some of last May's bills are disputed, so the studio must be able to show what any old firing cost and why. What changes in your design?`,
      rubric: [
        "Keeps every price list with the date it starts, rather than overwriting the current one.",
        "Chooses the list by the firing's date, not the day the bill is printed.",
        "Adds the reduction as one more wrapper and fixes the order: discounts on each line, then the total, then the cap.",
        "States how a third of a price is rounded to whole pence, and in whose favour.",
        "Lets the manager change settings (numbers and dates), not code.",
      ],
      model: `Keep a **PriceBook**: every price list with the date it takes effect. To price a firing, take the list in force on the **firing's** date. Last May's firings still find last May's list, so a disputed bill can be printed again exactly, with the same descriptions.

The fortnight is a list that starts on 1 June, and the normal list starts again on 15 June. Its rule is one more wrapper: \`GlazeReduction(1/3, MemberDiscount(20%, TablePrice(...)))\`.

A third off rarely leaves whole pence. A member's medium glaze is 400 − 80 = 320, and two thirds of 320 is 213.33. Decide once and write it down: round each line down to a whole penny, in the customer's favour, so 213. Then add the lines, then apply the cap.

The manager edits numbers and dates in a form. The code that turns those settings into rules fixes the order of the wrappers, so nobody can get it wrong by editing a spreadsheet.`,
    },
    {
      id: "tests",
      title: "Tests you would write first",
      minutes: 6,
      prompt: `Which tests would you write first? Give the input and the answer you expect for each.`,
      rubric: [
        "Tests the band edges in millimetres: 100 mm is small and 101 mm is medium.",
        "Tests the kiln's limit: 350 mm fits and 351 mm is refused.",
        "Tests the cap: a bill under 25.00 is unchanged and one over is capped.",
        "Tests the date edge: a firing on 14 June gets the reduction and one on 15 June does not.",
        "Checks that the price and the description come from the same rule objects.",
      ],
      model: `| Case | Expect |
| --- | --- |
| 100 mm, bisque, taster | 1.50: 100 mm is still small |
| 101 mm, bisque, taster | 3.00: medium |
| 351 mm at the counter | refused: it does not fit the kiln |
| member, eight large pieces, glaze | 25.00, capped from 44.80 |
| member, medium, glaze, fired 14 June | 2.13 |
| the same, fired 15 June | 3.20 |
| reprint a bill from last May | the same lines and total as the original |

And one test that builds rules from settings and checks that the description names every part: the base price, the member discount and the reduction.`,
    },
  ],
};
