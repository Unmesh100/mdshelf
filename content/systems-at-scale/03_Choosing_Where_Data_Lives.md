# 03. Choosing Where Data Lives

Services can be rewritten in a week. Data stays for years. Choose its home by looking at the questions you will ask of it, not at which database is popular.

## Begin with the questions

List the reads and writes the product needs, with how often each happens. A repair shop might have:

| Question | How often | Needs |
| --- | --- | --- |
| What is the status of this repair? | Constantly | Lookup by one key |
| Which repairs are late today? | A few times an hour | Filter and sort |
| Did we take payment and close the job together? | Every repair | Both or neither |
| Find the customer with the green kettle | Now and then | Text search |

The third row is a transaction, and the second is a range query. A relational database does both well, and the first row is easy for anything. Text search can be added later from a copy of the data.

## What each kind is good at

- **Relational** databases handle related records, transactions and questions you have not thought of yet. They are a sound default.
- **Key-value** stores answer "give me the thing with this name" at very high rates, and little else.
- **Document** stores keep a nested record in one place, which suits data that is read and written as a whole.
- **Wide-column** stores take in huge volumes of writes, provided you know your queries up front.
- **Object storage** keeps large files cheaply. Put photos there and their details in a database.
- **Search indexes** find words and rank results. Treat them as a copy that can be rebuilt.

## Indexes are a trade

An index is a second, sorted copy of some columns. It turns a scan of every row into a short walk, and it makes every write a little slower because the copy needs updating too.

For an index on several columns, order matters. An index on `(shop, due_date)` answers "late repairs in this shop" quickly. It is little help for "late repairs everywhere", because the dates are only sorted within each shop.

## Copying data on purpose

Storing a fact once makes it easy to keep correct. Storing it twice makes some reads faster. If you copy, decide three things: which copy is the truth, how the other one is updated, and how far behind it may fall.

> When two copies disagree and nobody has said which one is right, you do not have a cache. You have a bug that has not been reported yet.

## One source, many views

A pattern that ages well is to keep the truth in one transactional database and feed changes from it into other stores: a search index, a reporting store, a cache. Each can be thrown away and rebuilt. That freedom is worth a lot when requirements change.

## Try it

1. List the five most common questions a parking app asks of its data. Which need a transaction?
2. A table has an index on `(country, city)`. Which of these does it help: finding a city, finding a country, or finding a city within a country?
