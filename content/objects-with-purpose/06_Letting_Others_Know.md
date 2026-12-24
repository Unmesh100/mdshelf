# 06. Letting Others Know

When a sale is made, the stock count changes, the customer gets an email and the daily total goes up. If the till calls each of these directly, it has to know about all of them, and it changes whenever a new one is added.

## Turn it around

Let the till announce that something happened, and let the others listen. The till then depends on nothing except a place to make announcements.

### Python
```python
class Bulletin:
    def __init__(self, on_error=print):
        self._listeners = {}
        self._on_error = on_error

    def listen(self, topic, action):
        actions = self._listeners.setdefault(topic, [])
        actions.append(action)

        def stop():
            if action in actions:
                actions.remove(action)

        return stop

    def announce(self, topic, details):
        for action in list(self._listeners.get(topic, [])):
            try:
                action(details)
            except Exception as error:
                self._on_error(error)
```

### TypeScript
```typescript
type Action<T> = (details: T) => void;

class Bulletin<Topics extends Record<string, unknown>> {
  private listeners = new Map<keyof Topics, Set<Action<any>>>();
  private onError: (error: unknown) => void;

  constructor(onError: (error: unknown) => void = console.error) {
    this.onError = onError;
  }

  listen<K extends keyof Topics>(topic: K, action: Action<Topics[K]>): () => void {
    const actions = this.listeners.get(topic) ?? new Set();
    this.listeners.set(topic, actions);
    actions.add(action);
    return () => actions.delete(action);
  }

  announce<K extends keyof Topics>(topic: K, details: Topics[K]): void {
    for (const action of [...(this.listeners.get(topic) ?? [])]) {
      try {
        action(details);
      } catch (error) {
        this.onError(error);
      }
    }
  }
}
```

Three small decisions in this code matter:

- **It loops over a copy.** A listener may stop listening while it is being called.
- **One failure does not silence the rest.** A broken email template should not stop the stock from being updated.
- **Listening returns a way to stop.** Forgotten listeners keep objects alive and are a common cause of memory leaks.

## Name events after what happened

`sale_completed` is a good name. `send_receipt_email` is not, because it is an order in disguise, and the till would still be deciding what others do. Past tense is a helpful habit.

Include the facts that listeners need, such as the sale number and total. Do not pass the live `Sale` object, because a listener might change it.

## What it costs

Following the code gets harder. When you read the till, nothing tells you that an email will go out. Two habits help: keep the list of topics in one file, and register listeners in one place.

There is also no answer. If the till needs to know whether the payment worked, that is a question, not an announcement. Call the payment service directly.

| You want to | Use |
| --- | --- |
| Get a result, or stop if it fails | A direct call |
| Tell anyone who might be interested | An announcement |
| Be certain that it happens, even after a crash | A stored queue |

The last row is important. An announcement in memory is lost if the program stops halfway. If the receipt *must* go out, write the job down with the sale.

## Try it

1. A listener for one topic announces another, whose listener announces the first. How would you notice?
2. Which of these should be announcements: checking stock, updating a scoreboard, logging a sign-in?
