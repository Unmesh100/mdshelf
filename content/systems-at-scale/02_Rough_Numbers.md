# 02. Rough Numbers

An estimate does not have to be right. It has to be right enough to tell you whether you need one machine, ten or ten thousand.

## Numbers worth carrying around

| Quantity | Handy value |
| --- | --- |
| Seconds in a day | About 86,400, so call it 100,000 |
| One million requests a day | About 12 per second |
| Busy hour compared with the average | Often 2 to 5 times higher |
| Reading from memory | Around 100 nanoseconds |
| Reading from a solid state drive | Around 100 microseconds |
| A round trip between continents | Around 100 to 200 milliseconds |

The last three rows are about a thousand times apart. That gap explains most of what people do with caches and regions.

## From people to load

Work in four small steps: people, actions, bytes, machines. Take a recipe site with 2 million daily visitors who each open 10 pages and save 1 recipe.

- **Reads:** 20 million pages a day is about 230 per second. At a busy time, allow for 1,000.
- **Writes:** 2 million saves a day is about 23 per second, or 100 at a busy time.
- **Storage:** 2 million saves of 200 bytes is 400 MB a day, or about 150 GB a year.

This tells you a lot. Reads outnumber writes by ten to one, the data fits on one machine for years, and the peak is within reach of a single well-kept database with a cache in front of it.

### Python
```python
def load_estimate(daily_users, actions_each, bytes_each, peak_factor=4):
    per_day = daily_users * actions_each
    return {
        "average_per_second": per_day / 86_400,
        "peak_per_second": per_day / 86_400 * peak_factor,
        "gigabytes_per_year": per_day * bytes_each * 365 / 1e9,
    }
```

### TypeScript
```typescript
function loadEstimate(dailyUsers: number, actionsEach: number, bytesEach: number, peakFactor = 4) {
  const perDay = dailyUsers * actionsEach;
  return {
    averagePerSecond: perDay / 86_400,
    peakPerSecond: (perDay / 86_400) * peakFactor,
    gigabytesPerYear: (perDay * bytesEach * 365) / 1e9,
  };
}
```

## Little's law

To work out how many requests are in progress at once, multiply how many arrive each second by how long each one takes:

$$L = \lambda \cdot W$$

At 1,000 requests per second and 50 milliseconds each, 50 are in progress at any moment. If a slow dependency stretches that to 2 seconds, the figure becomes 2,000. This is how a small delay in one place exhausts connections in another.

## Averages mislead

If one page makes 100 calls, and each has a 1 in 100 chance of being slow, the chance that the page avoids every slow call is $0.99^{100}$, or about 37%. Most page loads hit at least one. The more parts a request touches, the more the slow end matters.

## Try it

1. Estimate the storage for a doorbell camera that keeps 30 days of video, if it records 2 hours a day at 1 megabit per second.
2. A service handles 400 requests per second and each takes 250 milliseconds. How many are in progress?
