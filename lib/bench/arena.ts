/** The words around the arena game. The rules and the house squirrels themselves are in public/bench/arena.py. */

export type Rival = { id: string; name: string; about: string };

export const RIVALS: Rival[] = [
  { id: "wanderer", name: "The Wanderer", about: "Goes wherever its feet take it." },
  { id: "nibbler", name: "The Nibbler", about: "Runs to the nearest nut, and home when its cheeks are full." },
  { id: "reckoner", name: "The Reckoner", about: "Weighs worth against distance, and leaves the nuts you would reach first." },
  { id: "dreamer", name: "The Dreamer", about: "Plays each idea out in its head before it moves." },
];

/** The learner's own saved program, as an opponent. */
export const OWN = "own";

export const ARENA_STARTER = `from garden import distances, toward


def move(state):
    """Called once a turn. Return "up", "down", "left", "right" or "stay"."""
    me = state["me"]
    if me["holding"]:
        return toward(me["nest"], state)
    far = distances(me["at"], state)
    nearest = min(state["nuts"], key=far.get, default=me["nest"])
    return toward(nearest, state)
`;

export const ARENA_IDEAS: { title: string; text: string }[] = [
  { title: "Fill your cheeks", text: "The starting program carries one nut at a time, so it walks each way home three times too often. Go home when you hold three, or when no nuts are left. That beats the Wanderer every time, and puts you level with the Nibbler." },
  { title: "Count worth, not steps", text: "A nut of 5 that is six steps away beats a nut of 1 that is three steps away. For each nut, divide what you would bring home by the steps there and back. `distances(me[\"nest\"], state)` gives the way home." },
  { title: "Look at the other squirrel", text: "Work out `distances(state[\"other\"][\"at\"], state)` too. If it is closer to a nut than you are, that trip will probably be for nothing. And if you hold more than it does, do not let it touch you." },
  { title: "Watch the clock", text: "`state[\"turns\"] - state[\"turn\"]` tells you how many turns are left. A nut you cannot bring home in time is worth nothing." },
  { title: "Play it out in your head", text: "Write a function that plays the rest of the garden, with a simple rule for both squirrels. Try each nut as your next goal, and take the one that leaves you furthest ahead. Even with a crude rule inside, this beats the rule on its own. It is called a rollout." },
  { title: "Let the numbers find themselves", text: "Your program is full of numbers you guessed, such as how much to fear the other squirrel. Put them at the top, download the game, and let a loop on your own machine change them a little, play a hundred gardens and keep what wins. This is the simplest form of learning by playing." },
];
