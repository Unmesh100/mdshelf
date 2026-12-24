# 05. Intervals

Meetings, bookings and outages all have a start and an end. Problems about them become manageable once they are put in order, because then you only have to compare each one with what came just before.

## Settle the edges first

Does a meeting that ends at 10 clash with one that starts at 10? Decide before writing any code. This chapter treats the end as open, so `[9, 10)` and `[10, 11)` do not overlap.

Two intervals overlap when each one starts before the other ends:

```text
a.start < b.end  and  b.start < a.end
```

## Join what touches

Given planned outages, report the periods when the service is down. Outages that overlap or meet end to end should become one.

Sort by start time. Each outage then either extends the latest period or begins a new one.

### Python
```python
def downtime(outages):
    periods = []
    for start, end in sorted(outages):
        if periods and start <= periods[-1][1]:
            periods[-1][1] = max(periods[-1][1], end)
        else:
            periods.append([start, end])
    return periods
```

### JavaScript
```javascript
function downtime(outages) {
  const periods = [];
  for (const [start, end] of [...outages].sort((a, b) => a[0] - b[0])) {
    const last = periods[periods.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else periods.push([start, end]);
  }
  return periods;
}
```

The `max` is easy to forget. A short outage can sit entirely inside a long one, and it must not pull the end back.

## Sweep through the events

How many rooms does a day of meetings need? Forget which meeting is which. Treat each start as someone taking a room and each end as someone giving one back, then walk through the events in time order.

### Python
```python
def rooms_needed(meetings):
    events = []
    for start, end in meetings:
        events.append((start, 1))
        events.append((end, -1))
    events.sort()
    in_use = most = 0
    for _, change in events:
        in_use += change
        most = max(most, in_use)
    return most
```

### JavaScript
```javascript
function roomsNeeded(meetings) {
  const events = meetings.flatMap(([start, end]) => [[start, 1], [end, -1]]);
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let inUse = 0;
  let most = 0;
  for (const [, change] of events) {
    inUse += change;
    most = Math.max(most, inUse);
  }
  return most;
}
```

At equal times, `-1` sorts before `+1`, so a room is freed before the next meeting takes it. That is the open end from the first section, expressed in the sort order.

Both solutions spend most of their time sorting, so they run in $O(n \log n)$.

## Try it

1. Given two people's free periods, find when both are free.
2. Report the busiest moment of the day as well as the number of rooms.
