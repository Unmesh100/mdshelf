import type { Quiz } from "../../types";

export const quiz: Quiz = {
  id: "problem-patterns",
  title: "Problem Patterns: spotting the pattern",
  book: "problem-patterns",
  about: "Thirty questions, two per chapter, on when each pattern fits, why it works and the slips that break it, from two indices to bit tricks.",
  questions: [
    {
      id: "q01",
      q: `What does this print?

\`\`\`python
def count_pairs(weights, limit):
    left, right = 0, len(weights) - 1
    count = 0
    while left < right:
        if weights[left] + weights[right] <= limit:
            count += right - left
            left += 1
        else:
            right -= 1
    return count

print(count_pairs([2, 4, 5, 7, 9], 11))
\`\`\``,
      options: ["`2`", "`4`", "`6`", "`10`"],
      answer: 2,
      explain: "When a pair fits, every item between the two indices also fits with `weights[left]`, so one step counts `right - left` pairs. The pairs are 2 with 4, 5, 7 and 9, then 4 with 5 and 7: six in all. Answering 2 counts one pair per fitting step instead of a whole row.",
      see: "01-two-indices",
    },
    {
      id: "q02",
      q: "You are finding the heaviest pair of sorted parcel weights that fits under a limit. The lightest and heaviest remaining parcels fit together. Which move is right?",
      options: [
        "Record the total and move `right` down, because the heaviest parcel has now been used up.",
        "Record the total and move both indices, since both parcels have been paired.",
        "Move `left` up, because the heaviest parcel is too heavy for every other remaining parcel.",
        "Record the total and move `left` up: the lightest parcel has met its best partner.",
      ],
      answer: 3,
      explain: "A fit settles the left parcel: its partner is the heaviest one left, so it can do no better. It says nothing about the right parcel, which may still pair with a heavier left one, so moving both indices can skip the best answer.",
      see: "01-two-indices",
    },
    {
      id: "q03",
      q: "An elastic window finds the longest run of days within a budget. Why does it give wrong answers once some days can be refunds (negative costs)?",
      options: [
        "A longer window can now cost less, so shrinking an over-budget window may throw the answer away.",
        "Negative costs can push the running total below zero, which the budget check cannot handle.",
        "The left end would have to move backwards, which makes the loop slower but still correct.",
        "Elastic windows only work on whole numbers of days, so a fixed-width window is needed instead.",
      ],
      answer: 0,
      explain: "The method relies on a monotone rule: adding items never makes a window cheaper, so an over-budget window can only be fixed by dropping items on the left. Refunds break that promise, and the code still runs but returns the wrong length.",
      see: "02-sliding-windows",
    },
    {
      id: "q04",
      q: `This version of the playlist problem returns \`3\` for \`["A", "B", "B", "A"]\`, but no run longer than 2 has every artist different. What is the bug?

\`\`\`python
def longest_fresh_run(artists):
    last_seen = {}
    start = best = 0
    for end, artist in enumerate(artists):
        if artist in last_seen:
            start = last_seen[artist] + 1
        last_seen[artist] = end
        best = max(best, end - start + 1)
    return best
\`\`\``,
      options: [
        "`last_seen[artist] = end` must come before the `if`, or repeats are missed.",
        "The length is `end - start`, so the `+ 1` counts one song too many.",
        "The `if` should be a `while` that shrinks the window one song at a time.",
        "It trusts a stale position, so `start` moves backwards when the second `A` arrives.",
      ],
      answer: 3,
      explain: "The first `A` is already outside the window, so jumping to just after it moves `start` back to 1, and the window holds both `B`s again. An entry only counts if its position is at or after `start`; moving the assignment first would make every artist match itself.",
      see: "02-sliding-windows",
    },
    {
      id: "q05",
      q: `What does this print?

\`\`\`python
def two_invoices(amounts, payment):
    seen = {}
    for j, amount in enumerate(amounts):
        i = seen.get(payment - amount)
        if i:
            return (i, j)
        seen[amount] = j
    return None

print(two_invoices([4, 9, 6, 1], 10))
\`\`\``,
      options: ["`(0, 2)`", "`(1, 3)`", "`None`", "`(2, 0)`"],
      answer: 1,
      explain: "When 6 arrives, the lookup finds 4 at position 0, but `if i:` treats 0 as false and carries on, so the first match reported is 9 and 1. Testing `if i is not None:` would give `(0, 2)`.",
      see: "03-hash-lookups",
    },
    {
      id: "q06",
      q: "To flag two charges that differ by at most `t` pence, you put each amount in bucket `amount // (t + 1)`. Which buckets must a new charge check?",
      options: [
        "Only its own bucket, because every match shares a bucket.",
        "Its own bucket and the one below, since earlier charges have smaller amounts.",
        "Every bucket within `t` of its own, because a bucket is only one penny wide.",
        "Its own bucket and the one on each side, checking the actual difference for the neighbours.",
      ],
      answer: 3,
      explain: "Two amounts in one bucket always match, two buckets apart never match, and neighbouring buckets might, so three buckets are enough. Checking only its own bucket misses pairs that straddle a boundary, such as 899 and 905 with `t = 10`.",
      see: "03-hash-lookups",
    },
    {
      id: "q07",
      q: `This should count the runs of days whose net change is exactly \`target\`. For \`[1, -1, 1, -1]\` and a target of 0 it prints \`2\`, but the right answer is 4. What is missing?

\`\`\`python
def runs_with_total(changes, target):
    seen = {}
    total = count = 0
    for c in changes:
        total += c
        count += seen.get(total - target, 0)
        seen[total] = seen.get(total, 0) + 1
    return count
\`\`\``,
      options: [
        "The map should start as `{0: 1}`, so runs from the first day are counted.",
        "The current total should be added to the map before looking up its partner.",
        "A sliding window should be used instead, since the target is 0.",
        "The map should store the first position of each total, not a count.",
      ],
      answer: 0,
      explain: "A run from the first day is the current total minus the total before any day, which is 0, so that boundary must be in the map from the start. Adding the current total before the lookup is a different slip: it pairs a boundary with itself.",
      see: "04-running-totals",
    },
    {
      id: "q08",
      q: "You want the longest run of days whose net change is exactly `target`, using running totals and a map. What should the map hold for each total?",
      options: [
        "The latest boundary where that total appeared.",
        "How many times that total has appeared.",
        "The largest running total seen so far.",
        "The first boundary where that total appeared.",
      ],
      answer: 3,
      explain: "A run ending at a boundary is longest when it starts at the earliest matching boundary, so the first position is kept and never overwritten. Storing the latest position is right for the shortest run, and a count is right for counting runs.",
      see: "04-running-totals",
    },
    {
      id: "q09",
      q: `What does this print?

\`\`\`python
def rooms_needed(meetings):
    events = []
    for start, end in meetings:
        events.append((start, 1))
        events.append((end, -1))
    events.sort(key=lambda e: e[0])
    in_use = most = 0
    for _, change in events:
        in_use += change
        most = max(most, in_use)
    return most

print(rooms_needed([[10, 11], [10, 12], [9, 10]]))
\`\`\``,
      options: ["`1`", "`2`", "`3`", "`4`"],
      answer: 2,
      explain: "Sorting by time alone keeps the input order at ties, so both starts at 10 are counted before the end at 10 and the count briefly reaches 3. Only two rooms are needed; sorting the whole tuples puts `-1` before `1` and processes ends first.",
      see: "05-intervals",
    },
    {
      id: "q10",
      q: "Using half-open intervals `[start, end)`, as the book does, how should two outages `[9, 10)` and `[10, 11)` be treated?",
      options: [
        "They do not overlap, but they merge into one outage, `[9, 11)`.",
        "They overlap, because both of them include the moment 10.",
        "They neither overlap nor merge, as no moment is shared.",
        "They overlap, but stay separate when outages are joined.",
      ],
      answer: 0,
      explain: "With an open end, the first outage stops just before 10 and the second begins at 10, so neither covers a moment the other does. The service is still down without a break from 9 to 11, so a union of outages joins intervals that touch.",
      see: "05-intervals",
    },
    {
      id: "q11",
      q: "For the shuttle problem, binary search runs over seat counts from the largest group up to the total of all groups. What goes wrong if you start the range at 1 instead?",
      options: [
        "Nothing: it only adds a few extra guesses, since the check says no below the largest group.",
        "The loop never ends, because seat counts below the largest group give no answer.",
        "The check may say yes to too few seats, so the search can return an impossible answer.",
        "The predicate stops being monotone above the largest group, so the search skips the right answer.",
      ],
      answer: 2,
      explain: "A check written for sensible guesses may not handle a group that cannot fit at all; with groups `[3, 8]` and 3 trips, the usual greedy check says 1 seat is enough. The range should start at a value that cannot be beaten, so every *yes* is genuine.",
      see: "06-binary-search",
    },
    {
      id: "q12",
      q: "You want the largest whole number `s` with `s * s <= slabs`, using the loop `first_yes(low, high, is_yes)` that returns the first *yes*. Which set-up is right?",
      options: [
        "`is_yes(s)` is `s * s <= slabs`, and the answer is the result.",
        "`is_yes(s)` is `s * s >= slabs`, and the answer is the result.",
        "`is_yes(s)` is `s * s == slabs`, and the answer is the result.",
        "`is_yes(s)` is `s * s > slabs`, and the answer is the result minus one.",
      ],
      answer: 3,
      explain: "The row must read *no* then *yes*, and the largest value that works is the first that fails, minus one. Testing `s * s >= slabs` gives the right answer only for perfect squares: for 10 slabs it returns 4, not 3.",
      see: "06-binary-search",
    },
    {
      id: "q13",
      q: "A template may use `(`, `[` and `{`. Why is one counter, up for any opening bracket and down for any closing one, not enough to check it?",
      options: [
        "It rejects `{}` because the counter cannot tell curly brackets from round ones.",
        "It cannot handle nesting deeper than one level.",
        "It accepts `([)]`: the counts balance, but the bracket opened last is not the first one closed.",
        "It works, but a stack is faster.",
      ],
      answer: 2,
      explain: "Nesting needs each closing bracket to match the most recent unmatched opening, which is exactly what the top of a stack holds. A counter only checks totals, so crossed pairs slip through.",
      see: "07-stacks",
    },
    {
      id: "q14",
      q: `For each day, how many days until the price is lower? What does this print?

\`\`\`python
def days_until_cheaper(prices):
    waits = [0] * len(prices)
    stack = []
    for day, price in enumerate(prices):
        while stack and prices[stack[-1]] > price:
            earlier = stack.pop()
            waits[earlier] = day - earlier
        stack.append(day)
    return waits

print(days_until_cheaper([5, 3, 4, 4, 2]))
\`\`\``,
      options: [
        "`[1, 3, 2, 1, 0]`",
        "`[1, 3, 1, 1, 0]`",
        "`[1, 4, 4, 4, 0]`",
        "`[3, 2, 2, 2, 0]`",
      ],
      answer: 0,
      explain: "The stack holds days still waiting for a lower price, and the strict `>` means an equal price does not answer, so the first 4 waits for the 2 two days later. `[1, 3, 1, 1, 0]` is what `>=` would give, letting equal prices answer each other.",
      see: "07-stacks",
    },
    {
      id: "q15",
      q: "A phone system must report the `k` longest calls from a stream too long to store. What should it keep?",
      options: [
        "A max-heap of at most `k` calls, so the longest call is always at hand.",
        "A min-heap of at most `k` calls, with the shortest of them on top.",
        "A max-heap of every call, popping `k` times at the end.",
        "A list of the `k` best calls, kept sorted by inserting each newcomer in place.",
      ],
      answer: 1,
      explain: "A newcomer only matters if it beats the shortest of the current `k`, so that is the call to keep on top, and each call costs O(log k). A max-heap puts the wrong item on top: to keep only `k` items it would have to throw away the shortest, which it cannot reach.",
      see: "08-heaps",
    },
    {
      id: "q16",
      q: `What does this print?

\`\`\`python
import heapq

h = []
for x in [5, 1, 4, 2, 3]:
    heapq.heappush(h, x)
print(h[0], h[-1])
\`\`\``,
      options: ["`1 5`", "`1 3`", "`5 3`", "`1 4`"],
      answer: 1,
      explain: "Only position 0 of a heap is certain to be the smallest; the rest is in heap order, not sorted order, and here the list is `[1, 2, 4, 5, 3]`. Expecting `1 5` assumes the list is sorted; to get sorted order you pop, or sort a copy.",
      see: "08-heaps",
    },
    {
      id: "q17",
      q: `\`Node(value, next)\` builds a node. Which list does this leave for \`7 → 7 → 3\` and value 7?

\`\`\`python
def remove_every(head, value):
    stand_in = Node(None, head)
    prev = stand_in
    while prev.next:
        if prev.next.value == value:
            prev.next = prev.next.next
        prev = prev.next
    return stand_in.next
\`\`\``,
      options: ["`3`", "`7 → 3`", "`7 → 7 → 3`", "It raises an error at the first removal."],
      answer: 1,
      explain: "After unlinking a node, `prev` must stay put, because the new `prev.next` has not been checked. Here it moves on after removing the first 7 and lands on the second 7 without ever testing it. With the move inside an `else`, the result would be `3`.",
      see: "09-linked-lists",
    },
    {
      id: "q18",
      q: "An LRU cache keeps a hash map from key to node, plus a doubly linked list in order of use. What does the second link in each node buy?",
      options: [
        "A node found through the map knows both neighbours, so it can be unlinked and moved to the newest end in O(1).",
        "Nothing essential: a singly linked list would give the same O(1) costs, the extra link only makes eviction easier to read.",
        "It keeps the tiles sorted by key, so the map can be dropped once the cache is full.",
        "It lets `get` walk back from the newest end to find a key without the map.",
      ],
      answer: 0,
      explain: "Unlinking a node needs the node before it. With a single link you would have to walk from the head to find that node, which is O(n). The map answers where a key is, and the list answers which key is oldest.",
      see: "09-linked-lists",
    },
    {
      id: "q19",
      q: "A checker for a search tree confirms that every node's left child is smaller than it and its right child is larger. Why can it pass an invalid tree?",
      options: [
        "It rejects valid trees in which a node has only one child.",
        "It is correct, but an in-order walk would be faster.",
        "A node must respect limits from every ancestor, not only its parent.",
        "It only goes wrong when the tree is deeper than the recursion limit.",
      ],
      answer: 2,
      explain: "A 12 hanging right of a 5 that sits left of a 10 passes every parent check, yet it is in the branch where everything must be below 10. Each node needs the lower and upper limits passed down from above.",
      see: "10-trees-and-tries",
    },
    {
      id: "q20",
      q: "To find the longest run of pipe between any two junctions, the recursive function returns each branch's height and updates a separate `best`. Why not simply return the best run found inside each branch?",
      options: [
        "Returning the run would also work; the separate `best` only saves one addition per node.",
        "Heights are needed to check the tree is balanced before the run can be measured.",
        "The longest run always passes through the pump, so only the root's answer matters.",
        "A parent can only extend a straight path down one side, not a run that turns below it.",
      ],
      answer: 3,
      explain: "Return one thing and record another: the parent needs a height, and `left + right` at each node is a candidate answer. The longest run need not pass through the pump, which is exactly why it has to be recorded at every node.",
      see: "10-trees-and-tries",
    },
    {
      id: "q21",
      q: "A cycle courier knows how many minutes each one-way street takes. Which search finds the quickest time from the depot to the station?",
      options: [
        "Breadth-first search, since it finds the shortest route.",
        "Dijkstra's algorithm, since no street takes a negative time.",
        "Depth-first search, keeping the best total found.",
        "Topological sort, since the streets are one-way.",
      ],
      answer: 1,
      explain: "Breadth-first search counts links, not minutes, so it finds the route with the fewest streets, which may be slower. Dijkstra's algorithm always expands the cheapest open total, which is right when no cost is negative.",
      see: "11-graphs",
    },
    {
      id: "q22",
      q: "A depth-first search over build steps, which depend on each other one way, keeps three states: unvisited, on the current path, and done. It meets a step that is already *done*. What does that mean?",
      options: [
        "There is a circle, because the step has been visited before.",
        "There is a circle only if the step was reached by a different route.",
        "The order is invalid and the search must start again from that step.",
        "No circle: the step was fully explored earlier, so it can be skipped.",
      ],
      answer: 3,
      explain: "In a directed graph, two routes can lead to the same step without any circle. Only meeting a step that is still on the current path means a step depends, through others, on itself.",
      see: "11-graphs",
    },
    {
      id: "q23",
      q: `What does this print?

\`\`\`python
def teams(people, size):
    found = []
    team = []
    def choose(start):
        if len(team) == size:
            found.append(team)
            return
        for i in range(start, len(people)):
            team.append(people[i])
            choose(i + 1)
            team.pop()
    choose(0)
    return found

print(teams(["Ari", "Bex", "Cai"], 2))
\`\`\``,
      options: [
        "`[[], [], []]`",
        "`[['Ari', 'Bex'], ['Ari', 'Cai'], ['Bex', 'Cai']]`",
        "`[['Bex', 'Cai'], ['Bex', 'Cai'], ['Bex', 'Cai']]`",
        "`[['Ari', 'Bex']]`",
      ],
      answer: 0,
      explain: "`found.append(team)` stores the live list, not a copy, so all three entries are the same list, which is empty once every choice has been undone. Recording `list(team)` gives the three teams.",
      see: "12-backtracking",
    },
    {
      id: "q24",
      q: "Prices `[5, 2, 5, 3]` are sorted to `[2, 3, 5, 5]`, and each item can be bought once to spend a voucher of 10 exactly. The loop over choices skips some items so that `[2, 3, 5]` is listed only once. Which skip rule is right?",
      options: [
        "Skip when `i > 0 and prices[i] == prices[i - 1]`.",
        "Skip when `i > start and prices[i] == prices[i - 1]`.",
        "Skip when the price is already in the current answer.",
        "Skip when `prices[i] == prices[start]`.",
      ],
      answer: 1,
      explain: "Equal choices only repeat work when they are made at the same level, so the skip must look back no further than `start`. With `i > 0`, the second 5 can never follow the first, and the valid answer `[5, 5]` is lost.",
      see: "12-backtracking",
    },
    {
      id: "q25",
      q: `Each workshop is \`(cost, places)\` and can be run at most once. What does this print?

\`\`\`python
def most_places(workshops, grant):
    best = [0] * (grant + 1)
    for cost, places in workshops:
        for budget in range(cost, grant + 1):
            best[budget] = max(best[budget],
                               best[budget - cost] + places)
    return best[grant]

print(most_places([(2, 3), (3, 4)], 6))
\`\`\``,
      options: ["`7`", "`8`", "`9`", "`10`"],
      answer: 2,
      explain: "Scanning the budget upwards reads cells already updated for the same workshop, so the `(2, 3)` workshop is quietly counted three times. Running both workshops once gives 7, which is what a downward scan returns.",
      see: "13-dynamic-programming",
    },
    {
      id: "q26",
      q: "You count the patterns of lit and dark lanterns in which no three neighbours are lit, with a table indexed only by the number of lanterns so far. Why does that fail?",
      options: [
        "The state must also say how many lit lanterns end the row.",
        "The counts grow too large to store, so a modulus is needed.",
        "The subproblems do not overlap, so a table saves nothing.",
        "A table cannot count patterns; it can only find a best value.",
      ],
      answer: 0,
      explain: "Whether the next lantern may be lit depends on whether the row ends with zero, one or two lit lanterns, so that must be in the state. Without it the code still runs, but it counts the wrong thing.",
      see: "13-dynamic-programming",
    },
    {
      id: "q27",
      q: "One stage, many talks with start and end times. Which greedy rule gives the most talks attended in full?",
      options: [
        "Take the talk that starts earliest, then repeat.",
        "Take the shortest talk, then repeat.",
        "Take the talk that ends earliest, then repeat.",
        "Take the talk with the fewest clashes, then repeat.",
      ],
      answer: 2,
      explain: "Swapping the earliest-ending talk into any best schedule cannot cause a clash, so it is always safe. Earliest start fails when the first talk runs all day, and shortest first fails when a short talk overlaps two longer talks that fit together.",
      see: "14-greedy-choices",
    },
    {
      id: "q28",
      q: "A bag holds 60 g. Jars must be taken whole: A is 40 g worth £40, B is 30 g worth £27 and C is 30 g worth £27. What does taking the best value per gram first give, and what is the best bag?",
      options: [
        "Greedy takes A and B for £67, which is the best.",
        "Greedy takes B and C for £54, which is the best.",
        "Greedy takes A alone for £40, which is the best, since A has the highest value per gram.",
        "Greedy takes A alone for £40; B and C together are worth £54.",
      ],
      answer: 3,
      explain: "A has the best value per gram, but once it is in, the 20 g left fit neither of the other jars. Value per unit is only safe when items can be split; with whole items and a shared budget, use a table.",
      see: "14-greedy-choices",
    },
    {
      id: "q29",
      q: `What does this print?

\`\`\`python
def count_on(n):
    count = 0
    while n:
        n &= n - 1
        count += 1
    return count

print(count_on(44))
\`\`\``,
      options: ["`2`", "`3`", "`4`", "`6`"],
      answer: 1,
      explain: "`n & (n - 1)` clears the lowest switch that is on, so the loop runs once per set bit. 44 is `101100` in binary, with three bits set; 6 is the number of binary digits, not the number that are on.",
      see: "15-bits-and-numbers",
    },
    {
      id: "q30",
      q: "Square and multiply works out `3 ** d` modulo 1,000. Roughly how many rounds of squaring does it need for `d = 1,000,000,000`?",
      options: [
        "About 31,600: the square root of `d`.",
        "About 10: one per decimal digit of `d`.",
        "About 30: one per bit of `d`.",
        "About 500 million: half of `d`.",
      ],
      answer: 2,
      explain: "Each round squares the current power and moves to the next bit of the exponent, and a billion needs 30 bits. The decimal digit count is tempting, but the squares double the exponent each time, so the steps follow the binary length.",
      see: "15-bits-and-numbers",
    },
  ],
};
