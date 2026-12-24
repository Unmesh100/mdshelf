import type { Interview } from "../../types";

const code = `import random
import time

import requests

DEFAULT_RETRY_ON = (500, 502, 503, 504)


def send_with_retry(url, payload, attempts=5, base_delay=200, retry_on=DEFAULT_RETRY_ON, seen=[]):
    """Send a payment instruction to the bank, retrying when the bank has trouble."""
    for attempt in range(attempts):
        try:
            reply = requests.post(url, json=payload)
            if reply.status_code in retry_on:
                raise RuntimeError(f"bank returned {reply.status_code}")
            seen.append(payload["reference"])
            return reply.json()
        except Exception as error:
            delay = base_delay * 2 ** attempt
            print(f"attempt {attempt + 1} failed: {error}; waiting {delay}")
            time.sleep(delay)
    raise RuntimeError(f"gave up after {attempts} attempts")


def jitter(delay_ms):
    """Spread retries out so clients do not all wake at once."""
    return random.uniform(0, delay_ms)


def started_at():
    return time.monotonic()
`;

export const interview: Interview = {
  id: "retry-helper-review",
  title: "Code review: a retry helper for payments",
  kind: "review",
  level: "Mid",
  minutes: 25,
  summary: "Review a short pull request that adds retries to payment calls. Find the real problems and avoid false alarms.",
  brief: `A teammate has opened a pull request that wraps calls to a bank's payment endpoint in a retry loop. It is short, and it looks reasonable at a glance.

You have twenty-five minutes. Comment on the lines that are wrong and say how serious each problem is. You are scored on the real issues your comments land on, weighted by how serious they are, and you lose a point for each line you flag that is actually fine.

A good review explains the failure each problem causes, not just that the code is "bad".`,
  chapters: ["systems-at-scale/07-when-things-fail", "systems-at-scale/09-selling-the-last-seat"],
  review: {
    file: "payments/retry.py",
    lang: "python",
    description: `**Add retries to bank payment calls**

The bank's endpoint fails now and then with a 5xx. This wraps \`requests.post\` in a loop with exponential backoff so that a payment goes through on a later attempt instead of failing the checkout. It also records which references we have sent.`,
    code,
    issues: [
      {
        id: "not-idempotent",
        lines: [13],
        severity: "high",
        title: "Retrying a payment that may already have gone through",
        explain: "A timeout or a 5xx does not mean the bank did nothing. Posting the same instruction again can pay twice. Each attempt needs the same idempotency key, agreed with the bank, so a repeat is recognised and ignored.",
      },
      {
        id: "no-timeout",
        lines: [13],
        severity: "high",
        title: "No timeout on the request",
        explain: "requests.post waits for ever by default. One hung connection holds the checkout, and the retry loop never gets a chance to run.",
      },
      {
        id: "catches-everything",
        lines: [18],
        severity: "medium",
        title: "Catching every exception, including our own bugs",
        explain: "A KeyError from a payload with no reference, or a reply body that is not JSON, is retried as if the bank were down, five times, with waits, and the payment may already have succeeded. Only connection errors, timeouts and the listed statuses should be retried.",
      },
      {
        id: "units",
        lines: [19, 21],
        severity: "high",
        title: "Milliseconds passed to time.sleep, which takes seconds",
        explain: "base_delay is 200, meant as milliseconds, but time.sleep(200) waits over three minutes, and the fifth attempt waits 3,200 seconds. Divide by 1,000 or name the parameter in seconds.",
      },
      {
        id: "no-jitter",
        lines: [19],
        severity: "medium",
        title: "Backoff without jitter",
        explain: "Every client that failed at the same moment retries at the same moment, so the bank gets the same spike again. The jitter helper exists but is never used.",
      },
      {
        id: "sleeps-after-last",
        lines: [21],
        severity: "low",
        title: "Sleeps after the final attempt",
        explain: "After the last failure the loop still waits the longest delay before giving up, adding time to an outcome that is already decided.",
      },
      {
        id: "mutable-default",
        lines: [9, 16],
        severity: "medium",
        title: "A mutable default argument shared between calls",
        explain: "seen=[] is created once, so every call appends to the same list for the life of the process: it grows without end and leaks references between unrelated payments.",
      },
    ],
    herrings: [
      { lines: [27], explain: "random.uniform(0, delay_ms) is a standard 'full jitter' choice. The problem is that it is never called, not how it works." },
      { lines: [31], explain: "time.monotonic() is the right clock for measuring elapsed time, because it cannot jump when the wall clock is corrected." },
      { lines: [6], explain: "Retrying on 500, 502, 503 and 504 is a sensible default; these are the statuses that usually mean 'try again later'." },
    ],
  },
};
