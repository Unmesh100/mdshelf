# 12. Backing Up Photos

A family's photos cannot be replaced. This service has one promise to keep above all others: once the app says "backed up", the photo is safe. Speed and features come after that.

## Size it up

Take 10 million people who each add 5 photos a day at 3 MB. That is 150 TB a day, or nearly 55 PB a year. Descriptions of the photos, at 1 KB each, come to only 50 GB a day.

These are two very different problems, so give them two different homes: files in object storage, and details in a database.

## Uploading over a bad connection

A phone on a train may never manage to send 3 MB in one go. Cut each file into pieces and let the phone resume.

1. The phone works out a fingerprint of the file and asks whether this account already has it.
2. If not, the server replies with short-lived links for uploading the pieces straight to storage. The files never pass through your servers.
3. The phone uploads the pieces in any order and repeats the ones that fail.
4. The phone says it has finished. The server checks the fingerprint, saves the details and only then confirms.

### Python
```python
import hashlib

PIECE = 1024 * 1024

def split_file(data, piece=PIECE):
    parts = [data[i:i + piece] for i in range(0, len(data), piece)] or [b""]
    return {
        "fingerprint": hashlib.sha256(data).hexdigest(),
        "pieces": [hashlib.sha256(part).hexdigest() for part in parts],
    }

def still_missing(plan, stored):
    return [i for i, digest in enumerate(plan["pieces"]) if digest not in stored]
```

The fingerprint does two jobs. It proves that the file arrived intact, and it stops the same photo being stored twice for one person.

> Checking for duplicates across *all* accounts would save more space, but it can reveal whether somebody else already has a certain file. Keep the check within one account.

## What does "safe" mean?

Several copies protect you from broken disks. They do not protect you from a bug that deletes files, because it deletes every copy. For that you need other defences:

- Deleting a photo hides it for 30 days before the file is removed.
- The process that removes files is slow and has a daily limit, so a mistake is noticed early.
- A background task reads files back and checks their fingerprints.
- The storage keeps a second copy in another region.

## Making it pleasant to look at

People scroll through hundreds of photos at a time, and nobody wants to download 3 MB for each one. After an upload, a queue creates a few smaller sizes. Serve those from a delivery network close to the user. If a small version is lost, it can be made again, so it needs less protection than the original.

## Paying for it

Most photos are looked at in their first month and hardly ever again. Move older originals to a cheaper, slower class of storage and keep the small versions at hand. The gallery stays quick, and only a full-size download takes longer.

## Try it

1. The database says that a photo exists, but the file is missing. How could that happen, and how would you find out?
2. Someone wants to leave and take everything with them. How would you prepare 200 GB for download?
