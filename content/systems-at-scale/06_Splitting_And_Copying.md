# 06. Splitting and Copying

There are two ways to spread data over many machines. *Copying* puts the same data on several of them, which helps with failures and with reads. *Splitting* puts different data on each, which helps with size and with writes. Large systems use both.

## Copies fall behind

The common setup has one leader that takes writes and several followers that repeat them. Followers are usually a little late, and that leads to a familiar complaint: "I changed my name and the page still shows the old one."

You rarely need to make every follower up to date. It is enough to keep a few promises:

- **People see their own changes.** For a short time after a write, send that person's reads to the leader.
- **Time does not run backwards.** Keep each person on the same follower, so a page does not become older when it is reloaded.

If the leader fails, a follower takes over. Any writes it had not received yet are lost, unless the leader waited for at least one follower before confirming them. Waiting is slower. Choose according to what a lost write would cost.

## Choose what to split by

A good key for splitting has two qualities. It spreads the load evenly, and the things you read together end up in the same place.

| Key for a messaging app | Even load? | Read together? |
| --- | --- | --- |
| Date | No, today's part takes every write | Yes |
| Message number | Yes | No, one chat is scattered everywhere |
| Chat | Mostly, apart from giant chats | Yes |

Splitting by chat is the best of the three, with a plan for the giant ones.

## Who keeps which key?

The simplest rule is `hash(key) % machines`. Its weakness shows when the number of machines changes, because nearly every key gets a new home.

A better rule is to let every machine bid for every key. Hash the key together with each machine's name, and the highest score wins. When a machine leaves, only its own keys move, since the winners of all the other contests are still there. This is called rendezvous hashing.

### Python
```python
import hashlib

def score(machine, key):
    digest = hashlib.sha256(f"{machine}|{key}".encode()).hexdigest()
    return int(digest[:12], 16)

def owners(machines, key, copies=1):
    ranked = sorted(machines, key=lambda machine: score(machine, key), reverse=True)
    return ranked[:copies]
```

### TypeScript
```typescript
import { createHash } from "node:crypto";

function score(machine: string, key: string): number {
  const digest = createHash("sha256").update(`${machine}|${key}`).digest("hex");
  return parseInt(digest.slice(0, 12), 16);
}

function owners(machines: string[], key: string, copies = 1): string[] {
  return [...machines].sort((a, b) => score(b, key) - score(a, key)).slice(0, copies);
}
```

Asking for two or three owners also tells you where the copies should live.

## One very popular key

Splitting does not help when a single key gets most of the traffic. For reads, add a cache or more copies. For writes, such as a counter on a viral post, split the counter into several smaller ones and add them up when reading.

## Put it off if you can

Splitting makes joins, transactions and backups harder. Before you do it, try a larger machine, better indexes, a cache, read copies and moving old data elsewhere. Many products never need the next step.

## Try it

1. Pick a splitting key for a library system with 5,000 branches. Which questions become harder?
2. With 10 machines and `hash % machines`, roughly what share of keys moves when you add one more?
