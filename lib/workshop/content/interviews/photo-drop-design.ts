import type { Interview } from "../../types";

export const interview: Interview = {
  id: "photo-drop-design",
  title: "System design: sending a wedding's photos",
  kind: "design",
  level: "Mid",
  minutes: 45,
  summary: "Design a service for sending multi-gigabyte files over poor connections, from rough numbers to scanning and failure, and sketch it on the Board.",
  brief: `A co-operative of event photographers runs a simple service. After a wedding or a party, the photographer uploads the finished set, often one archive of several gigabytes, and the service emails the couple a private link to download it. Photographers often upload from the venue or a hotel, where the connection is poor and drops every few minutes. Files are kept for 30 days.

You are asked to design it in five parts. Write each answer the way you would say it at the whiteboard: the decision first, then the reason. You can sketch the design on the Board in another tab as you go.

The debrief shows a model answer for each part and a rubric to score yourself.`,
  chapters: ["systems-at-scale/02-rough-numbers", "systems-at-scale/03-choosing-where-data-lives", "systems-at-scale/05-work-that-can-wait", "systems-at-scale/12-backing-up-photos"],
  board: "file-drop",
  beats: [
    {
      id: "numbers",
      title: "Questions and rough numbers",
      minutes: 10,
      prompt: `What do you ask before designing? Then estimate the request rate, the bandwidth in and out, and the storage, assuming 10,000 uploads a day at 400 MB on average, each downloaded three times.`,
      rubric: [
        "Asks about the largest file, how long files are kept, who may download, and whether files must be checked for malware.",
        "Works out storage for 30 days: about 120 TB.",
        "Works out the average upload bandwidth (about 46 MB/s, under 400 Mbit/s) and allows for an evening peak.",
        "Notices that requests per second are tiny, so bytes, not requests, size this system.",
      ],
      model: `Questions: what is the largest file? (Say 5 GB.) Are files always deleted after 30 days, or can a photographer extend? Must only the couple be able to download? Must files be checked for malware before anyone downloads them? Which matters more, a fast upload or a cheap one?

Numbers:
- **Requests**: 10,000 uploads a day ÷ 86,400 s ≈ 0.12 a second. Trivial.
- **Bytes in**: 10,000 × 400 MB = 4 TB a day. 4,000,000 MB ÷ 86,400 s ≈ 46 MB/s, about 370 Mbit/s on average. Weddings end in the evening, so allow three times that at peak: about 140 MB/s, or 1.1 Gbit/s.
- **Bytes out**: three downloads each is 12 TB a day, also about 140 MB/s on average.
- **Storage**: 4 TB a day kept for 30 days is 120 TB.

So this is a bandwidth and storage problem with very few requests. The design must keep those bytes away from the web servers.`,
    },
    {
      id: "upload",
      title: "The upload path",
      minutes: 12,
      prompt: `Draw how a 3 GB file gets from the photographer's laptop into storage over a connection that drops every few minutes. What does your service do, and what does it never do?`,
      rubric: [
        "Sends the bytes straight to object storage using short-lived signed links, never through the web servers.",
        "Splits the file into pieces so a dropped connection costs one piece, and lets the browser ask which pieces are still missing.",
        "Works out the number of pieces and how long one takes on a slow uplink.",
        "Checks the whole file's size and fingerprint before marking the upload complete.",
        "Cleans up uploads that are never finished.",
      ],
      model: `1. The browser asks the upload service to start, giving the file's name, size and fingerprint. The service records an upload and returns an upload id and **signed links**, each allowing one piece to be written to object storage for the next hour.
2. The browser sends pieces of 8 MiB **straight to storage**, a few at a time, and repeats any that fail.
3. After a drop it asks \`GET /uploads/{id}\` which pieces are missing, gets fresh links and carries on.
4. It calls \`complete\`. The service asks storage to join the pieces, checks the size and fingerprint, and only then records the file as uploaded.

A 3 GB file in 8 MiB pieces is 3,000,000,000 ÷ 8,388,608 ≈ 358 pieces. On a venue's 10 Mbit/s uplink one piece takes about 8.4 MB × 8 ÷ 10 Mbit/s ≈ 7 seconds, so a drop loses at most a few seconds of work. Sent in one go, the same file takes 3,000 MB × 8 ÷ 10 Mbit/s = 2,400 s, or 40 minutes, and on a line that drops every ten minutes it would never finish.

The service never touches the bytes. Unfinished uploads expire after 7 days, and a storage lifecycle rule deletes their pieces.`,
    },
    {
      id: "scanning",
      title: "Scanning before anyone downloads",
      minutes: 8,
      prompt: `Every file must be scanned for malware before anyone can download it. Where does scanning fit, and how many scanners do you need if one scans 100 MB a second?`,
      rubric: [
        "Puts a queue between 'upload complete' and the scanners, so uploads never wait for a scan.",
        "Keeps the file hidden until a scanner marks it safe, and sends the couple's email only then.",
        "Works out the number of scanners from the peak rate, not the average.",
        "Makes a scan safe to repeat, since a queue may hand out the same job twice.",
      ],
      model: `\`complete\` records the file as **waiting for scan** and, in the same transaction, writes a job for the scanners (an outbox), so a crash cannot leave a file that nobody will scan. Scanners take jobs from the queue, read the file from storage, and mark it **safe** or **blocked**. Only a safe file can be downloaded, and the couple's email goes out when the file becomes safe, not when the upload ends.

Numbers: 4 TB a day is about 46 MB/s on average and 140 MB/s at the evening peak. At 100 MB/s each, 140 ÷ 100 = 1.4, so two scanners keep up at peak. Run four, so that one can fail and a backlog still clears. If the queue grows, the cost is a later email, never a failed upload.

A job delivered twice scans the same file twice and reaches the same answer, which is harmless. Alert on the age of the oldest waiting job, not just on the length of the queue.`,
    },
    {
      id: "download",
      title: "Downloads and privacy",
      minutes: 8,
      prompt: `How does the couple download the file, and how do you stop anyone else from getting it?`,
      rubric: [
        "The private link carries a long random token, not a guessable number.",
        "The service checks the token and redirects to a short-lived signed storage link, so the bytes go straight from storage to the couple.",
        "Lets the photographer revoke a link, and links stop working when the file is deleted after 30 days.",
        "Lets a broken download of a large file resume part way.",
      ],
      model: `The email holds a link such as \`/d/<token>\`, where the token is 128 random bits, so links cannot be guessed or walked through one after another. When the couple opens it, the service looks up the token, checks that the file is safe, not expired and not revoked, and **redirects** to a signed storage link valid for 15 minutes. The bytes come straight from storage.

Storage answers range requests, so a broken 3 GB download carries on from where it stopped. If the signed link has expired by then, the browser goes back through \`/d/<token>\` and gets a fresh one.

The photographer can revoke a link, which deletes its token. After 30 days a lifecycle rule deletes the file, and its token stops working. Count downloads per token, and slow down a token used from hundreds of addresses at once: someone has posted it publicly.`,
    },
    {
      id: "failure",
      title: "When things fail",
      minutes: 7,
      prompt: `What happens when the upload service, the database, the scanners or the storage fails? What does a photographer see in each case?`,
      rubric: [
        "Upload service down: pieces already sent are kept, and the upload resumes when the service returns.",
        "Scanners or queue down: uploads still complete, emails go out late, and nothing unscanned is released.",
        "The browser keeps the upload id, so a closed tab or a restarted laptop can resume.",
        "Says that storage confirms a write only once it is on several disks, and weighs a copy in a second region against its cost.",
      ],
      model: `- **Upload service down**: pieces already on their way still land, because a signed link does not need the service. Starting and completing wait; the browser retries with growing delays. It keeps the upload id in local storage, so even a restarted laptop resumes rather than starting again.
- **Database down**: nothing new starts and no link resolves, so run it with a standby that takes over. The photographer sees "try again in a minute", not a lost upload.
- **Scanners or queue down**: uploads still complete and wait for a scan. The couple's email is late, but nothing unscanned can be downloaded. Alert on the age of the oldest waiting file.
- **Storage**: object storage confirms a write only once it is on several disks, so a confirmed piece survives a failed disk. For a whole region, copy files to a second one; for files kept 30 days, the co-operative can decide whether doubling the storage bill is worth it.`,
    },
  ],
};
