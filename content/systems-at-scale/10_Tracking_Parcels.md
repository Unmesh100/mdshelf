# 10. Tracking Parcels

A courier scans each parcel at every stop, and customers want to know where theirs is. There are far more scans than questions, they come from handheld devices with poor signal, and they often arrive in the wrong order.

## Size it up

Suppose there are 5 million parcels a day and 12 scans for each one. That is 60 million scans a day, or about 700 per second on average. Allow for 5,000 at the evening peak. At 200 bytes each, a year comes to around 4.4 TB.

So the design must take in a steady flood of small writes, and answer questions about one parcel at a time.

## Record what happened, then work out what it means

Keep every scan as a fact that never changes: *parcel, place, type, time on the device, time received*. The current status is not a fact. It is a conclusion drawn from the scans, and it can be worked out again whenever the rules improve.

![Scanners send to a log, which feeds a history store, a status table and alerts](parcel-pipeline.svg)
<p align="center">Figure 1: One stream of scans feeds several views</p>

A durable log sits in the middle. Scanners need only one thing from it, which is confirmation that a scan has been stored. Everything after the log can fall behind and catch up without losing anything.

## Late, doubled and out of order

A van drives through a tunnel. When it comes out, the scanner sends an hour of scans at once, and some of them twice. If the status table just kept the last thing to arrive, a delivered parcel could go back to "on the van".

Use the time on the device to decide what is newest, and a scan identity to ignore repeats. *Delivered* gets special treatment, because nothing except a return should follow it.

### Python
```python
FINAL = {"delivered"}
AFTER_FINAL = {"returned"}

def current_status(scans):
    unique = {scan["id"]: scan for scan in scans}
    status = None
    for scan in sorted(unique.values(), key=lambda s: (s["at"], s["id"])):
        if status in FINAL and scan["type"] not in AFTER_FINAL:
            continue
        status = scan["type"]
    return status
```

### TypeScript
```typescript
type Scan = { id: string; at: number; type: string };

const FINAL = new Set(["delivered"]);
const AFTER_FINAL = new Set(["returned"]);

function currentStatus(scans: Scan[]): string | null {
  const unique = [...new Map(scans.map((s) => [s.id, s])).values()];
  unique.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  let status: string | null = null;
  for (const scan of unique) {
    if (status !== null && FINAL.has(status) && !AFTER_FINAL.has(scan.type)) continue;
    status = scan.type;
  }
  return status;
}
```

Because the function looks at all the scans for one parcel, the order of arrival makes no difference. A parcel has a dozen scans, so the cost is tiny.

Device clocks can be wrong. Compare each one with the server's clock when it connects, and store the difference.

## Where things are kept

- **History** is split by parcel number, so one parcel's scans sit together. After 90 days it moves to cheap object storage.
- **Status** is a key-value table with one row per parcel, which answers nearly every customer question.
- **Alerts** read the same log and spot parcels that have not moved for two days.

## Telling the customer

Most people check once or twice a day, so a page that fetches the status when opened is enough. Send a push message for the two events they care about: out for delivery, and delivered.

## Try it

1. A depot wants to know how many parcels are inside it right now. Which view would you add?
2. The rules for "delayed" change. How do you correct last week's statuses?
