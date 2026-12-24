# 02. Rough Numbers

An estimate does not have to be right. It has to be right enough to tell you whether you need one machine, ten or ten thousand.

Most design decisions have thresholds: the data fits in one machine's memory or it does not; one database can take the writes or it cannot. An estimate within a factor of two or three of the truth nearly always lands on the right side of those thresholds. This chapter gives you the arithmetic, the reference numbers and the habits to make such estimates quickly, a way to say how far off an estimate may be, and enough about queues to explain why busy systems slow down and why the slow end matters more than the average.

Four examples run through it: a recipe site, a city's hire bikes, a school's homework portal and a podcast host. They are invented, and so are the organisations, prices and incidents that appear later. What the code prints is real: it was run, and the output pasted in.

## How to read this chapter

The first part, up to "Little's law", teaches you to turn a sentence about a product into load, bytes and dates. "Why busy systems slow down" and "Averages mislead" explain what happens to that load inside a machine. "Storage, honestly counted" to "What it costs" turn it into disks, measurements and money. Then come four case studies in which a different number decides each time, six wrong estimates to diagnose, four incidents, and the work of keeping an estimate true once the system is live. The last part is for interviews: how to present numbers, a full mock interview, questions and exercises.

| If you have | Read |
| --- | --- |
| Half an hour, for the first time | From "What an estimate decides" to "From people to load", then "Peaks" and "Little's law", skipping the code |
| A system in production | "Growth, and the date you run out", "The capacity sheet", "A load test that does not flatter you", the incidents |
| A second reading with a keyboard | "How wrong can it be?", the simulations of queues, "Measure your own machine" |
| An interview tomorrow | The first two tables under "Numbers worth carrying around", "Presenting numbers in an interview", the mock interview, exercises 2, 6, 8 and 11 |

## What an estimate decides

Before computing anything, know which decision the number feeds. Here are the common ones, with rough thresholds for one modern machine. They are planning values, not promises; measure your own hardware before you rely on them.

| Question | Number to estimate | Rough threshold |
| --- | --- | --- |
| Does the working data fit in memory? | Bytes of data read often | A few hundred GB per machine |
| Can one database take the writes? | Writes per second at peak | A few thousand small writes a second |
| Can one database answer the reads? | Reads per second at peak | Tens of thousands of simple indexed reads a second |
| Does it fit on one machine's disks? | Bytes stored, after copies and growth | Tens of TB |
| Do we need a delivery network? | Bytes sent per second at peak | A few Gbit/s, or users far away |
| How many web servers? | Peak requests per second ÷ what one handles | Plus spares for failures |

If a number lands far from every threshold, stop. "We need about 30 writes a second" settles the question; there is no point refining it to 27. If it lands close to one, the estimate has done its job in another way: it has told you which figure is worth an afternoon of measuring.

Keep one or two significant figures. "231.48 requests per second" claims a confidence nobody has, and a listener who hears it will wonder what else you have not thought about.

An estimate also needs a reader. Write it so that somebody else can disagree with one line of it. "We will need four servers" can only be believed or doubted. "Two million visitors, ten pages each, a tenth of them in the busiest hour, 400 pages a second per server" can be corrected, because the person from marketing knows that it is three million, and the person who ran last month's load test knows that it is 300.

## Arithmetic you can do in your head

### Powers of ten

Write every number as a small number times a power of ten, multiply the small numbers, and add the powers. Three million users, each doing 25 actions of 2 KB:

$$3 \times 10^6 \times 2.5 \times 10^1 \times 2 \times 10^3 = 15 \times 10^{10} = 1.5 \times 10^{11} \text{ bytes} = 150 \text{ GB a day}$$

Name the units as you go. The prefixes go up in steps of a thousand:

| Prefix | Power | Something that size |
| --- | --- | --- |
| kilo (k) | $10^3$ | A short email: a few KB |
| mega (M) | $10^6$ | A phone photo: a few MB |
| giga (G) | $10^9$ | A film: a few GB |
| tera (T) | $10^{12}$ | A large disk: a few TB |
| peta (P) | $10^{15}$ | A big company's archive: a few PB |

Computers sometimes count in powers of two instead: a kibibyte (KiB) is 1,024 bytes and a gibibyte (GiB) is about 1.074 billion. The difference is 2.4% at kilo and about 10% at tera. For estimates, ignore it.

### Time

| Period | Seconds | Handy form |
| --- | --- | --- |
| Hour | 3,600 | |
| Day | 86,400 | about $10^5$ |
| Month (30 days) | 2.6 million | about $2.5 \times 10^6$ |
| Year | 31.5 million | about $3 \times 10^7$ |

Dividing by $10^5$ instead of 86,400 makes per-second figures about 14% too low. That is fine for deciding between one database and ten, but know which way the error goes, and redo the sum properly when a number sits near a threshold. From these come conversions worth memorising: 1 million a day is about 12 a second, 10 million about 120, 100 million about 1,200, and a billion about 12,000.

### Bits and bytes

Storage is measured in bytes; network links in bits per second. One byte is eight bits. A 1 Gbit/s link moves at most 125 MB a second; a 10 Gbit/s link about 1.25 GB a second, or about 100 TB a day if it ran flat out. Mixing the two is the commonest error in estimates, and it is always a factor of eight. One of the incidents later in this chapter is about nothing else.

### Seconds of work

Processors, too, are easiest to count in units you can multiply. One core gives you one *core-second* of work each second. If a request needs 20 ms of a core, then a core can do at most $1/0.02 = 50$ of them a second, and a machine with 16 cores at most 800. Turned round, 300 requests a second at 20 ms each are $300 \times 0.02 = 6$ cores' worth of work. This one multiplication answers most questions of the form "is that machine big enough?", and it shows at a glance when a small-looking figure is not small: 5 million records at 30 ms each are 150,000 core-seconds, which is almost 42 hours for a program that does them one after another.

### Doubling

Ten doublings are a factor of 1,024, so call it a thousand. A table that doubles every year is a thousand times bigger in ten years; a binary search among a million rows takes about 20 steps, because a million is a thousand times a thousand. For steady growth there is an old rule of thumb: divide 72 by the percentage and you have the time to double. At 8% a month, traffic doubles in about nine months. The section on growth uses it.

### Twelve quick sums

Speed comes from practice, and these take under a minute each. Cover the right-hand side and say your working aloud.

| Question | Sum | Answer |
| --- | --- | --- |
| 50 million events a day, per second? | 50 × 12 | About 600 |
| How much processor time does a 32-core machine have in a day? | 32 × 86,400 | 2.8 million core-seconds |
| 500 GB over 1 Gbit/s, at 70% of its speed? | 500 GB ÷ 87.5 MB/s | About 1.6 hours |
| Do 3 billion identifiers of 8 bytes fit in memory? | 3 × 8 = 24 GB | Yes |
| 400,000 open apps each ask for news every 30 seconds. Requests a second? | 400,000 ÷ 30 | 13,000 |
| 1% of 6 million users upload a 4 MB photo a day. Storage in a year? | 60,000 × 4 MB × 365 | 88 TB a copy |
| Reading a table of 2 billion rows of 200 bytes, at 1 GB a second? | 400 GB ÷ 1 GB/s | Almost 7 minutes |
| 12,000 jobs of 5 seconds, finished within the hour. Workers? | 60,000 ÷ 3,600 | 17, or 21 at 80% busy |
| One 8-byte reading a second for ten years, from one device? | 315 million × 8 | 2.5 GB |
| Steps to find one key among a billion, halving each time? | A billion is three times ten doublings | 30 |
| Growth of 7% a month: when is it four times today's? | 72 ÷ 7, twice | About 20 months |
| 1,000 machines, each failing once in three years. How often does one fail? | 1,000 ÷ 1,095 days | About one a day |

The last one surprises people. A fault that the owner of one machine meets every few years is part of the daily routine with a thousand, which is one reason why large systems are built differently and not only bigger.

## Guessing a number nobody gave you

Sometimes the prompt contains no numbers at all, and the person across the table shrugs. You can still get within a factor of three, by a method that has little to do with computers: split the unknown into parts you know something about, put bounds on each part, and arrive by two different routes.

Suppose a city of 900,000 people wants an app that shows which of its public drinking taps are working. How many lookups a day should it expect?

**Route one starts from people.** What share of residents would use it in a given week? You do not know. But you know that 1% feels low for something free on a hot day, and that 10% would make it one of the most popular services the city runs. When you have a low bound and a high bound, do not take the point halfway between them. Take the point that is as many *times* above one as it is below the other, the *geometric mean*:

```python
import math


def middle(low, high):
    """The guess that is as many times above the low bound as it is below the high one."""
    return math.sqrt(low * high)
```

`middle(0.01, 0.10)` is about 3%, not 5.5%. The reason to prefer it is that guesses go wrong by factors. If you think that something lies between 20 and 2,000, the ordinary average is 1,010, which is fifty times above your low bound and only twice below the high one. The geometric mean, 200, is ten times away from each, so its worst error is as small as it can be.

So: 900,000 × 3% is about 28,000 people a week, each looking perhaps twice, or about 8,000 lookups a day.

**Route two starts from taps.** The city has 1,400. A tap might be used between 20 and 200 times a day, so take 63, and that makes 89,000 drinks. How many of those people looked at a map first? Most drink because they are walking past. Between 1% and 20%, so 4.5%: about 4,000 lookups a day.

The two routes share no ingredients, and they agree within a factor of two. That is worth far more than either answer. It also ends the exercise, because 4,000 and 8,000 lookups a day are both less than one every ten seconds, and any computer you can buy will do.

When the routes disagree by a factor of thirty, do not average them. One contains a misunderstanding, and finding it teaches you something about the product. Had the second route said 250,000 a day, you would ask who looks up a tap sixty times a week, and discover that the screens in the bus shelters are to show the map as well.

### Where bounds come from

A good bound has a reason attached. These are the usual sources, roughly in order of how much they are worth:

| Source | Example |
| --- | --- |
| A count somebody already keeps for another purpose | Invoices, library cards, tickets sold, last year's phone calls to the help desk |
| A physical limit | A person can scan perhaps one parcel every three seconds; a bus holds 80 |
| The whole population | There cannot be more schools in the app than there are schools |
| A similar thing you know | The city's bin-collection page gets 6,000 visits a day |
| A day in a life | You open your own banking app about four times a week |

The first source is the best and the one engineers most often forget to ask for. Nobody at the council knows "requests per second", but the parks office may know to the pound what it spent on repairing taps, and how many people rang about them.

## How wrong can it be?

An honest estimate has a range. Most people give a range by feel, or multiply all the pessimistic values together and frighten everybody. There is a better way, and it fits in a few lines of code.

For each factor, write a low and a high value such that you would be surprised, one time in ten, to find the truth outside them. For the recipe site's busiest hour, before anybody has measured anything:

| Factor | Low | High |
| --- | --- | --- |
| Visitors a day | 1 million | 4 million |
| Pages each | 5 | 20 |
| Busiest hour over the average | 2 | 5 |

All three low values together give 116 pages a second, and all three high ones 4,600: a range of forty times, useless for a decision. But it would take three separate pieces of bad luck, all in the same direction, to get there. When independent factors are multiplied, their *logarithms* add, and independent errors that add partly cancel. The widths combine like the sides of a right-angled triangle, by squaring, adding and taking the root.

### Python
```python
from statistics import NormalDist


def product_range(*ranges):
    """Multiply factors given as (low, high) ranges you are 90% sure of. Returns (low, middle, high) for the product."""
    centre = math.prod(math.sqrt(low * high) for low, high in ranges)
    spread = math.exp(math.sqrt(sum(math.log(high / low) ** 2 for low, high in ranges)) / 2)
    return centre / spread, centre, centre * spread


def chance_above(limit, *ranges):
    """Chance that the product of the factors is greater than the limit."""
    low, centre, high = product_range(*ranges)
    z90 = NormalDist().inv_cdf(0.95)                      # a 90% range reaches 1.645 standard deviations each way
    sigma = math.log(high / low) / (2 * z90)
    return 1 - NormalDist().cdf(math.log(limit / centre) / sigma)
```

### TypeScript
```typescript
/** Multiply factors given as [low, high] ranges you are 90% sure of. Returns [low, middle, high] for the product. */
function productRange(...ranges: [number, number][]): [number, number, number] {
  const centre = ranges.reduce((product, [low, high]) => product * Math.sqrt(low * high), 1);
  const squares = ranges.reduce((sum, [low, high]) => sum + Math.log(high / low) ** 2, 0);
  const spread = Math.exp(Math.sqrt(squares) / 2);
  return [centre / spread, centre, centre * spread];
}
```

`product_range` treats each range as spanning 90% of a bell curve on a logarithmic scale. `centre` multiplies the geometric means. `spread` adds up the squared widths, takes the root, and turns the result back into a factor. Divided by the 86,400 seconds of a day, the recipe site comes to 248 pages a second at the low end, 732 in the middle and 2,160 at the high end. So the range is a factor of three each way and not six. `chance_above` answers the question you really have. If the threshold is 2,000 pages a second, the chance of being beyond it is about 6%. If it is 1,000, it is 32%.

![A bell-shaped histogram of 200,000 simulated products on a logarithmic axis from 100 to 5,000 pages a second. The middle 90 percent runs from 248 to 2,160; dashed lines at 116 and 4,630 mark every factor at its lowest or highest; the 6 percent above 2,000 is shaded](02-product-spread.svg)
<p align="center">Figure 1: Two hundred thousand draws of visitors × pages × peak. All-low and all-high hardly ever happen</p>

Figure 1 checks the formula by brute force: it draws each factor at random 200,000 times and multiplies. The middle 90% of the draws lies between 250 and 2,155, and 6.3% are above 2,000.

The same sum tells you how far to trust ordinary mental arithmetic. Multiply four numbers, each of which you know to within a factor of two either way, nine times in ten. In principle the product could be out by sixteen. In fact it is within a factor of three four times out of five, within four nine times out of ten, and out by sixteen about once in a thousand.

### Which question to ask next

The widths also tell you what to find out. Squared, the three factors contribute 1.92, 1.92 and 0.84, so visitors and pages each carry 41% of the uncertainty and the peak ratio 18%. Suppose you may ask one question. If a similar site tells you its visitors open 8 to 12 pages, the high end of the answer falls from 2,160 to 1,690, and the chance of passing 2,000 from 6% to 2.4%. If you settle the peak ratio instead, at between 3.0 and 3.4, the high end only falls to 1,970. Work on the widest factor. Polishing a narrow one feels like progress and changes nothing.

### Three warnings

**The errors must be independent.** Suppose that the visitors and the pages per visit both came from the same optimistic slide. Then they are wrong together, nothing cancels, and you should add their widths directly instead of by squares: a factor of four on each side for the pair, where the formula would have said 2.7. Before you believe a combined range, ask whether one cause could push two factors the same way. A television mention pushes visitors and the peak ratio.

**Your ranges are probably too narrow.** Most people who try this for the first time find the truth outside their "90%" ranges far more often than one time in ten. It can be practised. Write down ranges for ten things that you can look up, such as the length of a river, the number of post offices in your country or the size of your team's largest table, and count the misses. If more than one or two are outside, widen by habit.

**A range is no use without a threshold.** Between 250 and 2,200 pages a second, the web servers cost a few hundred pounds a month more or less, and the design is the same throughout: one database, a cache, a delivery network for the pictures. So this range is narrow enough. Had it straddled the point where the data must be split over several databases, it would not have been, and the next step would be a measurement.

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

### The latency ladder

A fuller ladder is worth knowing in outline. The values are rounded orders of magnitude; real hardware varies by a factor of two either way.

| Operation | Roughly |
| --- | --- |
| Read from the processor's own cache | 1 ns |
| Read from main memory | 100 ns |
| Read 1 MB in sequence from memory | 50 µs |
| Random read from a solid state drive (SSD) | 100 µs |
| Round trip between two machines in one data centre | 500 µs |
| Read 1 MB in sequence from an SSD | 1 ms |
| Seek on a spinning disk | 10 ms |
| Round trip within one continent | 30 ms |
| Round trip between continents | 150 ms |

Figure 2 draws the ladder on a logarithmic scale, where equal distances mean equal multiples. On an ordinary scale the memory read would be invisible next to the ocean crossing.

![Bars on a logarithmic scale from one nanosecond to one second, for memory, SSD, network and disk operations](02-latency-ladder.svg)
<p align="center">Figure 2: The latency ladder; each dashed line is a thousand times the one before</p>

Three lessons fall out. A request that reads memory a thousand times is still a hundred times faster than one disk seek. One ocean crossing costs more than hundreds of trips within a data centre, which is why services keep copies of data near their users. And a page that makes ten calls one after another, even within one building, pays 5 ms in round trips before any work is done.

### Distance sets a floor

Most rungs of the ladder get faster as hardware improves. The bottom two do not. Light travels through glass fibre at about 200,000 km a second, two-thirds of its speed in empty space, and nothing you buy will hurry it. A kilometre there and back takes 10 microseconds, which gives the most useful shortcut in this section: **a round trip costs at least 1 ms for every 100 km.**

| Between | Straight line | Floor for a round trip |
| --- | --- | --- |
| Two data centres on either side of a city | 35 km | 0.35 ms |
| London and Edinburgh | 530 km | 5 ms |
| London and New York | 5,600 km | 56 ms |
| London and Singapore | 10,900 km | 109 ms |
| London and Sydney | 17,000 km | 170 ms |

Cables do not run in straight lines, and every switch adds a little, so expect to measure between one and a half and two times the floor on a long route. The floor is for ruling things out. If somebody promises that a write will be confirmed by copies in London and New York within 20 ms, you do not need to read the design.

### Adding up one page

The ladder earns its place when you add up a whole request. Take a reader 30 ms from the server, opening the recipe site for the first time on a fresh connection.

| Step | Cost |
| --- | --- |
| Open the connection (TCP): one round trip | 30 ms |
| Agree on encryption (TLS 1.3): one more | 30 ms |
| Send the request and get the first bytes: one more | 30 ms |
| Six cache reads one after another, 0.5 ms each | 3 ms |
| One database read: a round trip and an SSD read or two | 0.7 ms |
| Assemble the page | 5 ms |
| The rest of an 80 KB page: two more round trips, as the next section explains | 60 ms |
| Total | about 160 ms |

Of those 160 ms, the server's own work is 9. A team that spends a month making the code twice as fast would win 4 ms. Keeping connections open, so that the second page skips the first two rows, wins 60, and answering from somewhere 10 ms away wins 100. Ask what the time is made of before you ask how to reduce it.

### Capacity of one machine

Rough planning values for one modern server. They vary widely with the work done per request, so replace them with measurements as soon as you can.

| Resource | Planning value |
| --- | --- |
| Simple web requests, no heavy computation | 1,000 to 5,000 a second |
| Relational database: small indexed reads served from memory | 10,000 to 50,000 a second |
| Relational database: small durable writes | 1,000 to 10,000 a second |
| In-memory key-value store | 100,000 or more operations a second |
| Memory | 64 to 512 GB |
| SSD storage | A few TB to tens of TB |
| Network card | 10 to 25 Gbit/s |

### Sizes of things

| Thing | Typical size |
| --- | --- |
| A database row with a few short fields | 100 to 500 bytes |
| A short text message with its details | About 1 KB |
| The HTML and data of a web page, without images | 50 to 100 KB |
| A thumbnail image | 20 to 50 KB |
| A photo from a phone | 2 to 5 MB |
| A minute of compressed speech | About 1 MB |
| A minute of high-definition video | 20 to 40 MB |

## Moving large things

"We'll just copy it across" is a sentence with a number hidden in it. Work the number out before anybody plans a weekend around it.

```python
def round_trip_floor_ms(kilometres):
    """The least possible round trip over glass fibre, in which light covers about 200,000 km a second."""
    return 2 * kilometres / 200_000 * 1000


def transfer_seconds(size_bytes, link_bits_per_second, round_trip_s=0.0, window_bytes=None, efficiency=0.7):
    """Time to copy something over one connection. A window limits how much may be on its way unconfirmed."""
    speed = link_bits_per_second / 8 * efficiency
    if window_bytes is not None and round_trip_s > 0:
        speed = min(speed, window_bytes / round_trip_s)
    return size_bytes / speed


def round_trips_to_send(size_bytes, first_window=14_600):
    """Round trips a new connection needs for a response, if it doubles what it sends each time and nothing is lost."""
    trips, sent, window = 0, 0, first_window
    while sent < size_bytes:
        sent += window
        window *= 2
        trips += 1
    return trips
```

Links rarely deliver what is printed on them, because of headers, other traffic and imperfect software. `transfer_seconds` assumes 70% unless told otherwise. Figure 3 draws what it gives for four speeds.

![Lines on logarithmic scales: time to copy from 10 gigabytes to 1 petabyte over 100 Mbit/s, 1 Gbit/s and 10 Gbit/s links and from a disk at 200 megabytes a second, with horizontal lines at one hour, one day, one week and one month](02-moving-data.svg)
<p align="center">Figure 3: How long a copy takes. Links are counted at 70% of their printed speed</p>

Read off a few. One terabyte over 1 Gbit/s takes about three hours. A 14 TB database takes nearly two days at that speed, and over 19 hours even from a disk in the same rack that reads 200 MB a second. A petabyte over 10 Gbit/s takes thirteen days. The last two are not exotic: the first is a restore from backup, the second is what leaving a storage provider means. One of the incidents and one of the case studies turn on them.

### Why a fast link can be slow

Distance spoils the sum in a way that surprises people. A sender does not pour data into the link and hope. It keeps a limited amount on its way without confirmation, called the *window*, and then waits to hear that some has arrived. Each round trip can therefore carry one window at most:

$$\text{speed} \le \frac{\text{window}}{\text{round trip}}$$

With a 64 KiB window and 150 ms to the other continent, that is 437 KB a second, or 3.5 Mbit/s, whether the link is rated at 100 Mbit/s or 100 Gbit/s. To fill a 1 Gbit/s link over that distance, $125 \text{ MB/s} \times 0.15 \text{ s} \approx 19$ MB must be in flight at any moment. This product of speed and delay has a name, the *bandwidth-delay product*, and it is worth working out whenever a long-distance copy is mysteriously slow. Modern systems grow the window by themselves when they are allowed to. Old software, or a setting somebody fixed years ago, does not. Several connections side by side each get a window of their own, which is why copying tools open many.

### The first few round trips

A new connection starts cautiously. The usual starting window today is ten packets, about 14,600 bytes, and while nothing is lost it roughly doubles with every round trip. So a response of 14 KB arrives in one round trip, 80 KB in three, and 1.5 MB in seven, *however fast the link is*. For a reader 150 ms away, those are 150, 450 and 1,050 ms. The 80 KB recipe page would reach that reader 300 ms sooner if its first screen fitted in 14 KB, and a faster server would change nothing. This is a rule of thumb about idealised connections, but the shape is right: for small responses far away, count round trips, and for large ones nearby, count bytes.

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

The function follows the four steps. `per_day` is people times actions. Dividing by 86,400 gives the average rate, and multiplying by `peak_factor` gives the rate to design for. The default of 4 sits in the usual range of 2 to 5; a later section shows how to choose it properly. The last line multiplies by bytes and by 365 days, and divides by $10^9$ to get gigabytes. Called with `(2_000_000, 1, 200)` for the saves, it gives 23 a second on average, 93 at peak and 146 GB a year.

### Finishing the recipe estimate

Three more numbers complete the picture.

**Bandwidth.** Suppose each page sends 80 KB of HTML and data, plus 1.5 MB of photos. The pages come to $2 \times 10^7 \times 8 \times 10^4 = 1.6$ TB a day: about 150 Mbit/s on average and 600 Mbit/s at peak, easy for a few servers. The photos come to 30 TB a day, nearly 3 Gbit/s on average and 11 Gbit/s at peak. They belong on a *content delivery network*, a set of caches near the users that serve files on your behalf, not on your own web servers.

**Memory.** If the site has 50,000 recipes at about 20 KB each, the whole catalogue is 1 GB. It fits in the memory of every web server. Many products are like this: the data people read is far smaller than it first appears.

**Machines.** If one web server handles 400 pages a second, how many do you need for 926 a second at peak? Not three. A server that is fully busy builds long queues, as a later section shows, and a server can fail at the worst moment. Plan to run at about 60% of capacity at peak, and add a spare.

#### Python
```python
import math


def servers_needed(peak_per_second, per_server, busy_target=0.6, spares=1):
    """Machines to carry the peak without running hot, plus spares for failures."""
    if peak_per_second < 0 or per_server <= 0 or not 0 < busy_target <= 1:
        raise ValueError("rates must be positive and the target a fraction")
    machines = peak_per_second / (per_server * busy_target)
    return math.ceil(round(machines, 9)) + spares
```

#### TypeScript
```typescript
/** Machines to carry the peak without running hot, plus spares for failures. */
function serversNeeded(peakPerSecond: number, perServer: number, busyTarget = 0.6, spares = 1): number {
  if (peakPerSecond < 0 || perServer <= 0 || !(busyTarget > 0 && busyTarget <= 1)) {
    throw new RangeError("rates must be positive and the target a fraction");
  }
  const machines = peakPerSecond / (perServer * busyTarget);
  return Math.ceil(Number(machines.toFixed(9))) + spares;
}
```

`servers_needed(926, 400)` is 5: four to carry the peak at 58% busy, and one spare. The rounding before the ceiling matters more than it looks. In floating point, $228 \times 0.6$ is a hair below 136.8, so 7,524 requests a second at 228 per server comes out as 55.00000000000001 machines rather than exactly 55, and a plain ceiling would order one machine too many. Rounding to nine decimal places wipes out that dust without hiding any real fraction.

## Where the load lands

"926 pages a second" describes the front door. Behind it, one page sets off many smaller pieces of work, and each machine feels only its own share. An estimate that stops at the door sizes the web servers and nothing else.

Write down what each kind of work causes, one step at a time, and let a short program multiply it out.

```python
from graphlib import TopologicalSorter


def load_everywhere(arrivals, calls):
    """Work per second reaching every part. `calls[a][b]` is how many times one unit of work at a causes work at b."""
    callers = {part: set() for part in calls}
    for part, targets in calls.items():
        for target in targets:
            callers.setdefault(target, set()).add(part)
    load = {part: arrivals.get(part, 0.0) for part in callers}
    for part in TopologicalSorter(callers).static_order():         # every caller comes before what it calls
        for target, times in calls.get(part, {}).items():
            load[target] += load[part] * times
    return load
```

`TopologicalSorter`, from the standard library, puts the parts in an order in which every caller comes before whatever it calls, so that a part's load is complete before it is passed on. If the parts call each other in a circle it raises an error, which is a useful discovery in itself.

For the recipe site at its peak, 926 pages and 93 saves a second arrive. The table says what one unit of each causes; the figures are the team's guesses, to be replaced by measurements.

| Work | Causes |
| --- | --- |
| A page view, or a save | 1 request at a web server |
| A web request | 1 session read, 6 cache reads, 0.1 searches |
| A cache read | 0.15 database reads, for the misses |
| A search | 8 shard queries, because the index is split in 8 |
| A save, in addition | 1 table row, 3 index entries, 1 log record |
| Each row, entry or record | 3 disk writes, one per copy of the database |

![A tree of boxes. 926 pages and 93 saves a second enter 1,019 web requests, which fan out into 6,114 cache reads, 917 database reads and 815 shard queries; the 93 saves become 1,395 small disk writes](02-load-tree.svg)
<p align="center">Figure 4: The same second, seen from the front door and from behind it</p>

Figure 4 shows the result, and two things in it would have been missed. The 93 saves have become 1,395 small writes to disk, fifteen for each save, so counted across its three copies this "read-heavy" database does more writes than reads. Real databases gather many of those into one physical write, but the work of preparing them is done. And searches, only a tenth of requests, cause nearly as many shard queries as there are pages, because each one asks all eight shards.

The multiplier is called *amplification*, and its danger is that it changes quietly. A developer adds a seventh cache read to the page, or a fourth index to the table. Nothing at the front door moves, and a machine two or three steps behind it gets a fifth more work. When a component is unexpectedly busy, recompute its multiplier before you look for more visitors.

## Three more worked estimates

Different products are heavy in different ways. Each of these is dominated by a different number.

### Bike-share positions: heavy on writes

A city has 8,000 hire bikes, each reporting its position every 10 seconds, day and night, so the operator can find them and spot theft.

| Step | Working | Result |
| --- | --- | --- |
| Writes | 8,000 ÷ 10 s | 800 a second, all day |
| Peak factor | Bikes report whether or not anyone rides them | About 1 |
| One record | Bike, time, position, battery, plus storage overhead | About 100 bytes |
| Per day | 800 × 86,400 × 100 bytes | 6.9 GB |
| Per year | × 365 | 2.5 TB |

Reads are few: the operator's map and the app showing nearby bikes, perhaps 50 a second at the busiest. So this system is heavy on writes, which is unusual for a consumer product. 800 small writes a second fits one relational database if they are written in batches, but it leaves little room for the fleet to grow tenfold. Most rows are never read after a day, so they suit a store built for append-only, time-stamped data, or a plan to keep raw positions for 30 days and only one per bike per minute after that. Chapter 3, Choosing Where Data Lives, looks at such stores.

### Homework at midnight: heavy on peaks

Chapter 1 met a school portal where 40,000 students hand in two pieces of work a week, mostly due on Sunday at 23:59.

| Step | Working | Result |
| --- | --- | --- |
| Submissions a week | 40,000 × 2 | 80,000 |
| Average rate | 80,000 ÷ 604,800 s | 0.13 a second |
| Last hour, half of them | 40,000 ÷ 3,600 s | 11 a second |
| Last five minutes, a fifth | 16,000 ÷ 300 s | 53 a second |
| Upload traffic then | 53 × 2 MB | 107 MB/s, about 850 Mbit/s |
| Storage | 80,000 × 2 MB × 52 | 8.3 TB a year |

The average says one small server. The last five minutes say a peak four hundred times the weekly average, and sizing for the average guarantees failure at the only moment anyone cares about. The numbers also point to the remedy. Storage is modest, so the cost of the spike lies in accepting uploads. Sending files straight to object storage and recording a receipt time, as Chapter 1 proposed, moves the heavy part away from the portal's own servers.

### A podcast host: heavy on bandwidth

A service hosts 5,000 shows, each publishing two 50 MB episodes a week, and serves 3 million downloads a day.

| Step | Working | Result |
| --- | --- | --- |
| New audio a year | 5,000 × 2 × 52 × 50 MB | 26 TB |
| Downloads a day | 3 million × 50 MB | 150 TB |
| Average outbound traffic | 150 TB ÷ 86,400 s × 8 | about 14 Gbit/s |
| Peak, morning commute, factor 3 | × 3 | about 42 Gbit/s |

Storage grows by an ordinary 26 TB a year, yet every day the service sends out nearly six times that. The design question is not how to store audio but how to deliver it, and outbound traffic will dominate the bill. A delivery network is not optional.

## Peaks: the number that sizes the system

Traffic is never flat. People sleep, commute, eat and watch television at roughly the same times. Figure 5 shows a day on the recipe site, one bar per hour.

![Twenty-four hourly bars, low overnight and highest at 18:00, with the daily average drawn as a dashed line](02-daily-curve.svg)
<p align="center">Figure 5: A day of traffic on the recipe site; the busiest hour carries 10% of the day</p>

The busiest hour, from six to seven in the evening when people decide what to cook, carries 10% of the day's pages. If traffic were flat, each hour would carry $1/24$, about 4.2%. So the peak runs at $0.10 \times 24 = 2.4$ times the average. In general, if a share $s$ of a day's traffic arrives in a window of $w$ seconds, that window runs at $s \times 86{,}400 / w$ times the daily average.

### Python
```python
def peak_ratio(share_in_window, window_seconds):
    """How many times the day's average rate the busiest window runs at."""
    if not 0 < share_in_window <= 1:
        raise ValueError("share must be above 0 and at most 1")
    if not 0 < window_seconds <= 86_400:
        raise ValueError("the window must fit inside one day")
    return share_in_window * 86_400 / window_seconds
```

### TypeScript
```typescript
/** How many times the day's average rate the busiest window runs at. */
function peakRatio(shareInWindow: number, windowSeconds: number): number {
  if (!(shareInWindow > 0 && shareInWindow <= 1)) throw new RangeError("share must be above 0 and at most 1");
  if (!(windowSeconds > 0 && windowSeconds <= 86_400)) throw new RangeError("the window must fit inside one day");
  return (shareInWindow * 86_400) / windowSeconds;
}
```

`peak_ratio(0.10, 3600)` is 2.4. Narrow the window and the ratio climbs: if 2% of the day arrives in the busiest minute, that minute runs at $0.02 \times 1{,}440 = 28.8$ times the average. Which window matters depends on what you are sizing. Machines that take minutes to add care about the busiest few minutes; a queue that absorbs bursts cares about the busiest hour.

The daily curve is only one source of peaks, and often not the biggest:

| Source | Example | Typical size |
| --- | --- | --- |
| Time of day | Evening meal planning | 2 to 3 times the daily average |
| Deadlines | Sunday homework | Hundreds of times the weekly average |
| Season | A shop's last week before a holiday | 3 to 10 times a normal week |
| Something everyone sees at once | A television mention | 10 to 100 times, within a minute or two |
| Your own messages | A notification sent to every user at once | See below |
| Retries | Clients retrying after an outage | Can double or triple the load when you can least afford it |

The notification case is self-inflicted and easy to miss. An app with 2 million users who open it five times a day averages about 116 opens a second. Send all 2 million a notification at 18:00, and if 5% tap it within a minute, that is 100,000 opens in 60 seconds: about 1,700 a second, more than fourteen times the average, caused by your own button. Sending in batches over twenty minutes flattens it.

### Reading the peak from a log

Once a system is running, stop guessing the ratio. Take the arrival times from a day's log and slide a window along them.

```python
def busiest_window(times, window):
    """(most events in any window of this length, how many times the average rate that is). `times` must be sorted."""
    if len(times) < 2 or times[0] == times[-1]:
        raise ValueError("an average rate needs arrivals at two different times")
    first = most = 0
    for last, now in enumerate(times):
        while times[first] <= now - window:
            first += 1
        most = max(most, last - first + 1)
    span = times[-1] - times[0]
    return most, (most / window) / (len(times) / span)
```

`busiest_window` keeps two positions in the sorted list. The later one visits every arrival, and the earlier one catches up until the two are less than a window apart, so the whole log is read once. A log whose arrivals all carry the same time has no average rate, so the function refuses it rather than dividing by zero.

To see what it reveals, take an invented site with 200,000 visits a day that follow the curve in Figure 5, and a newsletter that goes out at 10:00 and brings 4,000 more, most of them within a few minutes. Measured at six window lengths:

| Window | Busiest, ordinary day | Times the average | With the newsletter | Times the average |
| --- | --- | --- | --- | --- |
| 1 hour | 20,156 | 2.4 | 20,156 | 2.4 |
| 15 minutes | 5,155 | 2.5 | 6,092 | 2.9 |
| 5 minutes | 1,778 | 2.6 | 3,902 | 5.5 |
| 1 minute | 406 | 2.9 | 1,252 | 8.8 |
| 10 seconds | 84 | 3.6 | 239 | 10.1 |
| 1 second | 21 | 9.1 | 35 | 14.8 |

![Peak ratio against window length on logarithmic axes for an ordinary day and a newsletter day. Both are 2.4 at an hour; the newsletter line climbs from fifteen minutes downwards, and both rise steeply below ten seconds](02-peak-window.svg)
<p align="center">Figure 6: The same day has many peak ratios. The newsletter is invisible in the hourly figure</p>

A dashboard that shows requests per hour would have reported a perfectly ordinary day: the newsletter's ten o'clock hour is still quieter than the evening. Yet for one minute the site ran at almost nine times its average. If people say "the site was slow this morning" and the hourly graph shows nothing, shorten the window before you doubt the people.

### Small numbers are bumpy

Look again at the ordinary day. Nothing happened on it, and still the busiest second ran at nine times the average, where the busiest hour ran at 2.4. Part of the rise in Figure 6 has no cause at all. When many people act independently, arrivals come in clumps, by luck.

The clumps follow a simple rule. If a second brings $a$ arrivals on average, the actual number typically strays from that by about $\sqrt{a}$. Over an hour you will meet a second roughly three and a half such strides above the average. `busiest_second` works it out properly, by adding up the chance of 0, 1, 2 and more arrivals until what remains is too rare to expect in the time.

```python
def busiest_second(average, seconds):
    """A count that random arrivals exceed in only about one second out of `seconds`."""
    term = math.exp(-average) if average < 700 else 0.0
    if term == 0.0:                                        # too many to add up one by one: use the bell curve
        return math.ceil(average + NormalDist().inv_cdf(1 - 1 / seconds) * math.sqrt(average))
    count, below = 0, term                                 # below = chance of at most `count` arrivals
    while 1 - below > 1 / seconds:
        count += 1
        term *= average / count
        below += term
    return count
```

| Average per second | Busiest second in an hour | Ratio |
| --- | --- | --- |
| 1 | 6 | 6 |
| 4 | 12 | 3 |
| 23 | 41 | 1.8 |
| 100 | 136 | 1.4 |
| 926 | 1,032 | 1.1 |
| 10,000 | 10,346 | 1.03 |

![Two strips showing sixty seconds of random arrivals, each drawn as a multiple of its own average. At 4 a second the bars jump between 0 and 2.5 times the average; at 400 a second they hardly leave it](02-small-rates.svg)
<p align="center">Figure 7: One simulated minute at 4 a second and at 400 a second, each drawn relative to its own average</p>

Two consequences follow. A small system needs a larger allowance for luck: at 4 requests a second, allow for 12, on top of anything you allow for the time of day. And a large load that you divide into many small ones becomes bumpy again. Two thousand requests a second is a smooth stream whose busiest second in an hour is 8% over the average. Spread evenly over a hundred servers it is a hundred streams of 20 a second, and each of those meets a second with more than 37 in it about once an hour. With a hundred of them, some server is having that second about every 36 seconds. This is one reason why the parts of a divided system run at lower levels of use than the whole suggests.

### Peaks that line up

When several services share a database, a link or a team, their peaks do not simply add. A swimming pool's booking site is busiest at 07:00, when places for the day are released; its café's ordering page at 12:30; the nightly statistics at 02:00. If each needs 1,000 queries a second at its own peak and 100 otherwise, the shared database sees at most 1,200 and not 3,000.

The saving is real, and it depends on the peaks staying apart. Ask what could bring them together. Usually it is something from outside: the end of an outage, after which every client reconnects at once; a release that empties every cache; a public holiday on which all three happen at ten in the morning; or a timer, because people who schedule jobs like round hours. If one such day is possible, size for the *sum* on that day, or decide beforehand which of the three has to wait. The arithmetic takes a line. The list of coincidences is the real work, and the person to ask is whoever was on call last year.

## Growth, and the date you run out

An estimate for today answers half the question. The other half is *when*. "We are at 40% of what the database can take" sounds comfortable, and may mean four years or six months.

```python
def months_until(now, limit, monthly_growth):
    """Months until something growing by a fixed share each month reaches the limit."""
    if now >= limit:
        return 0.0
    if monthly_growth <= 0:
        return math.inf
    return math.log(limit / now) / math.log(1 + monthly_growth)
```

The bike store takes 800 writes a second, and its single database, by the team's own measurement, can take 3,000. If the operator adds 40% more bikes a year, `months_until(800, 3000, 1.4 ** (1/12) - 1)` gives 47 months. If the scheme is a hit and grows by 8% every month, it is 17. That is the same 27% of the limit today, with very different work to do tomorrow.

![Three curves from 800 writes a second towards a limit line at 3,000: 40 percent a year crosses it after 47 months, 8 percent a month after 17, and a fleet that stops at 16,000 bikes levels off at 1,600 and never does](02-growth-dates.svg)
<p align="center">Figure 8: Three forecasts for the same store. The date that matters is the crossing, less the time the remedy takes</p>

Now subtract how long the remedy takes. If moving to a divided store is five months of work, the hit version leaves a year before the work must *start*. Write that date down, and not the date of the crossing. A crossing in month 17 is something everybody agrees is far away. "Start by December" goes into a plan.

### What grows how

Three things that are easily mixed up:

**A rate that grows steadily** doubles in a fixed time. Use the function.

**A store that is only added to** grows even if the business does not. At 6.9 GB a day, the bikes fill a 4 TB disk in 580 days with no growth at all. If the daily amount also grows, storage accelerates; `storage_after`, further on, adds it up year by year.

**A thing with a ceiling** stops. Every curve of enthusiastic early growth, drawn onwards by formula, sooner or later includes more customers than there are people. The city has permits for 16,000 bikes. Once they are on the street, the writes stand at 1,600 a second, and this store never needs dividing for as long as each bike reports every ten seconds. Ask for the ceiling first. "How many schools are there?" can remove a whole chapter of work from a design.

The most useful habit is to ask what a doubling would break, and then what the next would. Doubling the recipe site's visitors needs four more web servers and nothing else. The second doubling takes the busiest hour's photo traffic to 44 Gbit/s, which is a matter for a contract and not for an engineer. The third brings 7,300 database reads a second, still within reach of one machine. Three doublings, a factor of eight, and only the bill has changed shape. Go through your own system like this and the first thing to break is usually one that nobody had listed.

## Little's law

To work out how many requests are in progress at once, multiply how many arrive each second by how long each one takes:

$$L = \lambda \cdot W$$

At 1,000 requests per second and 50 milliseconds each, 50 are in progress at any moment. If a slow dependency stretches that to 2 seconds, the figure becomes 2,000. This is how a small delay in one place exhausts connections in another.

Here $\lambda$ (lambda) is the arrival rate, $W$ the average time each item spends inside, and $L$ the average number inside. The law holds for any stable system, whatever the pattern of arrivals, which is what makes it so useful. A bakery that gets two customers a minute, each spending six minutes inside, has on average twelve people in the shop. You need to know nothing else about the bakery.

### Python
```python
def in_flight(arrivals_per_second, seconds_each):
    """Little's law: the average number of requests in progress at once."""
    return arrivals_per_second * seconds_each
```

### TypeScript
```typescript
/** Little's law: the average number of requests in progress at once. */
function inFlight(arrivalsPerSecond: number, secondsEach: number): number {
  return arrivalsPerSecond * secondsEach;
}
```

The function is one line; its value lies in where you apply it. Every resource a request holds for its whole life, such as a thread, a database connection, a place in a queue or memory for an open upload, must be provided $L$ times over.

### Why it holds

A law that ignores everything about the arrivals, the queue and the server sounds too good. The reason is that both sides measure the same area.

Draw one horizontal bar for each customer, from the moment of arriving to the moment of leaving, as in Figure 9. The total length of the bars can be found in two ways. Add them up customer by customer, and you get the number of customers times the average stay. Or stand at each moment and count how many bars are above it, and add that up along the clock: the length of the period times the average number inside.

![Five horizontal bars for five customers over ten minutes, above a staircase counting how many are inside at each moment. The shaded area is 19 customer-minutes either way](02-area-law.svg)
<p align="center">Figure 9: Five customers in ten minutes. Added along the rows or along the clock, the time spent inside comes to 19 minutes</p>

In the figure both ways give 19 customer-minutes. Divide by the ten minutes: 1.9 people inside on average, which is 0.5 arrivals a minute times 3.8 minutes each. Nothing was assumed about how they came or who was served first. John Little published a general proof in 1961, and the picture is its heart. The function below does the two sums separately, from a list of arrivals and departures.

```python
def little_from_log(visits):
    """From (arrived, left) pairs: (average number inside, arrivals per second, average seconds inside)."""
    start = min(arrived for arrived, _ in visits)
    end = max(left for _, left in visits)
    changes = sorted([(arrived, 1) for arrived, _ in visits] + [(left, -1) for _, left in visits])
    inside, area, last = 0, 0.0, start
    for moment, change in changes:
        area += inside * (moment - last)                   # people inside, times how long that lasted
        inside, last = inside + change, moment
    spent = sum(left - arrived for arrived, left in visits)
    return area / (end - start), len(visits) / (end - start), spent / len(visits)
```

`little_from_log([(0, 6), (1, 3), (2, 9), (5, 7), (8, 10)])` returns `(1.9, 0.5, 3.8)`. The first number was counted along the clock and the other two along the customers. It is exact here because everybody who came in also left within the period. Over a long enough stretch of a live system, the few who straddle its ends stop mattering.

### A slow dependency, traced

An order service takes 1,000 requests a second. Its own work takes 30 ms, but each request holds a database connection while it also calls a stock service, and the pool has 200 connections. Follow what happens as the stock service slows:

| Stock service takes | Time per request | Connections in use, $1{,}000 \times W$ | What happens |
| --- | --- | --- | --- |
| 20 ms | 50 ms | 50 | Comfortable: a quarter of the pool |
| 100 ms | 130 ms | 130 | Fine, but the margin has gone |
| 170 ms | 200 ms | 200 | Pool exhausted; new requests start to wait |
| 1,970 ms | 2,000 ms | 2,000 needed | Ten times the pool; nearly every request times out |

Nothing about the order service changed. A slowdown in a service it calls has used up a resource it owns, and now it fails too, even for requests that never needed the stock service. Two fixes follow directly from the law: do not hold a scarce resource while waiting on something else, and put a time limit on every call so that $W$ cannot grow without bound. Chapter 7, When Things Fail, builds on both.

Little's law also sizes the homework portal. If each of the 53 uploads a second takes 5 seconds on a typical home connection, 265 are in progress at once. On congested phone connections each might take 30 seconds, and then about 1,600 are in progress. That is another reason to let students upload straight to object storage, which is built to hold thousands of slow connections open.

### Used backwards

The law has three quantities, and any two give the third. Often the one you want is the one nobody measures.

A help desk has 60 tickets open and closes 12 a day. How long does a customer wait for an answer? $W = L/\lambda = 60/12 = 5$ days, without looking at a single ticket. A database reports 40 queries running on average and 2,000 finished a second, so each spends 20 ms inside it, whatever the slow-query log says. A choir gains 25 members a year and people stay for 8, so it is heading for 200 members, and if the hall holds 150 there is a decision to make.

Two slips are common. Both numbers must describe the same boundary: if requests that are refused at the door count as arrivals but not as time inside, the sum is meaningless, so use the rate of those let in. And the law speaks of averages only. A pool of exactly $L$ connections is too small about half the time.

## Why busy systems slow down

A server that can do 100 requests a second sounds as if it should cope with 95. In practice, at 95 it is miserable. Requests do not arrive evenly; they bunch up, and while one bunch is being served the next is queueing. The busier the server, the less spare time it has to clear each bunch before the next one arrives.

The simplest model of this, one server with random arrivals and random amounts of work, is called M/M/1. If each request needs $S$ seconds of work and the server is busy a fraction $\rho$ (rho) of the time, the average time a request spends waiting and being served is:

$$W = \frac{S}{1 - \rho}$$

### Python
```python
def response_time(service_seconds, utilisation):
    """Average time spent in a single-server queue with random arrivals (the M/M/1 model)."""
    if not 0 <= utilisation < 1:
        raise ValueError("utilisation must be at least 0 and below 1")
    return service_seconds / (1 - utilisation)
```

### TypeScript
```typescript
/** Average time spent in a single-server queue with random arrivals (the M/M/1 model). */
function responseTime(serviceSeconds: number, utilisation: number): number {
  if (!(utilisation >= 0 && utilisation < 1)) throw new RangeError("utilisation must be at least 0 and below 1");
  return serviceSeconds / (1 - utilisation);
}
```

With 50 ms of work per request:

| Server busy | Average time | Times the bare work |
| --- | --- | --- |
| 50% | 100 ms | 2 |
| 70% | 167 ms | 3.3 |
| 80% | 250 ms | 5 |
| 90% | 500 ms | 10 |
| 95% | 1,000 ms | 20 |
| 99% | 5,000 ms | 100 |

Figure 10 draws the same numbers. The curve is gentle up to about 70% and then turns sharply upward. Going from 90% to 95% busy, about 5% more traffic, doubles the response time.

![Response time as a multiple of the work, rising slowly until about 70% busy and then very steeply, with simulated points on the curve](02-busy-curve.svg)
<p align="center">Figure 10: Response time against how busy the server is; the line is the formula, the dots a simulation</p>

The formula gives the average. For this model the slow end follows from it: the 95th percentile is three times the average and the 99th 4.6 times. At 80% busy, with 50 ms of work, the average is 250 ms and one request in a hundred takes longer than 1.15 seconds, although nothing is broken.

You need not take the formula on trust. A short simulation draws random gaps between arrivals and random amounts of work, runs a first-come, first-served queue and measures what happens.

```python
import random
from collections import deque


def simulate_queue(arrival_rate, mean_service, customers=200_000, seed=1):
    """One server, first come first served, random arrivals and service times.

    Returns (average number in the system as seen by arrivals, average time in the system).
    """
    rng = random.Random(seed)
    now = 0.0
    server_free_at = 0.0
    leaving = deque()          # departure times of requests still in the system
    seen_total = 0
    time_total = 0.0
    for _ in range(customers):
        now += rng.expovariate(arrival_rate)
        while leaving and leaving[0] <= now:
            leaving.popleft()
        seen_total += len(leaving)
        start = max(now, server_free_at)
        server_free_at = start + rng.expovariate(1 / mean_service)
        leaving.append(server_free_at)
        time_total += server_free_at - now
    return seen_total / customers, time_total / customers
```

Each pass of the loop is one request. `now` moves forward by a random gap; `expovariate` draws gaps of the kind you get when many independent people act at random. Before the new request joins, every request whose departure time has passed is removed from `leaving`, and the number still there is what this arrival finds ahead of it. The request starts when it arrives or when the server is free, whichever is later, and leaves after a random amount of work. Because service is first come, first served, departures happen in order, so a double-ended queue holds them.

Run it with 50 ms of work per request at several arrival rates, 200,000 requests each:

| Busy | Formula | Simulated time | Number found inside | $\lambda \times W$ |
| --- | --- | --- | --- | --- |
| 50% | 100 ms | 100 ms | 1.00 | 1.00 |
| 70% | 167 ms | 166 ms | 2.32 | 2.32 |
| 80% | 250 ms | 249 ms | 3.98 | 3.98 |
| 90% | 500 ms | 493 ms | 8.86 | 8.88 |
| 95% | 1,000 ms | 1,102 ms | 20.99 | 20.93 |

Two things are confirmed at once. The times follow $S / (1 - \rho)$. And the number inside, counted directly by each arrival, matches $\lambda \times W$: Little's law, checked from another direction. The 95% row is furthest off because near the wall one long burst can sway the average. The busier a system, the longer you must watch it before its average settles, and that is true of real systems too.

Real servers are not exactly M/M/1. The shape, gentle and then a wall, appears everywhere from databases to motorway traffic, but where the wall stands depends on two things the simple model leaves out: how many workers share the queue, and how uneven the work is.

### Many workers, one queue

A server with eight workers is not eight little servers. If the eight take requests from one common queue, a request waits only when all eight are occupied, and that is much rarer than one being occupied. The formula for the chance of it was worked out by the Danish mathematician A. K. Erlang, who in the 1910s had to decide how many lines and operators a telephone exchange needed.

#### Python
```python
def chance_of_waiting(servers, busy):
    """Erlang's formula: the chance that an arrival finds every server occupied, when each is busy this share of the time."""
    work = servers * busy                                  # servers' worth of work arriving
    blocked = 1.0
    for n in range(1, servers + 1):
        blocked = work * blocked / (n + work * blocked)
    return blocked / (1 - busy * (1 - blocked))


def pooled_time(service_seconds, busy, servers):
    """Average time in a system where one queue feeds several equal servers (the M/M/c model)."""
    if not 0 <= busy < 1:
        raise ValueError("busy must be at least 0 and below 1")
    wait = chance_of_waiting(servers, busy) * service_seconds / (servers * (1 - busy))
    return service_seconds + wait


def servers_for(rate, service_seconds, target_seconds):
    """The fewest servers behind one queue that keep the average time within the target."""
    if target_seconds <= service_seconds:
        raise ValueError("no number of servers makes the work itself faster")
    servers = math.floor(rate * service_seconds) + 1       # any fewer and the queue never stops growing
    while pooled_time(service_seconds, rate * service_seconds / servers, servers) > target_seconds:
        servers += 1
    return servers
```

#### TypeScript
```typescript
/** Erlang's formula: the chance that an arrival finds every server occupied, when each is busy this share of the time. */
function chanceOfWaiting(servers: number, busy: number): number {
  const work = servers * busy;
  let blocked = 1;
  for (let n = 1; n <= servers; n++) blocked = (work * blocked) / (n + work * blocked);
  return blocked / (1 - busy * (1 - blocked));
}

/** Average time in a system where one queue feeds several equal servers (the M/M/c model). */
function pooledTime(serviceSeconds: number, busy: number, servers: number): number {
  if (!(busy >= 0 && busy < 1)) throw new RangeError("busy must be at least 0 and below 1");
  return serviceSeconds + (chanceOfWaiting(servers, busy) * serviceSeconds) / (servers * (1 - busy));
}

/** The fewest servers behind one queue that keep the average time within the target. */
function serversFor(rate: number, serviceSeconds: number, targetSeconds: number): number {
  if (targetSeconds <= serviceSeconds) throw new RangeError("no number of servers makes the work itself faster");
  let servers = Math.floor(rate * serviceSeconds) + 1;
  while (pooledTime(serviceSeconds, (rate * serviceSeconds) / servers, servers) > targetSeconds) servers++;
  return servers;
}
```

`chance_of_waiting` builds up from one server to $c$ by a short recurrence, which avoids the enormous factorials in the textbook form of the formula. `pooled_time` adds the average wait to the work. With one server it gives exactly $S/(1-\rho)$ again. Here is the average time, as a multiple of the bare work:

| Busy | 1 worker | 2 | 4 | 8 | 16 | 64 |
| --- | --- | --- | --- | --- | --- | --- |
| 50% | 2.0 | 1.3 | 1.1 | 1.0 | 1.0 | 1.0 |
| 70% | 3.3 | 2.0 | 1.4 | 1.1 | 1.0 | 1.0 |
| 80% | 5.0 | 2.8 | 1.7 | 1.3 | 1.1 | 1.0 |
| 90% | 10.0 | 5.3 | 3.0 | 1.9 | 1.4 | 1.0 |
| 95% | 20.0 | 10.3 | 5.5 | 3.1 | 2.0 | 1.2 |

![Curves of response time against how busy the servers are, for 1, 4, 16 and 64 workers behind one queue. Each larger pool stays flat for longer and turns up more sharply; they reach double the bare work at 50, 83, 95 and 99 percent](02-pool-curve.svg)
<p align="center">Figure 11: The wall moves to the right as the pool grows, and gets steeper</p>

So the advice to stay near 60% belongs to small pools. A pool of 64 is still answering in little more than the bare work at 95% busy. But look at the shape of its curve in Figure 11. It gives almost no warning. A single server slows down noticeably at 60% and again at 70%, while the large pool feels perfect until it is a few percent from collapse. On a big pool, watch how busy it is. By the time response times rise, there is no room left.

`servers_for` turns the question round. With 50 ms of work and a target of 60 ms on average, 10 requests a second need 2 servers, 100 need 7, 1,000 need 53 and 10,000 need 504. The bare work alone would occupy 0.5, 5, 50 and 500. So the spare capacity hardly grows: two beyond the work for a load of five servers, three for fifty and four for five hundred. Large systems are cheaper per request for this reason, before any discount is negotiated.

Why then does `servers_needed` keep its 60%? Because queueing is only one reason to leave room. The other is losing a machine, and that arithmetic does not care about random arrivals. If $n$ machines run at $u$ and one dies, the others must run at $u \cdot n/(n-1)$.

| Machines | At 60%, after losing one | Highest safe level, to stay under 85% after a loss |
| --- | --- | --- |
| 2 | 120% | 42% |
| 3 | 90% | 57% |
| 5 | 75% | 68% |
| 10 | 67% | 76% |
| 20 | 63% | 81% |

Two machines at 60% are not a safe pair. They are one system that fails when either half does.

### Which line to join

The Erlang figures assume one shared queue. A load balancer in front of eight servers often creates eight queues, and what you get depends on how it chooses. The simulation below lets each arrival join the line of one server and stay there.

```python
import heapq


def simulate_lines(choose, servers, busy, service=0.05, customers=200_000, seed=1):
    """Average time in the system when each arrival joins the line of the server that `choose` picks.

    choose(waiting, rng) gets the number of requests at every server and returns one server's index."""
    rng = random.Random(seed)
    now, total = 0.0, 0.0
    free_at, waiting = [0.0] * servers, [0] * servers
    leaving = []                                           # (time, server) of everyone still inside
    for _ in range(customers):
        now += rng.expovariate(servers * busy / service)
        while leaving and leaving[0][0] <= now:
            waiting[heapq.heappop(leaving)[1]] -= 1
        server = choose(waiting, rng)
        free_at[server] = max(now, free_at[server]) + rng.expovariate(1 / service)
        waiting[server] += 1
        heapq.heappush(leaving, (free_at[server], server))
        total += free_at[server] - now
    return total / customers


def any_server(waiting, rng):
    return rng.randrange(len(waiting))


def shorter_of_two(waiting, rng):
    a, b = rng.randrange(len(waiting)), rng.randrange(len(waiting))
    return a if waiting[a] <= waiting[b] else b


def shortest(waiting, rng):
    return waiting.index(min(waiting))
```

Eight servers, 50 ms of work on average, 200,000 requests:

| How the server is chosen | 80% busy | 90% busy |
| --- | --- | --- |
| At random | 252 ms | 496 ms |
| Look at two at random, join the shorter | 112 ms | 165 ms |
| Look at all eight, join the shortest | 73 ms | 106 ms |
| One shared queue (`pooled_time`) | 64 ms | 94 ms |

Choosing at random turns eight servers into eight separate small ones, and each behaves exactly like a single server at that level: `response_time` says 250 and 500. All the benefit of having eight is thrown away. Looking at just two and joining the shorter line recovers most of it. This is a well-studied result, known as the power of two choices, and it is popular because asking two servers costs the same whether you own eight or eight hundred. In practice: find out whether your balancer picks in rotation, at random or by the fewest open requests. The setting is usually one word. At 90% busy, going from random to the shortest line does nearly as much as buying eight more servers, which would halve the load and bring random choice down to 91 ms.

### One slow job in a hundred

The other thing the simple model hides is how uneven the work is. Suppose a server handles quick lookups of 10 ms and, one time in a hundred, a report that takes a full second. Twenty-five requests a second keep it busy $25 \times (0.99 \times 0.01 + 0.01 \times 1) \approx 50\%$ of the time. Half idle: surely fine.

```python
def wait_behind(rate, jobs):
    """Average seconds a request waits at one server before its own work begins.

    `jobs` lists the kinds of work as (share of requests, seconds each). First come, first served."""
    average = sum(share * seconds for share, seconds in jobs)
    average_square = sum(share * seconds ** 2 for share, seconds in jobs)
    busy = rate * average
    if busy >= 1:
        return math.inf
    return rate * average_square / (2 * (1 - busy))
```

This formula is more than ninety years old and named after Pollaczek and Khinchine, who found it independently. What matters in it is the *square* of the time each job takes, because a long job does harm twice: it is more likely to be in progress when you arrive, and there is more of it left. `wait_behind(25, [(0.99, 0.01), (0.01, 1.0)])` gives 0.251 seconds. A lookup that needs 10 ms waits 251 ms on average, on a server that is idle half the time. Without the reports, `wait_behind(24.75, [(1, 0.01)])` gives 1.6 ms.

Neither the average amount of work nor the busy figure on a dashboard contains any hint of this. If quick requests are slow on a server that looks idle, look for what else runs there: a report, an export, a nightly tidy-up that has crept into the day. The cure is to give the long jobs a machine or at least workers of their own. One small server for the reports, busy a quarter of the time, makes the lookups 150 times quicker to start, and no amount of tuning the lookups would have done anything at all.

## Averages mislead

If one page makes 100 calls, and each has a 1 in 100 chance of being slow, the chance that the page avoids every slow call is $0.99^{100}$, or about 37%. Most page loads hit at least one. The more parts a request touches, the more the slow end matters.

### Python
```python
def chance_of_slow(p_slow, calls):
    """Chance that a request making several independent calls meets at least one slow one."""
    return 1 - (1 - p_slow) ** calls


def needed_per_call(page_target, calls):
    """How rarely each call may be slow so the whole request is slow at most page_target of the time."""
    return 1 - (1 - page_target) ** (1 / calls)
```

### TypeScript
```typescript
/** Chance that a request making several independent calls meets at least one slow one. */
function chanceOfSlow(pSlow: number, calls: number): number {
  return 1 - (1 - pSlow) ** calls;
}

/** How rarely each call may be slow so the whole request is slow at most pageTarget of the time. */
function neededPerCall(pageTarget: number, calls: number): number {
  return 1 - (1 - pageTarget) ** (1 / calls);
}
```

| Calls per page | Chance the page meets a slow call, each 1% |
| --- | --- |
| 1 | 1% |
| 10 | 9.6% |
| 100 | 63% |
| 1,000 | 99.996% |

Figure 12 shows why: the page waits for its slowest call. Jeffrey Dean and Luiz André Barroso made this arithmetic well known in "The Tail at Scale" (2013).

![A page fans out to many calls; one of them is slow, so the whole page is slow](02-fan-out.svg)
<p align="center">Figure 12: A page that waits for all its calls is as slow as the slowest one</p>

The second function runs the sum backwards. If the page should be slow only 1% of the time and it makes 100 calls, `needed_per_call(0.01, 100)` is about 0.0001: each call may be slow only once in 10,000. For the page's p99 to be good, every service behind it needs a good p99.99. That is why large systems watch the far end of the latency distribution so closely, and why the latency target in Chapter 1 named a percentile rather than an average.

The fewer calls a request makes, the less it suffers; a page that makes 100 calls can often be restructured to make 10.

### Percentiles that can be added up

Never average percentiles. If one server's p95 is 100 ms and another's is 900 ms, the p95 of both together is not 500 ms; it depends on how many requests each served and on the whole shape of each distribution. The honest answer needs the raw measurements, and nobody wants to send every measurement of every server to one place.

The usual way out is to keep counts in buckets. Each server records how many requests took between 100 and 105 ms, between 105 and 110, and so on. Counts, unlike percentiles, can be added, across servers and across minutes.

```python
class TimeHistogram:
    """Counts of durations in buckets that each reach 5% further than the one before. Histograms can be added up."""

    def __init__(self, step=1.05):
        self.step, self.counts = step, {}

    def add(self, seconds, times=1):
        bucket = math.floor(math.log(seconds) / math.log(self.step))
        self.counts[bucket] = self.counts.get(bucket, 0) + times

    def merged(self, *others):
        result = TimeHistogram(self.step)
        for histogram in (self, *others):
            if histogram.step != self.step:
                raise ValueError("only histograms with the same buckets can be added")
            for bucket, count in histogram.counts.items():
                result.counts[bucket] = result.counts.get(bucket, 0) + count
        return result

    def percentile(self, p):
        """A value at most one bucket above the true nearest-rank percentile."""
        rank = math.ceil(p * sum(self.counts.values()) / 100)
        for bucket in sorted(self.counts):
            rank -= self.counts[bucket]
            if rank <= 0:
                return self.step ** (bucket + 1)
        raise ValueError("the histogram is empty")
```

The buckets grow by 5% each, so one histogram covers everything from a microsecond to an hour in about 450 of them, and a percentile read from it is never more than 5% too high. For twelve simulated servers with 5,000 requests each, eleven healthy and one sick, the twelve histograms together hold fewer than 800 counts in place of 60,000 measurements:

| | p50 | p90 | p95 | p99 |
| --- | --- | --- | --- | --- |
| From all 60,000 measurements | 63 ms | 153 ms | 1,298 ms | 3,036 ms |
| From the twelve histograms, merged | 65 ms | 157 ms | 1,340 ms | 3,072 ms |

Averaging the twelve servers' own p95 values gives 442 ms, a figure that describes nobody's experience. It is a third of the truth here, and with a different mixture it could as easily be three times too high. The incident called "The healthy average" shows what such a number does to a team.

## Storage, honestly counted

The raw bytes are only the start. Real storage carries several multipliers:

| Factor | Why | Typical effect |
| --- | --- | --- |
| Copies | Surviving the loss of a machine or a site | × 3 |
| Indexes and metadata | Second sorted copies of some columns; overhead in each row | × 1.2 to 2 |
| Growth | More users each year | Compounding, often 20% to 100% a year |
| Retention | How long you keep it | × years kept, less if old data is thinned out |
| Backups | Separate from live copies, kept for weeks | × 1 to 2 more |
| Compression | Text and logs shrink well; photos and video do not | ÷ 2 to 10 for text, about 1 for media |

### Python
```python
def storage_after(years, bytes_per_day, copies=3, overhead=0.3, yearly_growth=0.0):
    """Bytes on disk after some years, counting copies, indexes and growth in daily volume."""
    total, daily = 0.0, bytes_per_day
    for _ in range(years):
        total += daily * 365
        daily *= 1 + yearly_growth
    return total * copies * (1 + overhead)
```

### TypeScript
```typescript
/** Bytes on disk after some years, counting copies, indexes and growth in daily volume. */
function storageAfter(years: number, bytesPerDay: number, copies = 3, overhead = 0.3, yearlyGrowth = 0): number {
  let total = 0;
  let daily = bytesPerDay;
  for (let year = 0; year < years; year++) {
    total += daily * 365;
    daily *= 1 + yearlyGrowth;
  }
  return total * copies * (1 + overhead);
}
```

The loop adds a year of data at a time and then grows the daily volume, so year two is bigger than year one. Copies and overhead multiply the total at the end.

For the bike-share positions at 6.9 GB a day, with three copies, 30% overhead and a fleet growing 40% a year, `storage_after(3, 6.9e9, 3, 0.3, 0.4)` is about 43 TB after three years. The raw first year was only 2.5 TB. The multipliers turned a size that fits on one disk into one that needs a plan. Keeping raw positions for 30 days and one a minute after that cuts the long-term part by a factor of six, to 7 TB plus 1.6 TB for the latest month, which is usually a better answer than buying disks.

### What one row really weighs

"About 100 bytes" for a bike position was a guess. When a number like that is multiplied by 69 million rows a day, it deserves one closer look. Here is what the bike reports:

| Column | Type | Bytes |
| --- | --- | --- |
| Status | Small whole number | 2 |
| Time | Timestamp | 8 |
| Latitude | Floating point | 8 |
| Bike | Whole number | 4 |
| Longitude | Floating point | 8 |
| Battery | Small whole number | 2 |

That is 32 bytes. In PostgreSQL, whose layout is documented and typical, each row also has a header of 23 bytes, padded to 24, and a 4-byte pointer in the page's list of rows. Then there is alignment: an 8-byte value must start at a multiple of 8, so a gap is left after a 2-byte value to reach one, and the row as a whole is rounded up to a multiple of 8.

```python
def row_bytes(*columns):
    """Bytes one PostgreSQL table row takes on a page, for fixed-size columns that are never null, in the order given.

    Each column starts at a multiple of its own size, up to 8, and the whole row is rounded up to a multiple of 8."""
    at = 24                                                # a 23-byte header, padded
    for size in columns:
        at += -at % min(size, 8)                           # padding before this column
        at += size
    return at + -at % 8 + 4                                # 4 more for the pointer in the page's list of rows


def table_bytes(rows, bytes_per_row, page=8192, page_header=24):
    """Bytes for all the pages of a table."""
    per_page = (page - page_header) // bytes_per_row
    return math.ceil(rows / per_page) * page
```

In the order of the table, `row_bytes(2, 8, 8, 4, 8, 2)` is 76. Putting the large columns first closes the gaps: `row_bytes(8, 8, 8, 4, 2, 2)` is 60. Storing latitude and longitude as whole millionths of a degree, which is a resolution of 11 cm, takes 4 bytes each and brings it to 52. Figure 13 shows where every byte goes.

![Three rows of 8-byte cells. In the careless order 16 of 76 bytes are padding; with large columns first the row takes 60 bytes; with whole-number coordinates 52, of which 28 are header and pointer](02-row-anatomy.svg)
<p align="center">Figure 13: The same bike report stored three ways. Half of the smallest row is still overhead</p>

`table_bytes(69_120_000, 52)` gives 3.6 GB a day, against 5.3 GB for the careless order. Finding one bike's journey needs an index on bike and time. An entry takes another 28 bytes: 12 for the key, 4 of padding, an 8-byte header and a 4-byte pointer. Index pages are deliberately left partly empty so that new entries fit, about a tenth when the index is built and nearer a third after a long time of inserting in random order. That makes 31 to 41 bytes an entry.

So a position costs between 83 and 117 bytes, and "about 100" was right. It is worth noticing why. The guess was three times the size of the data, which is a good habit for small rows: the smaller the row, the larger the share of overhead. The closer look also corrects something else. If the 100 bytes already contain the index, then the 30% added by `storage_after` counts it twice, and 43 TB should have been 33. An estimate made of round factors tends to collect one too many. When a total matters, write beside each factor what it covers.

## Measure your own machine

The planning values in this chapter are for machines you have not met. Yours is easy to ask. The most uncertain row in the capacity table is the one for durable writes, "1,000 to 10,000 a second", so here is a small experiment that explains the spread. It inserts bike positions into a SQLite file, and the only thing it varies is how many rows go into each transaction.

```python
import os
import sqlite3
import tempfile
import time


def rows_per_second(rows, per_commit, flush_fully):
    """Insert rows into a new SQLite file, committing after every `per_commit` of them, and time it."""
    with tempfile.TemporaryDirectory() as folder:
        database = sqlite3.connect(os.path.join(folder, "trial.db"), isolation_level=None)
        database.execute(f"PRAGMA fullfsync = {int(flush_fully)}")
        database.execute("CREATE TABLE position (bike INTEGER, at INTEGER, lat INTEGER, lon INTEGER, battery INTEGER)")
        started = time.perf_counter()
        for first in range(0, rows, per_commit):
            database.execute("BEGIN")
            database.executemany("INSERT INTO position VALUES (?, ?, 51501000, -124000, 88)",
                                 [(n % 8000, n) for n in range(first, min(rows, first + per_commit))])
            database.execute("COMMIT")
        taken = time.perf_counter() - started
        database.close()
    return rows / taken
```

*Durable* means that the row survives a power cut, and for that the database must make the disk confirm, at each commit, that the data has really been written. `flush_fully` decides how seriously that is taken. By default, SQLite on a Mac asks the operating system to write the data out, and the drive may still be holding it in its own memory when it says "done". With `fullfsync` switched on, the drive must empty that memory too. This setting only has an effect on macOS. One laptop, the middle of three runs:

| Rows per commit | Default: rows a second | Drive must empty its memory: rows a second | Commits a second in that case |
| --- | --- | --- | --- |
| 1 | 2,525 | 86 | 86 |
| 10 | 26,040 | 826 | 83 |
| 100 | 211,297 | 8,768 | 88 |
| 1,000 | 883,382 | 84,309 | 84 |

The last column hardly moves. The machine can do about 85 honest commits a second, *whatever is in them*, because each one waits about 12 ms for the drive. Rows are nearly free, and promises are expensive. That is what stood behind "if they are written in batches" in the bike estimate. At 800 positions a second, one commit each would need ten of these laptops; ten commits a second of 80 rows need an eighth of one. The price is that a crash loses up to a tenth of a second of positions, which no bike will miss. For payments you would give another answer.

A server's drives differ from a laptop's. Those built for databases often have a small backup supply of power, so that they may safely say "done" at once, and they commit thousands of times a second. Which kind you have is not visible in a list of prices, and this program tells you in ten seconds.

The experiment also shows how measurements deceive. The same laptop, disk and program gave 2,525 and 86, thirty times apart, and the pleasant figure was the default. Before you believe a benchmark, ask four things. Was the work really finished when the clock stopped, or only handed to someone else? Did the data fit in memory, when in life it will not? Was the machine warm, with its caches full, or cold? And is the figure an average that hides pauses? Then write the answers beside the number, or in six months it will be quoted without them.

## What it costs

Money is the last multiplication. Three quantities cover most bills, machines, stored bytes and sent bytes, and one more is regularly forgotten: the days of the people who look after it.

```python
def monthly_bill(machines, stored_tb, sent_tb, prices, engineer_days=0.0):
    """What a design costs each month, by kind. `prices` holds pounds per machine, TB stored, TB sent and working day."""
    bill = {
        "machines": machines * prices["machine"],
        "storage": stored_tb * prices["tb_stored"],
        "traffic": sent_tb * prices["tb_sent"],
        "people": engineer_days * prices["day"],
    }
    bill["total"] = sum(bill.values())
    return bill
```

The prices used here are invented round figures, in pounds a month. Put in your own provider's, which are a page away and change too often to print in a book.

```text
machine 160    TB stored: object storage 20, database disk 90    TB sent through the delivery network 12    engineer's day 450
```

Three of the chapter's systems, each with four engineer-days a month:

| | Recipe site | Bike-share, everything kept for 3 years | Podcast host |
| --- | --- | --- | --- |
| Machines | 5 web, 4 database and cache: £1,440 | 4: £640 | 4: £640 |
| Storage | 1 TB of files: £20 | 43 TB of database disk: £3,870 | 26 TB of files: £520 |
| Traffic | 948 TB: £11,376 | Under 1 TB: £6 | 4,500 TB: £54,000 |
| People | £1,800 | £1,800 | £1,800 |
| Total a month | £14,636 | £6,316 | £56,960 |
| Largest share | Traffic, 78% | Storage, 61% | Traffic, 95% |

Before doing this sum, most people would say that the recipe site's cost is its servers. It is the pictures: 20 million pages a day with 1.5 MB of photos each. Sending every phone a picture made for its own screen could bring that to 400 KB. Traffic falls to 288 TB, and the bill by £7,900 a month, which pays for more than seventeen engineer-days *every month*. All nine machines together cost less than a fifth of that saving. Work on the biggest line, and only then on the next.

For the bikes, the biggest line is old positions. Thinning them after 30 days leaves about 9 TB, £780 instead of £3,870. For the podcast host the one decision that matters is how many bits a second of speech needs. Encoding talk shows at half the rate would save £27,000 a month. The four machines could be rewritten in any language for a saving that nobody would notice.

### The unit price

Divide by what the product does. The podcast host pays 60p for a thousand downloads. If a show earns £8 per thousand from advertising, the hosting is a small matter; if the listeners are schools who pay nothing, somebody has to find £57,000 a month, and the sum grows with every new listener. A total describes this month. A unit price describes the business, and it is the figure to keep on the wall.

### Is the work worth doing?

An improvement has a price too. At £450 a day, a week's work costs £2,250. If it removes one £160 machine, it pays for itself after 14 months, provided that nobody has to maintain it. If it removes the need to wake somebody twice a month, no calculation in this section captures what it is worth. Do the sum anyway, and early, because it settles many arguments about elegance: a service with two small servers can hardly ever repay a month of optimising, and one with two hundred nearly always can.

## Case study: a petabyte that was never the problem

A national herbarium keeps 5.2 million dried plants, each pressed on a sheet of card. It wants all of them photographed at a quality that lets a botanist count the hairs on a stem. The director has three quotations for storage on her desk and asks which to accept. She has one worry: "Everyone tells me it's a petabyte."

Is it? A sheet measures 42 by 28 cm. At 600 dots per inch that is 9,921 by 6,614 points, 66 million, at three bytes each: 197 MB. Times 5.2 million is 1.02 PB. The quotations are right.

Before comparing them, follow one sheet through the whole journey and ask how many sheets a day each step can take.

| Step | Working | Sheets a day |
| --- | --- | --- |
| Taking the picture | 3 stations; 70 seconds a sheet to fetch, lay flat, shoot and return; 6.5 working hours | 1,000 |
| Copying to the office's disks | A disk that writes 200 MB a second | 88,000 |
| Sending over the internet connection | 500 Mbit/s at 70%, all day | 19,200 |
| Writing to the archive | Whatever the provider sells | Far more |

![Horizontal bars on a logarithmic scale of sheets a day: photographing 1,000 with three stations and 5,000 with fifteen, sending 19,200, writing to disk 88,000, and a dashed line at 4,727, the pace needed to finish in five years](02-herbarium.svg)
<p align="center">Figure 14: What each step could do in a day. Nothing but the first can delay the project</p>

At 1,000 sheets a day and 220 working days a year, the project takes 23.6 years. The data of one day, 197 GB, crosses the ordinary office connection in 75 minutes. A petabyte sounds like a problem for a computer department because nobody meets one all at once here. It trickles in at the speed of hands.

The director had promised her trustees five years. That needs 4,727 sheets a day, so 15 stations in place of 3. Even then a day's 931 GB leaves overnight, in six hours. The network and the storage, which had filled every meeting so far, were never within a factor of four of mattering.

**Where the money goes.** 5.2 million sheets at 70 seconds are 101,000 hours of careful work. At £22 an hour that is £2.2 million. Storage, with a second copy in another building, was quoted at about £61,000 a year for the full petabyte, and far less while it fills. So the number that decides this project is *seconds per sheet*. Each second removed saves £32,000. The team spent its first two months not on software but on a table with a slot that holds the sheet square, a foot pedal, and a rule that one person fetches while another shoots. They reached 50 seconds, which is £636,000 less. No storage quotation differed from another by a tenth of that.

**What the size does decide.** Three questions remain for which a petabyte is really a petabyte.

*How will we know that it is still intact?* Reading everything back once and comparing it with recorded checksums, at 400 MB a second, takes 30 days. So it cannot be a job somebody starts when worried. It has to run all the time, a thirtieth each day.

*How would we leave?* Over the office connection, fetching everything back takes 271 days. At 10 Gbit/s it takes two weeks, and at £12 a terabyte it costs about £12,000. The contract therefore names a price and a time for handing the archive over on disks. A size that arrived over five years might have to go in one month, and that is when it becomes a petabyte again. This figure, the exit time, was missing from all three quotations.

*Do we need all of it at hand?* Botanists look at a 6 MB version, and those come to 31 TB, which any provider will serve cheaply. The full pictures are opened perhaps fifty times a day. They can live on the slowest, cheapest kind of storage, where an answer takes hours. This decision cut the storage quotation by two-thirds, and it came from an estimate of *reads*, which no bidder had asked for.

**What would change the answer?** A machine that turned pages by itself and took four seconds a sheet would lift the first step to about 17,500 sheets a day with three stations. That is within sight of what the connection can carry, and the meeting about networks could begin.

## Case study: the cluster nobody needed

A dairy cooperative collects milk from 1,900 farms. Each farm's cooling tank gets a sensor that reports temperature, volume and whether the stirrer is turning, once a minute. If the milk stays above 6 °C for half an hour, somebody must telephone the farmer, because the contents of a tank are worth around £3,000.

A consultancy has proposed a design in good faith: three machines for a message log, six for stream processing, three for a time-series database, at £7,400 a month, "built to handle a million events a second". The cooperative's one developer, Ines, has a week to comment. This is what she wrote, slightly shortened.

> **How much arrives?** 1,900 reports a minute is 32 a second. At 100 bytes each that is 3 KB a second, less than one telephone call used to take. A year is 100 GB.
>
> **How much could ever arrive?** There are 9,000 dairy farms in the country. If every one of them joined us, it would be 150 a second. If they also reported every six seconds, 1,500. Our present database server, which also does the invoices, accepted 6,000 batched rows a second when I tried it on Tuesday.
>
> **How much work is the alarm?** Once a minute, look at the last 30 readings of each farm: 57,000 rows, which it reads from memory in well under a second.
>
> **So what is hard?** Not volume. I counted three other things. First, silence. About 1% of the sensors are out of contact at any time, because farms are where telephone masts are not. That is 19 farms, all the time, whose milk could be warming unseen. The proposal has nothing to say about it. Second, our own failure. If the machine that raises the alarms stops, 1,900 tanks are unwatched, and no message arrives to say so. Third, after a long outage every sensor sends what it saved. Six hours is 360 readings a farm, 684,000 in all. At 3,000 a second they are stored in under four minutes, but they must not set off 1,900 alarms about yesterday.
>
> **What I suggest instead.** One database server and a second one in the other building that follows it. The sensors keep a week of readings and send again until they get an answer. Each reading has the sensor's own time and number, so storing it twice does no harm. The check runs every minute on both servers and is allowed to raise the same alarm twice. A farm that has been silent for 20 minutes is itself an alarm, with a gentler text. And a small service that we do not run ourselves calls my phone if the check has not reported in for five minutes. Hosting: about £560 a month.
>
> **When I would be wrong.** If we start measuring vibration on the pumps, 50 times a second, that is 95,000 a second and this design is finished. I would then want most of the work done in the shed, on the sensor. Please ask me before anybody buys such a sensor.

The consultancy's answer was fair: they had been told "it must scale" and had not been told to what. Nobody had divided 1,900 by 60.

Look at how the memo uses its numbers. The first paragraph gives the load. The second gives the *ceiling*, which is what ends the conversation about growth: 1,500 is fifty times today's figure, it is as far as the business can go, and it still fits. Without it, "but what if we grow?" can be asked for ever. The third shows that the interesting query is cheap. After that, the memo leaves volume alone and spends its length on silence and on who watches the watcher, which is where a tank of milk would really be lost. An estimate is at its best when it lets you stop thinking about something.

There is also a price that the memo states only by implication. Twelve machines of three unfamiliar kinds need somebody who can repair them at four in the morning in calving season. Ines had been counted as that person.

## Case study: the pool that memory filled

A firm makes jigsaw puzzles from its customers' own pictures. Each order must be prepared for the cutter: the picture is enlarged, its colours corrected and a pattern of 1,000 pieces laid over it. This takes 120 seconds of one core. In December the firm receives up to 3,000 orders an hour, and it rents 12 machines with 16 cores and 64 GB each.

The estimate made in October was neat. One core prepares 30 pictures an hour, so 192 cores prepare 5,760. At 3,000 an hour the machines would be 52% busy. To be safe, a rule was set to add machines automatically whenever the processors went above 75%.

On the second Friday of December orders reached 3,900 an hour, 68% by the same reckoning. By evening 2,400 orders were waiting to be prepared, and the number was still growing. The dashboard showed processors at 62%, steady as a rock. The automatic rule did nothing, and correctly so, since 62 is less than 75.

*A number that stays perfectly level while the load rises is a number at its limit.* Something was full. It was memory.

Preparing a picture needs 6 GB while it runs. A 64 GB machine that keeps 4 for itself has room for ten such jobs. Ten jobs on 16 cores is 62.5%, and that is the most those processors could ever show.

```python
def jobs_at_once(cores, memory_gb, job_memory_gb, reserved_gb=4):
    """How many single-core jobs fit on a machine: whichever of cores and memory runs out first decides."""
    return min(cores, int((memory_gb - reserved_gb) // job_memory_gb))


def machines_for_jobs(jobs, core_seconds, hours_available, at_once, busy_target=0.8):
    """Machines needed to finish a pile of independent jobs in the time there is."""
    return math.ceil(jobs * core_seconds / (hours_available * 3600 * busy_target * at_once))
```

`jobs_at_once(16, 64, 6)` is 10. Now Little's law gives the real picture. At 3,900 an hour, 1.083 a second, and 120 seconds each, 130 jobs should be in progress. Twelve machines hold 120. The other ten jobs' worth had nowhere to go, and the queue grew by 300 orders an hour. The October estimate had asked "how many cores?" and never "how many at once, and what does each one hold while it is there?".

![Three machines drawn as pairs of columns for cores and memory. 16 cores with 64 GB: memory full at ten jobs with six cores idle. 16 cores with 128 GB: cores full at sixteen jobs. 16 cores with 64 GB after the rewrite: cores full with most memory free](02-memory-or-cores.svg)
<p align="center">Figure 15: Whichever column fills first decides how many jobs run. The other is money standing idle</p>

That night the firm rented eight more machines. It worked, and it was the dear way to do it. In the following week they compared their choices, at the prices they were offered:

| Choice | Jobs at once per machine | What limits it | Pounds a month per job slot |
| --- | --- | --- | --- |
| 16 cores, 64 GB, £320 | 10 | Memory | 32 |
| 16 cores, 128 GB, £420 | 16 | Cores | 26 |
| 8 cores, 64 GB, £210 | 8 | Cores | 26 |
| 16 cores, 64 GB, picture processed in strips | 16 | Cores | 20, but each job takes 138 seconds |

The last row came from a developer who asked why a job needs 6 GB at all. The program loaded the enlarged picture whole. Working through it in strips, with an overlap so that the joins do not show, needs 1.5 GB and takes 15% longer. A slower job is the better one here, because the slowdown is paid in cores, of which there were six idle in every machine.

**The question behind the question.** Then somebody from the workshop pointed out that the cutters run at night. An order placed before 16:00 has to be ready by 20:00, and later ones by the next evening. Nobody waits in front of a screen for a prepared file; the preview that customers see is made separately in a second. So why size for the busiest hour?

With a deadline and no one waiting, the peak hardly matters. What matters is the total work, divided by the time there is. On the busiest day 15,000 orders arrive between 08:00 and 16:00, and they must be finished by 20:00.

`machines_for_jobs(15000, 138, 12, 16)` asks how many machines finish 15,000 jobs of 138 seconds in the 12 hours from 08:00 to 20:00, with 16 at once on each and a fifth of the time in reserve. The answer is 4, for £1,280 a month. Twelve had been rented, and twenty were running that Friday night. The remaining 9,000 orders are prepared overnight on the same four.

Is the sum honest? It assumes that work is always waiting, and at 08:05 it is not. So they checked it hour by hour, with two-thirds of the orders coming after noon. Four machines at full speed finish 1,670 an hour while 2,500 arrive, the queue reaches 3,300 at 16:00, and it is empty at 18:00. With one of the four broken, it would be empty at one minute to eight. That was closer than anyone liked, so the firm rents five in December. The estimate from totals gave the right order of size in one line, and the hourly check took ten minutes and moved it by one machine.

What had gone wrong in October was not arithmetic. Every multiplication was correct. The estimate had assumed which resource would run out, and nobody had written that assumption down where it could be doubted. A list of four words would have caught it: *processor, memory, disk, network*. Compute how full each one gets. The largest is your limit.

## Case study: bids across an ocean

A London auction house sells rare stamps. Its sales are held in a room, and for two years people have been able to bid online as well. Online bidders in Singapore complain of two things. The page of a lot takes "ages" to open. And they lose lots they were willing to pay more for, because "it closes before my bid gets there".

Management has a proposal from a hosting firm: run the whole system in three regions, each with its own copy of the database, for £5,400 a month more.

First, is there any load to speak of? A big sale has 600 people online and, in the hottest minute, ten bids a second. Each accepted bid is announced to all 600: 6,000 small messages a second, about 1.2 MB a second. One modest server does this without noticing. So nothing here is about scale, and adding machines cannot help unless it shortens the distance that something travels.

Then measure the distance. London to Singapore is 10,900 km, so the floor is 109 ms for a round trip. The bidders' real connections take 180.

**The page.** Someone counted what happens when a lot is opened from Singapore. Three round trips set up the connection and fetch the page. The page then makes 14 calls to the server, one after another: the lot, its pictures, the current price, the bidder's limits, the shipping rates, and so on. The server takes 40 ms over each. In the London office the round trip is 5 ms, and the page opens in 0.6 seconds, which is why nobody there had ever seen a problem.

![Two timelines from Singapore. As found, 17 long arrows to London and back fill 3.6 seconds. After the change two short trips to a nearby site and one long one take a quarter of a second](02-round-trips.svg)
<p align="center">Figure 16: The same page before and after. The distance is unchanged, and it is crossed once</p>

| Version | Long round trips | Server's work | Time to open |
| --- | --- | --- | --- |
| As found | 17 | 14 × 40 ms | 3.6 s |
| Copies of everything in Singapore, page unchanged | 0, and 17 of 10 ms | 14 × 40 ms | 0.7 s |
| One request that fetches all 14 answers inside the building | 3 | 45 ms | 0.6 s |
| The same, with the connection opened at a site 10 ms away that keeps its own connection to London open | 1 | 45 ms | 0.25 s |

The third row beats the second. A rewrite of one page, a week's work, does more for Singapore than a database there, and it needs no second copy of any price. The fourth row is a setting at a delivery network, which most of them offer: it handles the opening of the connection near the visitor and carries requests to London over a link that is already warm. Now 180 of the 245 ms are the ocean. Nobody can sell them less.

**The bids.** Here the first instinct, a copy near the bidder, is wrong in kind. Two people bid 1,200 at the same instant in Singapore and London. Somebody has to say who was first, and that takes one place where bids are put in order. Wherever it stands, someone is far from it. The three-region proposal would have confirmed bids quickly in Singapore and then discovered, a fifth of a second later, that London had sold the lot.

So estimate the disadvantage instead. The price changes in London at time 0. The bidder in Singapore sees it at 90 ms, and her answer takes another 90 to arrive: she is always 180 ms behind somebody in the room. How much is that? People need about 250 ms to react to something they see, and seconds to decide on a thousand pounds. During the bidding, 180 ms hardly matters. At the close it decides everything, because an online lot closed ten seconds after the last bid, by the server's clock. On her screen the countdown reached zero 90 ms late, and a bid pressed on "1" with some hesitation arrived after the hammer.

The repair is a rule. The countdown that everybody sees ends at ten seconds, but the server goes on accepting bids for a further half-second, and any accepted bid restarts the count. Half a second covers the longest round trip measured from any country where the house has customers, 340 ms, with some to spare. The person in the room gains nothing by being near, and the sale of a 400-lot day is longer by $400 \times 0.5$ seconds, a little over three minutes.

Total cost: a week and a half of work and £90 a month. The complaint about lost lots, in this invented account, fell from a dozen a sale to one or two, and those were from people who had changed their minds.

Set the four cases side by side. The herbarium was decided by seconds of human work, the cooperative by a ceiling, the jigsaw maker by memory held over time, and the auction house by a distance. In none of them was it the number everybody had been talking about. That is the reason to compute five or six quantities quickly rather than one of them well.

## Six wrong estimates

Each of these was written by somebody careful. Cover the explanation, find the flaw, and say how far out the answer is.

**One.** Sizing the web servers for a pottery school's booking site.

```text
average           230 a second
busiest hour      x 4      -> 920
Christmas         x 3      -> 2,760
run at 60%        / 0.6    -> 4,600
to be safe        x 2      -> 9,200
one server        400 a second  -> 23 servers
```

Every line has a reason, and together they buy a fleet for a day that will never come. The factor of 4 already left room above the measured 2.4. Christmas was measured in visitors a day and falls in a month when the evening peak is flatter. "To be safe" is the same worry as "run at 60%", paid for twice. With measured factors, $230 \times 2.4 \times 3 = 1{,}656$ a second, or 7 servers at 60%, and 8 with a spare. Put all the caution in one line, at the end, where people can see it and argue about it.

**Two.** Disk space for a sound archive.

```text
I looked at a few recordings: a typical one is 2 MB.
100,000 recordings x 2 MB = 200 GB
```

The archive needs about 870 GB. Files, incomes and the times of requests are lopsided: most are small and a few are enormous, and the few carry the total. "A typical one" is the median, and a total needs the mean. In a common shape for such data, where the logarithm of the size follows a bell curve, a collection with a median of 2 MB in which one file in ten exceeds 18 MB has a mean of about 9 MB. Add up a random sample of a few hundred and divide. Never judge by looking.

**Three.** Will the nightly job fit?

```text
Processing one member's statement takes 30 ms.
That is nothing, so 5 million will run between midnight and 06:00.
```

It takes 42 hours. No line of this is a wrong multiplication; the multiplication is missing. Eight workers would bring it to a little over five hours if the database can serve all eight, which leaves less than an hour to repeat a failed run. Beware of the word "nothing" next to a unit.

**Four.** Live connections for a sailing club's race-day page.

```text
200,000 registered members -> 200,000 connections -> 20 servers
```

People registered over ten years are not people on the page. If one member in ten comes on a day, stays six minutes, and the busiest time is three times the average, Little's law gives $20{,}000 \times 360 / 86{,}400 \times 3 = 250$ connections. The estimate is 800 times too high. "Registered", "monthly", "daily" and "at this moment" are four different numbers, usually a factor of three to a hundred apart, and a sentence that says only "users" has not said which.

**Five.** Connections to the database.

```text
Each web server's pool holds 20 connections. The database allows 100. Fine.
```

There are 12 web servers, so the pools may hold 240. It worked for a year, because the pools were rarely full together. On the first slow afternoon all of them filled, and the database refused the hundred-and-first. A limit on one side must be compared with the *sum* on the other. The same goes for a release, when old and new servers run side by side and the sum doubles for ten minutes.

**Six.** Storage in a year's time.

```text
We hold 10 TB. The business grows 5% a month.
10 TB x 1.05^12 = 18 TB
```

What grows by 5% is the *rate* at which data arrives. Suppose that 1 TB arrived last month. The next twelve months bring $1.05 + 1.05^2 + \dots + 1.05^{12} \approx 16.7$ TB, and the total is 27. Had the rate been 0.1 TB a month, the total would be 12. The two quantities, what you hold and what arrives, need separate lines. The first is a bath and the second a tap.

## Four incidents

All four are invented, but each is put together from ordinary mistakes. As you read, look for the sum that somebody could have done beforehand.

### The link that was eight times too small

An opera house records rehearsals with 12 cameras and sends the pictures overnight to an archive across town. In the plan, a spreadsheet, someone worked out the need correctly: 12 cameras at 60 megabits a second is 720 megabits, or 90 megabytes a second. The cell said 90 and the heading said MB/s. The form for ordering the connection had a box marked "speed (Mbit/s)". The person filling it in rounded 90 up to 100, to be generous.

| Day | Event |
| --- | --- |
| 1 | First recorded rehearsal: four hours, 1.3 TB. The next morning half of it is still waiting to be sent. Nobody looks |
| 6 | During the evening the recorder reports "disk full" and stops with forty minutes to go |
| 7 | The team doubles the disk from 2 TB to 4 TB and deletes some old tests. All well |
| 15 | Final rehearsal, five hours long, the one the broadcaster wants. The disk fills again, and the last act is lost |
| 16 | The technician asks how long one evening takes to send. Someone divides: 29 hours |

*Believed:* the disk is too small. *True:* every evening made 1.3 TB, and a day of sending removed 1.08. A leftover of 0.2 TB a day will fill any disk; a bigger one only chooses a later date, and it chose the worst.

![A saw-tooth line of unsent recordings over fifteen days: each evening adds 1.1 terabytes and each day drains slightly less, so the peaks climb past the 2 TB disk on day 6 and the 4 TB disk on day 15](02-opera-disk.svg)
<p align="center">Figure 17: Fifteen days at the opera. The larger disk moved the failure to the evening that mattered</p>

*Fix:* couriers for that week, then a 1 Gbit/s connection, which sends an evening in about four hours at 70%. *Changed afterwards:* the plan now writes the unit in every cell and not at the head of the column. Beside each size stands a time: "one evening, 1.3 TB, 29 hours to send" would have been laughed out of the first meeting. And the alarm that had said "disk 90% full" was joined by one that says "the oldest unsent recording is more than 20 hours old", which would have rung on day 2.

### Back within five hours

A county's planning office keeps every application since 1974, with drawings, in a 9 TB database. The nightly backup takes five hours. So when the council asked how long a restore would take, someone wrote "five hours", and it went into a signed document.

On a Tuesday at 09:10 the storage under the database fails.

| Time | Event |
| --- | --- |
| 09:40 | Decision to restore. The website says "back this afternoon" |
| 10:15 | Copying from the backup store begins |
| 11:00 | An engineer looks at the rate instead of the progress bar: 120 MB a second |
| 11:05 | She divides. 9 TB at that rate is 21 hours, and then the log of changes since 01:00 must be replayed |
| 11:20 | The website is corrected: "tomorrow morning". The planning committee is moved to another room, with paper |
| 13:00 | They find that the store limits each connection and not the total. Three more copies are started, for other parts of the files |
| 17:30 | The copy is complete. Replaying eight hours of changes takes two |
| 19:35 | The office is open again, slowly, with cold caches |

*Believed:* a restore takes as long as a backup. *True:* the nightly backup copied only what had changed, about a tenth of the database. A restore copies everything. Nobody had ever done one, and nobody had divided 9 TB by any speed at all.

The five minutes at 11:00 are the best part of this story. The estimate did not make anything faster, but it changed two decisions. The committee was told the truth in time to make other arrangements, and people started to look for another way instead of watching a bar.

*Changed afterwards:* a restore is rehearsed every quarter, onto a spare machine, with a stopwatch. The promise was rewritten to eight hours, and the document shows the sum. And because eight hours still seemed long, a second database that follows the first now stands in another building, ready to take over in minutes. The restore is for the day when the mistake has been copied to both.

### The pool that was doubled

A blood donation service lets donors book online. After an appeal on the radio, pages take four seconds, and the application's log fills with "no connection available from the pool". Four application servers have 20 connections each.

At 18:20 the pools are raised from 20 to 40. The errors stop for a minute, and the pages get slower. At 18:35 they are raised to 80, and now other programs that share the database slow down too.

*Believed:* the pool is too small. That is what the message said. *True:* the database was full. Every booking page ran one query that used 8 ms of processor time, and the database has 16 cores, so $16/0.008 = 2{,}000$ queries a second is all it can do. During the appeal 2,300 arrived.

Little's law, used backwards, shows what each change did. The rate leaving the database was stuck at 2,000 a second, so the time inside it is the number inside divided by 2,000:

| Connections in use | Queries finished a second | Time inside the database |
| --- | --- | --- |
| 80 | 2,000 | 40 ms |
| 160 | 2,000 | 80 ms |
| 320 | 1,700 | 190 ms |

Sixteen cores can work on 16 queries. The other 64 connections were already a queue, and enlarging the pool moved more of the waiting line from the application, where it does no harm, into the database, where it takes memory and gets in the way. At 320 the switching between queries cost so much that fewer were finished.

One graph told the story, and it was on the dashboard all along: connections had doubled, and *queries finished per second had not moved*. When more in progress does not mean more done, you have found the bottleneck, and it is on the far side of whatever you are enlarging.

*Fix:* the query counted free places for every clinic for the next 90 days to draw a page that showed 14. Limited to 14 it took 2 ms, and the same evening's traffic needed under five cores. *Changed afterwards:* the pools were set to 8 per server, 32 in all, and nobody could measure any slowdown. The error message was reworded, from "no connection available" to "waited 500 ms for the database; it is running at its limit or a query is slow".

### The healthy average

A museum group sells tickets for 30 sites through twelve servers. Every server reports its own 95th percentile once a minute, and the dashboard shows the average of the twelve, with an alarm at 500 ms.

At 10:00 on the first day of the holidays a memory module fails in one server, and it falls back to a much slower mode. Its p95 goes from 125 ms to 3.9 seconds. The dashboard rises to 442 ms, and no alarm rings. The help desk receives 60 calls in an hour about pages that hang. The team tries the site, finds it quick, and suspects the visitors' networks.

*Believed:* the site is a little slow today. *True:* one request in twelve was very slow, and buying a ticket takes six requests, so $1 - (11/12)^6 = 41\%$ of buyers met the sick server at least once. The team's own tests, of a page or two each, mostly missed it. The p95 over all requests was 1.3 seconds.

At 13:10 somebody sorted the servers by p95 instead of averaging them, and the culprit stood at the top of the list by a factor of thirty.

*Changed afterwards:* servers send histograms, and the dashboard merges them. Beside the merged figure it shows the *worst* server's, because the two answer different questions: how the visitors are doing, and whether one machine is ill. The alarm was moved to what a person experiences: the share of purchases that take longer than ten seconds from start to finish.

## The capacity sheet

An estimate made before launch is a guess. Six months later you have measurements, and the estimate should turn into a page that somebody looks at every week. Here is the recipe site's, with growth of 4% a month.

| Part | Safe limit, and where it comes from | Busiest hour now | Used | Runs out in | The remedy takes |
| --- | --- | --- | --- | --- | --- |
| Web servers, 5 | 1,280 pages a second: four left after a failure, at 80% of a measured 400 each | 926 | 72% | 8 months | A day |
| Photo traffic | 15 Gbit/s, in the delivery contract | 11.1 | 74% | 8 months | 3 months of negotiation |
| Database reads | 12,000 a second, from last spring's load test | 917 | 8% | 5 years | 4 months |
| Database disk | 3.2 TB of 4, so that a large table can be rebuilt | 1.1 TB, plus 45 GB a month | 34% | 4 years | A week |
| Nightly backup | 5 hours, before the morning traffic | 3.1 hours | 62% | 12 months | 2 months |

Read the last two columns together. The web servers and the photo contract run out in the same month, and only one of them matters now. Servers can be added on the afternoon they are needed. The contract has to be opened in four or five months. The backup is third in line, and it is the sort of limit that gets no attention, because nothing on any graph is red while a backup grows by seven minutes a month.

The second column has a source in every row. A limit without one is an opinion, and it is usually the first thing to be wrong. Two things that belong on such a page are not machines: the hours of the people on call, and any limit that a supplier has set, such as requests a second to a payment service or messages a day from an email provider. They run out like disks, and cannot be bought in an afternoon.

### Alarms on time left

"Disk 90% full" is the capacity alarm that most systems start with, and a poor one. Compare two disks of 8 TB with a month of daily readings behind each:

| | Now | Full in |
| --- | --- | --- |
| Photo originals | 7.0 TB, 88% | 16 days |
| Old invoices | 7.3 TB, 92% | 445 days |

The alarm rings for the invoices and stays silent for the photographs. Ask for the time instead:

```python
def days_until_full(daily_bytes, capacity):
    """Days left, from a straight line through the daily totals (the last one is today). Infinite if not growing."""
    n = len(daily_bytes)
    mean_day, mean_size = (n - 1) / 2, sum(daily_bytes) / n
    slope = (sum((day - mean_day) * (size - mean_size) for day, size in enumerate(daily_bytes))
             / sum((day - mean_day) ** 2 for day in range(n)))
    return (capacity - daily_bytes[-1]) / slope if slope > 0 else math.inf
```

The slope is that of the straight line that fits the daily totals best, which smooths out quiet weekends and busy Mondays. Two thresholds follow from what people can do, and not from a round number:

- **A ticket, when the time left is less than twice what the remedy takes.** If ordering and fitting a disk takes two weeks, that is 28 days. The factor of two is for the remedy going wrong once.
- **A phone call, when it is less than the time until somebody would see the ticket.** Over a weekend that is about 60 hours. This one needs a second slope, fitted to the last few hours, because a program that has started to write its log in a loop fills in an afternoon a disk whose monthly trend is flat.

The same function works for anything that accumulates: connections that are never closed, the age of the oldest unsent file, numbers used up in a 32-bit counter.

### Keeping score

Once a month, write what you predicted beside what happened.

| Month | Pages at the busiest hour: forecast | Measured | Off by |
| --- | --- | --- | --- |
| March | 963 | 940 | −2% |
| April | 1,002 | 1,010 | +1% |
| May | 1,042 | 1,190 | +14% |
| June | 1,083 | 1,420 | +31% |

Two months of error in the same direction and growing mean that the *model* is wrong, and correcting the starting point will not help. Here the site had begun to appear in a school-dinner newsletter, and growth had gone from 4% a month to nearly 19%. By June the web servers and the photo contract are both past the safe limits of a sheet that had promised them until October. Without the table, May is a good month. With it, May is the warning.

### When the sheet turns out to be wrong

If demand runs ahead of the plan, there is an order that works, from what helps within minutes to what helps within months:

1. Find out what grew: visitors, work for each visitor, or one client in a loop. "Where the load lands" has the method. Suspect a recent change of your own first.
2. Turn off what nobody will miss for a week: large pictures on small screens, exports during the day, the recommendations under each page.
3. Buy the thing that can be bought today, even if it is the dear way. The jigsaw makers' eight extra machines were the right decision that night.
4. Recompute the dates in the sheet with the new growth, and start whichever long remedy now comes first.
5. Write down when to undo steps 2 and 3. Emergency capacity is the most expensive kind, and nobody ever gets a phone call about having too much.

## A load test that does not flatter you

A load test should tell you two things: the limit in the second column of the sheet, and how it feels to be a visitor near it. The commonest way of testing gets the second badly wrong.

Most simple tools run a number of *clients*, each of which sends a request, waits for the answer and sends the next. That is a loop with manners. When the server stalls, the clients stop asking, and they start again when it has recovered. Real visitors do not know that the server is busy. They keep arriving.

```python
def one_line(starts, service_times):
    """Finish times at a server that takes requests one at a time, in order."""
    free, finished = 0.0, []
    for start, service in zip(starts, service_times):
        free = max(free, start) + service
        finished.append(free)
    return finished


def polite_test(service_times):
    """One client that waits for each answer before asking again. Returns the times it would report."""
    return list(service_times)


def scheduled_test(service_times, every):
    """Requests due at fixed moments whatever happens. Each is timed from the moment it was due."""
    due = [n * every for n in range(len(service_times))]
    return [end - start for start, end in zip(due, one_line(due, service_times))]
```

Take a server that answers in 5 ms, and requests due every 10 ms for a minute: 6,000 of them. In the middle, one request takes 2 seconds, perhaps because the server paused to clean up its memory. Both functions see exactly the same server.

| | Polite client reports | Requests on a schedule |
| --- | --- | --- |
| Median | 5 ms | 5 ms |
| 95th percentile | 5 ms | 500 ms |
| 99th percentile | 5 ms | 1,700 ms |
| Requests slower than one second | 1 | 200 |

![Two strips of time around a two-second stall. The polite client shows one long bar and nothing sent during it. The scheduled test shows 200 requests that were due during the stall and 200 more behind them, their waits shrinking in a slope](02-closed-open.svg)
<p align="center">Figure 18: One stall, measured by a client that waits and by requests that do not</p>

The polite client met the stall once, wrote down one slow answer in 6,000, and did not send the 199 requests that would have been waiting behind it. Its 99th percentile is wrong by a factor of 340. Gil Tene gave this mistake its name, *coordinated omission*: the tester and the server silently agree on which measurements to leave out.

So choose a tool that can send at a fixed rate whatever comes back, and that measures each request from the moment it was *due*. If a test reports a splendid 99th percentile together with a horrible maximum, suspect the test.

### How long is long enough

The second trap is impatience. Near the limit, a queue needs time to grow to its usual length. For the single-server model the time it takes to forget how it started is about

$$\frac{S}{(1 - \sqrt{\rho})^2}$$

With 50 ms of work that is about 5 seconds at 80% busy, 19 seconds at 90%, 78 at 95% and 33 *minutes* at 99%. Run each step for at least five times as long. A one-minute test at 95% busy will find the server in excellent health, because it has not had time to become ill. If the 95th percentile in the last third of a step is higher than in the first third, you are not measuring a speed. You are watching a queue grow, and the number depends on when you stop.

### A test with a prediction

Write the expected result beside each test before you run it. For the recipe site, on a copy with real recipes in it:

| Test | Expected from this chapter | If not |
| --- | --- | --- |
| On one server, raise the rate by 50 pages a second every five minutes | The 95th percentile starts to climb near 320 and the limit is near 400 | The planning value was wrong: correct the sheet |
| Read 50,000 *different* recipes, not the same ten | Database reads at 0.9 per page | The test was running from the cache |
| Stop one of five web servers at 926 a second | The others go from 46% to 58% busy | Traffic is not being spread evenly |
| Hold 926 a second for six hours | Memory and open connections level off | Something is never given back. Fit a line with `days_until_full` |
| Send at twice the peak for ten minutes, then stop | Refusals during, normal service within a minute after | The queue has no limit; see Chapter 8, Fair Use Limits |

## Moving the bike store, with a way back

The bike store began simply: one row for each report, one commit for each row. Its sheet says that the database takes 3,000 writes a second, that the fleet now sends 1,100 and that the operator has signed for 40% more bikes. How do you change a store that never stops receiving?

The team wrote down the number that would trigger each step, so that nobody had to argue about when. The first was already behind them.

**Batch the commits, at 900 writes a second.** The receiving service collects reports for up to a tenth of a second and stores them together. "Measure your own machine" shows why this is worth more than any hardware. It takes a day, and the way back is a setting.

**Change the shape, at 1,400.** Instead of a row every ten seconds, store one row for each bike and minute, holding six positions of 8 bytes: seconds, distance from a reference point, battery and status. The overhead of header, pointer and index is then shared by six. The arithmetic is the reason for doing it at all:

| | One row a report | One row a minute |
| --- | --- | --- |
| Rows a second, 8,000 bikes | 800 | 133 |
| Bytes a day, with index | 6.9 GB | 1.4 GB |
| Three years, three copies, 40% growth a year | 33 TB | 7 TB |

Seven terabytes is what thinning would have left, and here nothing is thrown away.

It is done in four moves. First the service writes both shapes, and a nightly program rebuilds yesterday's reports from the new rows and compares them with the old. The way back is to stop writing the new. After two weeks without a difference, reads move to the new shape, a tenth of them at a time, with the old rows still being written: the way back is a switch. Then the old rows stop. This is the first step that cannot be undone in a second, so a small program that turns minutes back into reports is written and *run* before it. After a further month the old table is dropped, and only then is the disk smaller. During the overlap the store holds both, so the disk needs the *sum*. That line is missing from most plans of this kind.

**Divide the store by bike, at 1,800 rows of the new shape.** With 133 rows a second for 8,000 bikes, that is a fleet of 108,000. The city has permits for 16,000. So the third step has a number and will never happen, and the design for it, which someone had already begun, was put away.

## Checking your answer

An estimate built from several steps can go wrong at any of them. A few checks catch most mistakes.

**Units.** Write units next to every number and cancel them as you go: users × actions per user × bytes per action = bytes. If you end with "bytes per user-second", something is off.

**Per day against per second.** A factor of 86,400 is easy to drop. A social app with 10 million users and 300,000 writes a second is wrong somewhere: that would be 2,600 writes per user per day.

**Work backwards.** From your answer, compute something you can judge. 2.5 TB a year of bike positions is about 80 KB a second. Do 8,000 bikes sending 100 bytes every 10 seconds produce that? Exactly that, so the sum holds.

**Divide by people.** Many totals become absurd, or obviously right, when you share them out. The podcast host's 150 TB a day, shared among a million and a half listeners, is two episodes each, which is believable. A hospital's plan for 40 TB of letters a year came to 90 MB for each patient, and somebody found that the letters were being stored as uncompressed pictures.

**Push one input to an extreme.** What does your formula say for no visitors, or for ten times as many? If the number of servers does not change when traffic doubles, a term is missing.

### Checking somebody else's

Reviewing an estimate is a different skill from making one. Here is a note from a colleague, for a site where reading groups meet:

> 5,000 groups of 16 people, 80,000 members. Each group meets once a month, and members open the discussion page 5 times around a meeting: 400,000 views a month, 0.15 a second, 0.6 at a peak of 4 times. Meetings are by video: 5,000 × 1.5 hours × 16 people × 1.5 Mbit/s = 81 TB a month. Conclusion: one small server, and a delivery network for the video.

The multiplications are right. Go through it with questions instead.

*When does it happen?* Reading groups meet in the evening in the middle of the week. If 3,000 of the 5,000 meetings fall on the month's thirteen Tuesday, Wednesday and Thursday evenings, about 230 run at once. Their 3,700 members open the page within the same ten minutes, 6 views a second and not 0.6. It is still one small server. The video at that moment is $3{,}700 \times 1.5$ Mbit/s, 5.5 Gbit/s, more than twenty times the monthly average of 250 Mbit/s. That is not small.

*Is the thing being counted what really moves?* In a conversation of 16, each person receives up to 15 pictures and not one. Even as small pictures of 0.3 Mbit/s they come to 4.5 a person, three times the note's figure.

*Does the remedy fit?* A delivery network saves traffic when many people fetch the same file. A live conversation is a different one for every group, and there is nothing to keep. The conclusion fails here, although every number leading to it was fine.

*Which guess matters most?* That all groups meet by video. If three in four meet in somebody's kitchen, everything about video is four times smaller. The organisers know the answer today.

Four questions, and none of them needed a calculator until the reviewer already knew what was wrong. Ask *when*, *what exactly*, *so what* and *which guess*.

### A report you can run again

An estimate that lives in somebody's notebook is never corrected. Ten lines of code are easier to keep. Two helpers make the result readable: the first prints numbers with sensible prefixes, and the second gathers the recipe estimate into a short report.

```python
def readable(n, unit="B"):
    """Format with decimal prefixes and three significant figures: 1.46e11 -> '146 GB'."""
    for prefix in ("", "k", "M", "G", "T", "P"):
        text = f"{n:.3g}"
        if abs(float(text)) < 1000:
            return f"{text} {prefix}{unit}"
        n /= 1000
    return f"{n:.3g} E{unit}"


def recipe_site_report():
    """The recipe-site estimate from this chapter, as printed lines."""
    pages = load_estimate(2_000_000, 10, 80_000)
    saves = load_estimate(2_000_000, 1, 200)
    page_bytes_per_second = pages["peak_per_second"] * 80_000
    return [
        f"pages  {pages['average_per_second']:.0f}/s average, {pages['peak_per_second']:.0f}/s peak",
        f"saves  {saves['average_per_second']:.0f}/s average, {saves['peak_per_second']:.0f}/s peak",
        f"saved recipes grow by {readable(saves['gigabytes_per_year'] * 1e9)} a year",
        f"page traffic at peak {readable(page_bytes_per_second * 8, 'bit/s')}",
        f"web servers {servers_needed(pages['peak_per_second'], 400)}",
    ]


if __name__ == "__main__":
    print("\n".join(recipe_site_report()))
```

`readable` checks the rounded text, not the raw number, before settling on a prefix. Otherwise 999.9 bytes would print as "1e+03 B" instead of "1 kB". Running the file prints:

```text
pages  231/s average, 926/s peak
saves  23/s average, 93/s peak
saved recipes grow by 146 GB a year
page traffic at peak 593 Mbit/s
web servers 5
```

Each line is tied to a decision: the database load, the storage plan, the network, the number of machines. When marketing says three million visitors instead of two, change one number, run it again, and see which of the lines crosses a threshold.

## Common mistakes

**Designing for the average.** The average rate sizes nothing. Machines, pools and queues must cope with the peak, and the peak depends on the window: hour, minute or second.

**Running machines hot.** Planning for 100% of capacity ignores the queueing curve. At 90% busy, a single worker's response time is already ten times the bare work.

**Forgetting copies and overhead.** Three copies and index overhead turn 1 TB of data into 4 TB of disk.

**False precision.** "115.74 requests a second" is the same decision as "about 100". Round early, and keep the arithmetic simple enough to check aloud.

**Ignoring amplification.** One page view may cause 30 database queries, 5 cache lookups and 2 log writes. Count load where it lands, not where it starts.

**Assuming which resource runs out.** Compute all four: processor, memory, disk and network. The one you left out is the one you will meet.

## Presenting numbers in an interview

Spend about five minutes on estimates, and only on those that change a decision. Say each assumption aloud, round hard, and write the results in a small table where both of you can see them. Then say what each number means. "800 writes a second is fine for one database today, but not after tenfold growth, so I'll plan to split by bike" is worth far more than the number alone.

A good estimate sounds like this: "Two million visitors a day, ten pages each, is twenty million pages, about 230 a second. The evening peak might be 2.5 times that; I'll plan for 1,000 to be safe. Saves are a tenth of that, and storage is tiny, 150 GB a year. So this is a read-heavy system that fits one database, and the interesting part will be caching, not storage."

If the interviewer offers a number that contradicts yours, use theirs and move on. The point was never the number. It was showing that you can find the decision the number drives.

## A mock interview: noise around an airport

Forty-five minutes, cut to the parts where numbers do the work. The indented remarks are what an experienced interviewer might be thinking.

**Interviewer:** An airport has agreed with the villages around it to measure noise. There will be 6,000 sound meters on the walls of people's houses. Design the service that collects the measurements and shows them to residents.

**Candidate:** What does one meter measure, and how often?

**Interviewer:** Loudness, once a second.

**Candidate:** And what do residents do with it?

**Interviewer:** They look at a chart of last night. Some of them complain about a particular aircraft. And the agreement says that everything is kept for five years.

**Candidate:** Then I'll start with the writing side, because it's constant. 6,000 meters, one measurement a second, 6,000 a second. That's at the edge of what I'd ask of one database doing small writes. For storage: a day has about 100,000 seconds, so 600 million measurements a day. A row is a meter, a time and a level. That's perhaps 14 bytes of data, but with row overhead and an index I'd say 75. So 600 million times 75 is 45 terabytes a day.

> The method is right: units spoken aloud, and overhead remembered, which most candidates forget. The last step is wrong by a thousand. A good interviewer waits a moment here.

**Candidate:** Hold on, let me check that backwards. 45 terabytes over 6,000 meters is seven and a half gigabytes a day for each meter. A meter sends one small number a second. That can't be right. 600 million is $6 \times 10^8$, times 75 is $4.5 \times 10^{10}$: 45 *giga*bytes. I slipped a prefix. So 45 GB a day, about 16 terabytes a year.

> This is worth more than getting it right the first time. The candidate has a habit that catches mistakes, and used it without being prompted. Note that dividing by the number of meters was what exposed the slip.

**Candidate:** 16 TB a year, times five years, times three copies is about 240 TB. For a number between 0 and 130, once a second, that feels silly. Most of it is overhead: 61 of the 75 bytes. So let me ask, does anyone need to see a measurement within a second?

**Interviewer:** Residents would be happy with a couple of minutes.

**Candidate:** Then a meter can send one message a minute with 60 levels in it, and I store that as one row. A level in half-decibel steps fits one byte, so 60 bytes, plus header, key and index: call it 140 bytes. Now it's 100 writes a second instead of 6,000. A day is 6,000 meters times 1,440 minutes, 8.6 million rows, times 140 bytes, 1.2 gigabytes. Five years with three copies: 1.2 times 1,825 times 3, about 6.5 terabytes. That fits one ordinary database with two followers.

> From 240 terabytes to under 7 by asking one question about delay. The estimate was not a formality before the design. It *produced* the design.

**Interviewer:** Fine. And the reading?

**Candidate:** How many people are in these villages?

**Interviewer:** Say 30,000 households.

**Candidate:** If a third of them look after a bad night, between seven and eight in the morning, and open two charts each, that's 20,000 in an hour, five or six a second. A day's chart is 1,440 rows of one meter, neighbours in the index, about 150 KB. That's nothing. A chart of a year would be half a million rows, so for that I'd keep one summary row per meter and hour with the average and the maximum. 8,760 rows a year. I don't see a cache in this system.

**Interviewer:** One more thing I should have mentioned. When there's a dispute, people want to *hear* what it was. So the meters also record sound.

> A planned complication, introduced late to see whether the candidate recomputes or merely adds a box to the drawing.

**Candidate:** That changes everything, so let me redo it. Compressed sound at 64 kilobits a second is 8 kilobytes a second. All day for one meter is about 700 megabytes, for 6,000 meters 4 terabytes a day. That's three and a half thousand times the levels. I won't send that. The meter can keep the last day on a memory card. When the level passes some limit, or someone asks, it sends a clip of 20 seconds, 160 kilobytes. How many aircraft are loud at one meter in a day?

**Interviewer:** You tell me.

**Candidate:** The runway takes maybe 250 flights a day, and most of them aren't loud at any one house. Between 4 and 40, so I'll take 12. That's 72,000 clips a day, 11 or 12 gigabytes, ten times the levels. If we keep clips for 90 days it's about a terabyte per copy. That goes in object storage, with the clip's address in the row.

**Interviewer:** The airport says five years for the clips as well.

**Candidate:** 12 gigabytes a day for 1,825 days is 21 terabytes a copy. It's affordable, so the size isn't my argument. My argument is that these are microphones on people's houses. At 160 kilobytes a clip they'll catch conversations in gardens, and children. I'd want to know who agreed to that, and I'd propose not storing speech at all: the meter can work out the level in a few dozen frequency bands, which is enough to tell an aircraft from a lawnmower and isn't enough to understand a sentence. That's a few dozen bytes a second, so a clip shrinks to about a kilobyte. Then five years is easy in both senses.

> Strong. The candidate separates "too big" from "should not exist" and does not hide the second behind the first. The proposal is also more than a hundred times smaller, but it is not sold on that.

**Interviewer:** The internet connection of a whole village fails for eight hours. Then it comes back.

**Candidate:** The meters keep their minutes and send them again. Worst case it's every meter: 6,000 times 480 minutes is 2.9 million rows. If I let them in at 2,000 a second on top of the usual 100, that's 24 minutes. I'd have the server tell each meter how much to send at a time, and give the new minutes priority, so that last night's chart fills from the back while this morning's is right. And a row is identified by meter and minute, so sending one twice changes nothing.

**Interviewer:** What breaks first if the scheme is extended to ten airports?

**Candidate:** Levels become 1,000 rows a second and 12 GB a day. Still one database, though I'd split by airport, because nobody ever asks a question across two. The thing that grows awkwardly is people: 60,000 boxes on walls, and if one in a hundred fails each month, that's 600 visits with a ladder. I think the first thing that breaks is the van.

> The interviewer has nothing left to ask about numbers. What the notes say afterwards: found and corrected own error; let numbers choose the design; recomputed when the problem changed; knew when a number was not the reason.

### Where another candidate went wrong

A second candidate on the same day reached 6,000 writes a second and said: "That's a lot, so I'll use a distributed log and a cluster of write-optimised databases, split by meter." Nothing in that sentence is false. But the figure had been treated as a property of nature, when it was a property of one choice, a row for each second. Told that residents could wait two minutes, the candidate replied, "Good, that makes it easier", and changed nothing.

When a number comes out uncomfortably large, ask first which decision *made* it large. Then design for the smaller number.

## Questions an interviewer may ask you

**Where did your peak factor come from?**
From the shape of the day. For a consumer product the busiest hour usually carries 8% to 12% of daily traffic, which is 2 to 3 times the average. I used 4 to leave room for a busy day in a busy week. If the product has deadlines or broadcasts, I'd ask about them, because they can reach a hundred times the average.

**How do you know one server handles 400 requests a second?**
I don't until I measure it. I'd start from a planning value, then load-test one server with realistic requests and find where the p95 latency starts to climb. That point, not the point where it falls over, is its capacity.

**Why not run servers at 90%? It's cheaper.**
On a small pool, because the queueing curve turns steeply upward past about 70%: with one worker at 90% busy the average response time is ten times the bare work, and 5% more traffic then doubles it. A pool of fifty workers could take 90% as far as queues are concerned. But I also want to lose a machine without overloading the rest, and I want room for the growth that arrives before the next purchase.

**Traffic doubles next year. What breaks first?**
Whatever number is closest to its threshold. For the bike-share it is writes: 1,600 a second is near the limit of one database writing rows one at a time. For the podcast host it is outbound traffic, which the delivery network absorbs. For the recipe site nothing breaks; add four web servers and read the photo contract.

**How would you estimate the cost?**
Take the three big quantities, machines, storage and outbound traffic, multiply by the provider's current prices, and add the days people spend on it. I'd say which line dominates rather than give a figure to the pound, since prices change. It's often not the expected one: a site full of pictures can pay eight times as much for traffic as for servers.

**How sure are you of that number?**
I can give a range. I was least sure of the pages per visit, somewhere between 5 and 20, and nearly as unsure of the visitors. Taken together the answer is good to about a factor of three. What matters is that both ends of the range lead to the same design. If they didn't, I'd say which factor to go and measure.

**A service has eight workers, takes 300 requests a second and reports 40 ms for each. Is anything odd?**
Yes, those can't all be true. By Little's law 12 requests are in progress on average, and eight workers can hold only eight. Either the 40 ms includes time spent waiting for a worker, in which case the bare work is under 27 ms and the workers are full, or one of the figures is measured at a different place from the others. I'd find out where the clock starts.

**One fast server, or ten that are each a tenth as fast?**
For speed, the fast one. At the same load it answers a lone request in a tenth of the time, and its queue moves as quickly as theirs together. With 50 ms of work on a slow server and 80% busy, the fast one averages 25 ms and the ten, sharing one queue, 60. For staying up, the ten, because losing one costs a tenth. Usually the fast machine also costs more than ten times as much, or doesn't exist, and that settles it.

**The processor is at 40% and the service is slow. Where do you look?**
At everything that isn't the processor. How full are the memory, the disk and the network card? How many requests are in progress, compared with the size of each pool? If the number in progress has risen and the rate hasn't, they're waiting for something: a lock, a connection or another service. Then at the mixture of work, because a few long jobs can make short ones wait on a machine that looks idle. And 40% of eight cores can be one core at 100% and a program that uses only one.

**How big are the logs?**
People forget them. Three lines of 300 bytes for each request at 230 requests a second is 18 GB a day, and two weeks of it is a quarter of a terabyte. That's 45 times the 400 MB of recipes saved in a day. I'd keep all errors, a sample of the successes, and decide the number of days before anybody asks for "everything".

**Our platform adds servers automatically. Why estimate at all?**
For three reasons. The things behind the servers don't grow by themselves: the database, its connections and the limits of outside services. New servers take a minute or two to start, so a peak that lasts one minute is over before they arrive. And somebody pays for them. I'd still set a ceiling on the number of servers, and the estimate tells me where.

**How do you size for an event that has never happened before?**
From what limits it, not from history. A concert has so many tickets, a town so many people, a television programme so many viewers, and only a share can act in the same minute. That gives an upper bound. If I can't afford to serve the bound, I decide how many I can serve and what the others see, and I test that the system really holds at that level instead of collapsing.

**The three services each peak at 1,000 a second. Do you plan the shared database for 3,000?**
Only if they peak together. A lunch service, an evening service and a nightly export share a database well, and the peak of their sum may be 1,300. But I'd ask what could line them up. A deploy that restarts all three, or an outage after which everybody comes back at once, produces the sum of the peaks and not the peak of the sum.

**Our p99 last night was 200 ms, measured over five minutes with 40 requests. Good?**
With 40 requests the 99th percentile is simply the slowest one, so it says what happened once. For a p99 I'd want at least a thousand requests, so that ten of them lie beyond it, and more if I'm comparing two versions. At night I'd widen the window to an hour or look at the median instead.

**Two billion rows must be rewritten in the new format. How long?**
At what speed may I go without hurting the visitors? If the database takes 10,000 writes a second and the site needs 5,000 at the peak, I'd take 5,000 by day at most, and that's four and a half days without a stop. In practice I'd let it run at 500 when the site is busy and faster at night, write down the last key finished so that it can resume, and watch how far the copies fall behind.

**How do you put more through the system without making it faster?**
Do more in each trip. A batch of 100 rows costs hardly more than one if the wait for the disk or the network dominates, so the rate rises a hundredfold while each row waits a little longer. Going further, let more trips overlap, up to the number the other side can really work on. After that point you're only lengthening its queue.

**You said 100 TB and it's really 1 PB. Does your design survive?**
Let me see which decisions used that number. Whether it fits one machine: it didn't before either, so nothing changes. What it costs: ten times more, so I'd move older data to cheaper storage, which wasn't worth doing at 100 TB. How long a full copy takes: a day has become two weeks, so I can no longer rebuild a lost copy from a backup in good time, and I'd keep another live one. The estimate was wrong, but I know what each part of the design rested on.

**When do you stop estimating?**
When the next refinement can't change what I do. If the answer is 30 writes a second and the limit is 3,000, it doesn't matter whether I was wrong by five.

## Exercises

1. Estimate the storage for a doorbell camera that keeps 30 days of video, if it records 2 hours a day at 1 megabit per second.
2. A service handles 400 requests per second and each takes 250 milliseconds. How many are in progress?
3. A chat app has 5 million daily users who each send 40 messages of 300 bytes. How many messages a second, on average and at a peak of 3 times? How much storage after 5 years, with 3 copies, 30% overhead and no growth?
4. A server is 70% busy and its average response time is 40 ms. Using the M/M/1 model, what will it be at 90% busy?
5. A page calls 30 services in parallel and waits for all of them. Each answers within 200 ms 99% of the time. How often does the page wait longer than 200 ms?
6. A ticket site expects 20% of a day's 600,000 visits in the first 10 minutes after a sale opens. What is the peak rate, and what peak ratio is that?
7. A town of 60,000 wants a page where people report lost and found pets. Estimate the reports and the page views a day by two routes. What does the answer decide?
8. For a new service you guess 200,000 to 800,000 visitors a day, 3 to 12 requests each and a peak of 1.5 to 4 times the average. Give a 90% range for the peak rate. How likely is it to pass 200 a second? Which factor would you measure first?
9. A film archive must move 40 TB to a building 300 km away. It has a 2 Gbit/s link, and disks that read and write 200 MB a second. When does the van win?
10. Each visit to a museum's site opens 3 pages. A page makes 4 cache reads and writes 2 log lines, 25% of cache reads go on to the database, and 10% of database reads reach the disk. At 50 visits a second, what load does each part see? The cache's miss rate rises to 35%: what changes, and by how much?
11. Jobs arrive 40 times a second and take 100 ms each. How many workers behind one queue keep the average time within 125 ms? What happens if one of them stops?
12. A server handles 30 requests a second. All but one in a thousand take 20 ms; the rare one takes 5 seconds. How busy is the server, and how long does an ordinary request wait before it is served? What would it wait without the rare ones?
13. Write a function for wrong estimate six: how much is held after some months, when the amount that arrives each month grows by a fixed share. A library of scans holds 4 TB, received 0.2 TB last month, and that amount grows by 8% a month. What does it hold in two years? What would the wrong formula say?
14. A dashboard shows 500 requests a second, 60 in progress on average, and an average response time of 45 ms. What is wrong, and where are the missing milliseconds?

### Answers

**1.** Two hours is 7,200 seconds. At 1 megabit a second that is 7,200 megabits, or 900 MB a day. Thirty days is 27 GB per camera, and 100,000 cameras need 2.7 PB before any copies. The design will want cheap storage and a strict 30-day deletion.

**2.** By Little's law, $400 \times 0.25 = 100$ in progress. Any resource held for the whole request, such as a connection or a thread, needs at least 100, and more for bursts.

**3.** 200 million messages a day: about 2,300 a second on average and 6,900 at peak. Storage is $2 \times 10^8 \times 300$ bytes = 60 GB a day, 21.9 TB a year and about 110 TB over 5 years. With copies and overhead, `storage_after(5, 60e9)` gives about 427 TB. The write rate is beyond one database writing rows one at a time, so messages will need to be split across machines, probably by conversation.

**4.** From $W = S / (1 - \rho)$, the bare work is $S = 40 \times 0.3 = 12$ ms. At 90%, $W = 12 / 0.1 = 120$ ms: three times worse for 29% more traffic.

**5.** `chance_of_slow(0.01, 30)` is about 26%. Roughly one page in four waits past 200 ms, although each service is fast 99% of the time.

**6.** 120,000 visits in 600 seconds is 200 a second. The daily average is about 6.9 a second, so `peak_ratio(0.2, 600)` is 28.8. A system sized at four times the average would be overwhelmed seven times over.

**7.** *From pets:* 60,000 people live in about 25,000 households; perhaps a third have a dog or a cat, say 10,000 animals. If one in 20 goes missing for a night in a year, that is 500 a year, between one and two a day. Perhaps half are reported. *From an existing count:* the council's animal warden or a local vet can say how many calls they get, and three a week for a town this size would agree. Views come from people looking at new reports: if 1% to 10% of households look in a week, about 800 do, twice each, and that is 230 views a day, or many times more on the day a report is shared around town. The answer decides that load is irrelevant. The cheapest hosting is enough, and the effort should go into matching descriptions, removing old reports and keeping people's addresses private.

**8.** `product_range((2e5, 8e5), (3, 12), (1.5, 4))` divided by 86,400 gives 23, 68 and 204. The chance of passing 200 a second is `chance_above(200 * 86_400, ...)`, about 5%. The squared widths are 1.92, 1.92 and 0.96, so measure visitors or requests per visit first, whichever is easier. The peak ratio can wait. In any case, one or two servers carry all of this, and for the purpose of choosing a design the range is already narrow enough.

**9.** The link at 70% needs 40 TB ÷ 175 MB/s, about 2.6 days. One disk at a time takes 2.3 days to fill and as long again to empty, so the van loses, however fast it drives. With eight disks written side by side, filling takes 7 hours, the drive 4 and emptying 7: under a day, and the van wins by almost two. Two things belong in the comparison besides time. Checksums must be compared at the far end in both cases, and disks in a van can be stolen, so they must be encrypted.

**10.** 150 pages a second, 600 cache reads, 300 log lines, 150 database reads and 15 disk reads. At 35% the database gets 210 and the disk 21: both rise by 40%, for a change of ten points in a figure that nobody at the front door can see. With `load_everywhere`, change one number and run it again.

**11.** The work alone occupies 4 workers. `servers_for(40, 0.1, 0.125)` is 6: with 5 the average is 155 ms, with 6 it is 114 and with 7 it is 105. If one of six stops, the other five are 80% busy and the average goes to 155 ms, which misses the target but does not collapse. If two stop, four workers have exactly four workers' worth of work, and the queue grows without limit. Seven is the number to buy if the target must survive a failure.

**12.** Busy: $30 \times (0.999 \times 0.02 + 0.001 \times 5) = 75\%$. Of that, 60 points are ordinary requests and 15 the rare ones. The wait is `wait_behind(30, [(0.999, 0.02), (0.001, 5.0)])`, 1.5 seconds. Without the rare ones it would be 15 ms, a hundred times less. One request in a thousand is easy to overlook in a log, so sort the log by total time spent, not by how often something appears.

**13.** Keep the two quantities apart, and let only the arriving one grow.

```python
def stock_after(held, arriving, monthly_growth, months):
    """What is held after some months, if `arriving` came in last month and that amount grows by a fixed share."""
    for _ in range(months):
        arriving *= 1 + monthly_growth
        held += arriving
    return held
```

`stock_after(4, 0.2, 0.08, 24)` is 18.4 TB. Applying the growth to what is held, $4 \times 1.08^{24}$, gives 25.4, too much by more than a third. In wrong estimate six the same mistake gave too *little*. The wrong formula can miss in either direction, depending on whether last month's arrivals were a large or a small share of what was already there.

**14.** Little's law gives $W = 60/500 = 120$ ms inside the boundary where the 60 are counted. The dashboard's 45 ms must be measured over a smaller one, probably from the moment a worker picks the request up. The other 75 ms are spent waiting before the clock starts: in the server's own queue, or for a connection from a pool. That is what the visitor feels, so move the start of the clock to where the request arrives.

## Summary

Estimates exist to make decisions, so start from the decision and stop once the number is clearly on one side of its threshold. Work in steps: people, actions, bytes, machines. Write numbers as powers of ten, carry units, and watch for the factor of eight between bits and bytes. When you must guess, bound the unknown on both sides, take the geometric mean, and arrive by a second route. State a range, and find out more about the widest factor only.

Know the latency ladder in outline: memory, SSD and an ocean crossing are each about a thousand times apart, and distance costs 1 ms for every 100 km there and back. Count load where it lands. Size for the peak, in the window that matters to the part you are sizing, and expect small streams to be bumpy. Turn growth into a date, and take off the time the remedy needs.

Use Little's law to count what is in progress, forwards to size a pool and backwards to find a hidden delay. Every resource held for a whole request must be provided that many times. A single worker slows down badly past about 70% busy; a large pool on one queue can run hotter but gives less warning; one long job in a hundred can spoil both. Watch the slow end, because a request that touches many parts meets the slow end of each, and add up histograms, never percentiles.

Count storage honestly, saying what each factor covers. Batch before you buy: the commit is dear and the row is cheap. Work out how long a full copy takes before you promise to restore one. Put money beside every design, and work on its largest line.

Then keep the estimate alive. Write the limits, their sources and the dates on one page, set alarms on the time left, and compare forecast with fact each month. Compute processor, memory, disk and network every time, for the number that decides is seldom the one that everybody is talking about.
