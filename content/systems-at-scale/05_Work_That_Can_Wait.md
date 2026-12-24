# 05. Work That Can Wait

When someone places an order, they need to know that it was accepted. They do not need to wait while a receipt is drawn, an email is sent and a report is updated. A queue lets you say "accepted" now and do the rest shortly after.

![A web server adds jobs to a queue, workers take them, and failures go to a holding area](queue-flow.svg)
<p align="center">Figure 1: The web server's job ends when the work is safely in the queue</p>

## What a queue buys you

- **Quick replies.** The slow work happens after the response.
- **Smoother load.** A burst makes the queue longer instead of making the workers fail.
- **Separation.** If the email provider is down, orders still go through.

The price is that things are briefly unfinished, and the product has to be honest about it. "We are preparing your receipt" is better than a link that does not work yet.

## Expect every job twice

A worker finishes a job and crashes before saying so. The queue cannot tell that apart from a worker that never did the job, so it hands the job out again. Most queues promise *at least once*, and you should plan for twice.

The answer is to make a repeat harmless. Give each job an identity and record it in the same transaction as the result.

### Python
```python
def add_points(db, job_id, member, points):
    """Safe to run again: a job that has been recorded changes nothing."""
    with db:  # one transaction
        added = db.execute(
            "INSERT OR IGNORE INTO finished_jobs (id) VALUES (?)", (job_id,)
        ).rowcount
        if added:
            db.execute(
                "UPDATE members SET points = points + ? WHERE name = ?", (points, member)
            )
    return bool(added)
```

If the record and the update were in separate transactions, a crash between them would lose the points or award them twice.

## Do not lose the job on the way in

There is a similar gap at the start. If you save an order and then add a job to the queue, a crash in between leaves an order with no receipt. Write the job into a table in the *same database transaction* as the order, and let a small process copy rows from that table to the queue. This is known as an outbox.

## Watch the age, not only the length

A queue of 10,000 jobs is fine if it clears in a minute. The number that matters to users is how long the oldest job has been waiting. Raise an alarm on that.

When work arrives faster than it can be done, no queue is long enough. You need more workers, less work or a way to refuse some of it.

## Jobs that never succeed

Some jobs fail every time, perhaps because of a malformed address. Limit the attempts, then move the job to a holding area where a person can look at it. Without a limit, one bad job can keep a worker busy forever.

## Try it

1. Which of these can wait: charging a card, resizing a photo, checking that a username is free?
2. A job sends an email and then records that it was sent. What happens if it crashes in between, and how much does that matter?
