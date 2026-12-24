import type { Lab } from "../../types";

const setup = `CREATE TABLE customers (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  town TEXT NOT NULL
);
CREATE TABLE products (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL,
  category TEXT NOT NULL,
  price    INTEGER NOT NULL
);
CREATE TABLE orders (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id),
  product_id  INTEGER NOT NULL REFERENCES products (id),
  qty         INTEGER NOT NULL,
  amount      INTEGER NOT NULL,
  ordered_on  TEXT NOT NULL
);
INSERT INTO customers VALUES
  (1, 'Mina Patel', 'Millbrook'),
  (2, 'Owen Hughes', 'Fernley'),
  (3, 'Rosa Lind', 'Millbrook'),
  (4, 'Jun Mori', 'Hatherby'),
  (5, 'Elsie Ward', 'Fernley'),
  (6, 'Kofi Mensah', 'Hatherby'),
  (7, 'Bea Novak', 'Millbrook'),
  (8, 'Ravi Shah', 'Hatherby');
INSERT INTO products VALUES
  (1, 'Merino aran', 'yarn', 650),
  (2, 'Cotton DK', 'yarn', 420),
  (3, 'Alpaca lace', 'yarn', 890),
  (4, 'Bamboo needles 4mm', 'needles', 550),
  (5, 'Circular needles 80cm', 'needles', 980),
  (6, 'Cable hat pattern', 'patterns', 300),
  (7, 'Baby blanket pattern', 'patterns', 450),
  (8, 'Stitch markers', 'extras', 250);
INSERT INTO orders VALUES
  (1, 1, 1, 4, 2600, '2026-01-04'),
  (2, 2, 4, 1, 550, '2026-01-06'),
  (3, 1, 6, 1, 300, '2026-01-11'),
  (4, 3, 2, 6, 2520, '2026-01-15'),
  (5, 4, 3, 2, 1780, '2026-01-20'),
  (6, 5, 1, 2, 1300, '2026-01-27'),
  (7, 2, 2, 5, 2100, '2026-02-02'),
  (8, 1, 5, 1, 980, '2026-02-03'),
  (9, 1, 2, 3, 1260, '2026-02-03'),
  (10, 6, 7, 1, 450, '2026-02-09'),
  (11, 3, 6, 1, 300, '2026-02-14'),
  (12, 4, 1, 4, 2600, '2026-02-14'),
  (13, 5, 4, 2, 1100, '2026-02-21'),
  (14, 2, 3, 1, 890, '2026-03-01'),
  (15, 6, 1, 3, 1800, '2026-03-03'),
  (16, 3, 1, 4, 2400, '2026-03-07'),
  (17, 1, 7, 2, 900, '2026-03-10'),
  (18, 4, 5, 1, 980, '2026-03-12'),
  (19, 5, 2, 3, 1260, '2026-03-15'),
  (20, 3, 2, 6, 2520, '2026-03-18'),
  (21, 2, 6, 1, 300, '2026-03-22'),
  (22, 1, 3, 1, 890, '2026-03-24'),
  (23, 6, 5, 1, 980, '2026-03-28'),
  (24, 4, 6, 2, 600, '2026-03-31'),
  (25, 5, 5, 1, 980, '2026-04-01');
`;

const tables = `-- The shop's tables. Every check creates them, with the same rows, before it
-- runs your query, so this file is only for reading.
--
-- customers  id, name, town
-- products   id, name, category, price
--              price: today's list price for one, in pence
-- orders     id, customer_id, product_id, qty, amount, ordered_on
--              amount: what the customer paid for the whole order, in pence
--              ordered_on: the date as text, 'YYYY-MM-DD'
--
-- Each order is for one product. Order ids go up with the date.
`;

const tryIt = `-- Run shows the results of the last three statements in this file.
-- Use it to look around and to try out a query before you move it to its task file.
SELECT * FROM customers;
SELECT * FROM products;
SELECT * FROM orders;
`;

/* ------------------------------------------------------------ step 1 */

const marchStarter = `-- Orders placed in March 2026 with an amount of 900 pence or more.
-- Columns: id, ordered_on, amount. Biggest amount first; equal amounts by id.
SELECT id, ordered_on, amount
FROM orders;
`;

const marchSolution = `-- Orders placed in March 2026 with an amount of 900 pence or more.
-- Columns: id, ordered_on, amount. Biggest amount first; equal amounts by id.
SELECT id, ordered_on, amount
FROM orders
WHERE ordered_on >= '2026-03-01'
  AND ordered_on < '2026-04-01'
  AND amount >= 900
ORDER BY amount DESC, id;
`;

const byMonthStarter = `-- One row per month: month ('YYYY-MM'), orders, takings. In month order.
SELECT ordered_on, amount
FROM orders;
`;

const byMonthSolution = `-- One row per month: month ('YYYY-MM'), orders, takings. In month order.
SELECT substr(ordered_on, 1, 7) AS month,
       COUNT(*) AS orders,
       SUM(amount) AS takings
FROM orders
GROUP BY month
ORDER BY month;
`;

const regularsStarter = `-- Customers with at least 4 orders: customer_id, orders, spent. Most spent first.
SELECT customer_id, COUNT(*) AS orders
FROM orders
GROUP BY customer_id;
`;

const regularsSolution = `-- Customers with at least 4 orders: customer_id, orders, spent. Most spent first.
SELECT customer_id,
       COUNT(*) AS orders,
       SUM(amount) AS spent
FROM orders
GROUP BY customer_id
HAVING COUNT(*) >= 4
ORDER BY spent DESC;
`;

/* ------------------------------------------------------------ step 2 */

const millbrookStarter = `-- Every order from a customer living in Millbrook: id, customer, product, amount.
-- In order of id.
SELECT o.id, o.customer_id, o.product_id, o.amount
FROM orders AS o;
`;

const millbrookSolution = `-- Every order from a customer living in Millbrook: id, customer, product, amount.
-- In order of id.
SELECT o.id,
       c.name AS customer,
       p.name AS product,
       o.amount
FROM orders AS o
JOIN customers AS c ON c.id = o.customer_id
JOIN products AS p ON p.id = o.product_id
WHERE c.town = 'Millbrook'
ORDER BY o.id;
`;

const byCategoryStarter = `-- For each category that has sold anything: category, orders, takings.
-- Biggest takings first.
SELECT product_id, COUNT(*) AS orders, SUM(amount) AS takings
FROM orders
GROUP BY product_id;
`;

const byCategorySolution = `-- For each category that has sold anything: category, orders, takings.
-- Biggest takings first.
SELECT p.category,
       COUNT(*) AS orders,
       SUM(o.amount) AS takings
FROM orders AS o
JOIN products AS p ON p.id = o.product_id
GROUP BY p.category
ORDER BY takings DESC;
`;

const everyStarter = `-- Every customer, even those who have never ordered: name, orders, spent.
-- In order of name.
SELECT c.name, COUNT(*) AS orders, SUM(o.amount) AS spent
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.id
GROUP BY c.id;
`;

const everySolution = `-- Every customer, even those who have never ordered: name, orders, spent.
-- In order of name.
SELECT c.name,
       COUNT(o.id) AS orders,              -- counts only the orders that matched
       COALESCE(SUM(o.amount), 0) AS spent -- SUM of nothing is NULL
FROM customers AS c
LEFT JOIN orders AS o ON o.customer_id = c.id
GROUP BY c.id
ORDER BY c.name;
`;

/* ------------------------------------------------------------ step 3 */

const runningStarter = `-- Each order with the customer's running total: customer_id, id, ordered_on,
-- amount, running_total. By customer, then date, then id.
SELECT customer_id, id, ordered_on, amount, 0 AS running_total
FROM orders
ORDER BY customer_id, ordered_on, id;
`;

const runningSolution = `-- Each order with the customer's running total: customer_id, id, ordered_on,
-- amount, running_total. By customer, then date, then id.
SELECT customer_id, id, ordered_on, amount,
       SUM(amount) OVER (PARTITION BY customer_id
                         ORDER BY ordered_on, id) AS running_total
FROM orders
ORDER BY customer_id, ordered_on, id;
`;

const rankedStarter = `-- Each customer's orders ranked by amount, biggest first: customer_id, id,
-- amount, place. Equal amounts share a place; the next place is skipped.
SELECT customer_id, id, amount, 1 AS place
FROM orders;
`;

const rankedSolution = `-- Each customer's orders ranked by amount, biggest first: customer_id, id,
-- amount, place. Equal amounts share a place; the next place is skipped.
SELECT customer_id, id, amount,
       RANK() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS place
FROM orders
ORDER BY customer_id, place, id;
`;

const biggestStarter = `-- Each customer's single biggest order: name, id, amount, ordered_on.
-- On a tie, the earlier order. In order of name.
SELECT c.name, o.id, o.amount, o.ordered_on
FROM orders AS o
JOIN customers AS c ON c.id = o.customer_id;
`;

const biggestSolution = `-- Each customer's single biggest order: name, id, amount, ordered_on.
-- On a tie, the earlier order. In order of name.
WITH numbered AS (
  SELECT o.*,
         ROW_NUMBER() OVER (PARTITION BY customer_id
                            ORDER BY amount DESC, ordered_on, id) AS n
  FROM orders AS o
)
SELECT c.name, numbered.id, numbered.amount, numbered.ordered_on
FROM numbered
JOIN customers AS c ON c.id = numbered.customer_id
WHERE numbered.n = 1
ORDER BY c.name;
`;

/* ------------------------------------------------------------ expected rows */

const march = [[20, "2026-03-18", 2520], [16, "2026-03-07", 2400], [15, "2026-03-03", 1800], [19, "2026-03-15", 1260], [18, "2026-03-12", 980], [23, "2026-03-28", 980], [17, "2026-03-10", 900]];
const byMonth = [["2026-01", 6, 9050], ["2026-02", 7, 8790], ["2026-03", 11, 13520], ["2026-04", 1, 980]];
const regulars = [[3, 4, 7740], [1, 6, 6930], [4, 4, 5960], [5, 4, 4640], [2, 4, 3840]];
const millbrook = [[1, "Mina Patel", "Merino aran", 2600], [3, "Mina Patel", "Cable hat pattern", 300], [4, "Rosa Lind", "Cotton DK", 2520], [8, "Mina Patel", "Circular needles 80cm", 980], [9, "Mina Patel", "Cotton DK", 1260], [11, "Rosa Lind", "Cable hat pattern", 300], [16, "Rosa Lind", "Merino aran", 2400], [17, "Mina Patel", "Baby blanket pattern", 900], [20, "Rosa Lind", "Cotton DK", 2520], [22, "Mina Patel", "Alpaca lace", 890]];
const byCategory = [["yarn", 13, 23920], ["needles", 6, 5570], ["patterns", 6, 2850]];
const every = [["Bea Novak", 0, 0], ["Elsie Ward", 4, 4640], ["Jun Mori", 4, 5960], ["Kofi Mensah", 3, 3230], ["Mina Patel", 6, 6930], ["Owen Hughes", 4, 3840], ["Ravi Shah", 0, 0], ["Rosa Lind", 4, 7740]];
const running = [[1, 1, "2026-01-04", 2600, 2600], [1, 3, "2026-01-11", 300, 2900], [1, 8, "2026-02-03", 980, 3880], [1, 9, "2026-02-03", 1260, 5140], [1, 17, "2026-03-10", 900, 6040], [1, 22, "2026-03-24", 890, 6930], [2, 2, "2026-01-06", 550, 550], [2, 7, "2026-02-02", 2100, 2650], [2, 14, "2026-03-01", 890, 3540], [2, 21, "2026-03-22", 300, 3840], [3, 4, "2026-01-15", 2520, 2520], [3, 11, "2026-02-14", 300, 2820], [3, 16, "2026-03-07", 2400, 5220], [3, 20, "2026-03-18", 2520, 7740], [4, 5, "2026-01-20", 1780, 1780], [4, 12, "2026-02-14", 2600, 4380], [4, 18, "2026-03-12", 980, 5360], [4, 24, "2026-03-31", 600, 5960], [5, 6, "2026-01-27", 1300, 1300], [5, 13, "2026-02-21", 1100, 2400], [5, 19, "2026-03-15", 1260, 3660], [5, 25, "2026-04-01", 980, 4640], [6, 10, "2026-02-09", 450, 450], [6, 15, "2026-03-03", 1800, 2250], [6, 23, "2026-03-28", 980, 3230]];
const ranked = [[1, 1, 2600, 1], [1, 9, 1260, 2], [1, 8, 980, 3], [1, 17, 900, 4], [1, 22, 890, 5], [1, 3, 300, 6], [2, 7, 2100, 1], [2, 14, 890, 2], [2, 2, 550, 3], [2, 21, 300, 4], [3, 4, 2520, 1], [3, 20, 2520, 1], [3, 16, 2400, 3], [3, 11, 300, 4], [4, 12, 2600, 1], [4, 5, 1780, 2], [4, 18, 980, 3], [4, 24, 600, 4], [5, 6, 1300, 1], [5, 19, 1260, 2], [5, 13, 1100, 3], [5, 25, 980, 4], [6, 15, 1800, 1], [6, 23, 980, 2], [6, 10, 450, 3]];
const biggest = [["Elsie Ward", 6, 1300, "2026-01-27"], ["Jun Mori", 12, 2600, "2026-02-14"], ["Kofi Mensah", 15, 1800, "2026-03-03"], ["Mina Patel", 1, 2600, "2026-01-04"], ["Owen Hughes", 7, 2100, "2026-02-02"], ["Rosa Lind", 4, 2520, "2026-01-15"]];

export const lab: Lab = {
  id: "shop-ledger-queries",
  title: "The wool shop's ledger",
  kind: "lab",
  lang: "sql",
  level: "Beginner",
  summary: "Answer a small shop's questions in SQL: filter and group its orders, join them to customers and products, then use window functions for running totals and rankings.",
  about: `A wool shop in a market town sells yarn, needles and knitting patterns, in person and by post. Its orders live in three tables: **customers**, **products** and **orders**. The owner has questions, and each one is a query.

You work in SQLite, in three steps that start simple and end with the tools that save the most work:

1. **Filter and group.** Pick out rows with \`WHERE\`, and turn many rows into one per month or per customer with \`GROUP BY\` and \`HAVING\`.
2. **Join the tables.** Put names on orders with \`JOIN\`, and use \`LEFT JOIN\` so that customers who have never ordered still count.
3. **Windows over each customer.** Running totals and rankings within each customer, without losing a single row.

This is the relational database of *Systems at Scale*, chapter 3, Choosing Where Data Lives: tables, keys, and a query language that answers questions nobody planned for when the tables were designed.`,
  chapters: ["systems-at-scale/03-choosing-where-data-lives"],
  setup,
  steps: [
    {
      id: "filter-and-group",
      title: "Filter and group",
      body: `All three questions in this step need only the \`orders\` table. \`tables.sql\` describes every column. Two details matter: amounts are whole **pence**, so £9 is \`900\`, and dates are text written \`'YYYY-MM-DD'\`, so comparing them as text compares them as dates.

\`WHERE\` keeps the rows you want. \`GROUP BY\` then folds the rows that share a value into one, and functions such as \`COUNT(*)\` and \`SUM(amount)\` summarise each group. \`HAVING\` is a \`WHERE\` for groups: it runs after the grouping, so it can test \`COUNT(*)\`.

Each task has its own file. Write one query in it and press **Check**; the columns must have exactly the names given. **Run** shows \`try.sql\`, a place to look at the tables and try things.`,
      files: { "march.sql": marchStarter, "by_month.sql": byMonthStarter, "regulars.sql": regularsStarter, "try.sql": tryIt, "tables.sql": tables },
      readOnly: ["tables.sql"],
      main: "try.sql",
      tasks: [
        {
          id: "march",
          title: "Big orders in March",
          body: "In `march.sql`: the orders placed in March 2026 with an `amount` of 900 pence or more. Columns `id`, `ordered_on`, `amount`. Biggest amount first, and equal amounts in order of `id`.",
          hints: [
            "March is every date from `'2026-03-01'` up to, but not including, `'2026-04-01'`. One order is dated the 31st and one the 1st of April.",
            "\"900 or more\" is `amount >= 900`; one order is exactly 900.",
            "`ORDER BY amount DESC, id` sorts by amount, and by id where amounts are equal.",
          ],
          tests: [
            { id: "rows", name: "the right orders", sql: { kind: "rows", file: "march.sql", columns: ["id", "ordered_on", "amount"], rows: march } },
            { id: "order", name: "biggest first, equal amounts by id", sql: { kind: "rows", file: "march.sql", columns: ["id", "ordered_on", "amount"], rows: march, ordered: true } },
          ],
        },
        {
          id: "by-month",
          title: "Takings by month",
          body: "In `by_month.sql`: one row per month with `month` (as `'2026-01'`), `orders` (how many) and `takings` (the total `amount`). In month order.",
          hints: [
            "`substr(ordered_on, 1, 7)` gives the first seven characters of the date, `'YYYY-MM'`.",
            "You can `GROUP BY month` using the name you gave the column with `AS month`.",
          ],
          tests: [
            { id: "rows", name: "one row per month with the right totals", sql: { kind: "rows", file: "by_month.sql", columns: ["month", "orders", "takings"], rows: byMonth } },
            { id: "order", name: "in month order", sql: { kind: "rows", file: "by_month.sql", columns: ["month", "orders", "takings"], rows: byMonth, ordered: true } },
          ],
        },
        {
          id: "regulars",
          title: "The regulars",
          body: "In `regulars.sql`: customers who have placed **at least 4** orders, with `customer_id`, `orders` and `spent` (the total `amount`). Most spent first.",
          hints: [
            "Group by `customer_id`, then keep the groups with `HAVING COUNT(*) >= 4`.",
            "`WHERE COUNT(*) >= 4` is an error: `WHERE` runs before the rows are grouped, when there is nothing to count yet.",
          ],
          tests: [
            { id: "rows", name: "exactly the customers with 4 or more orders", sql: { kind: "rows", file: "regulars.sql", columns: ["customer_id", "orders", "spent"], rows: regulars } },
            { id: "order", name: "most spent first", sql: { kind: "rows", file: "regulars.sql", columns: ["customer_id", "orders", "spent"], rows: regulars, ordered: true } },
          ],
        },
      ],
      solution: { "march.sql": marchSolution, "by_month.sql": byMonthSolution, "regulars.sql": regularsSolution },
    },
    {
      id: "join-the-tables",
      title: "Join the tables",
      body: `An order holds \`customer_id\` and \`product_id\`, not names. A \`JOIN\` puts each order next to the customer and product its ids point at. Give each table a short name with \`AS\` and say which columns match: \`JOIN customers AS c ON c.id = o.customer_id\`.

An ordinary (inner) join keeps only rows that match on both sides, so a customer with no orders simply disappears. A \`LEFT JOIN\` keeps every row of the table on its left; where nothing matches, the right side's columns are \`NULL\`. That has two knock-on effects when you count: \`COUNT(*)\` counts that one \`NULL\`-filled row as 1, while \`COUNT(o.id)\` counts only real orders; and \`SUM\` over nothing gives \`NULL\`, which \`COALESCE(x, 0)\` turns into 0.

Notice why \`orders\` stores \`amount\` rather than working it out from \`price\`: prices change. Merino aran was on sale in March, so \`qty * price\` would overstate what two customers paid. A record of what happened must not depend on today's price list.`,
      files: { "millbrook.sql": millbrookStarter, "by_category.sql": byCategoryStarter, "every_customer.sql": everyStarter, "try.sql": tryIt, "tables.sql": tables },
      readOnly: ["tables.sql"],
      main: "try.sql",
      tasks: [
        {
          id: "millbrook",
          title: "Orders with names",
          body: "In `millbrook.sql`: every order from a customer who lives in Millbrook, with `id` (the order's), `customer` (the customer's name), `product` (the product's name) and `amount`. In order of `id`.",
          hints: [
            "Join `orders` to `customers` and to `products`: two `JOIN ... ON ...` clauses.",
            "Both `customers` and `products` have a column called `name`, so rename them: `c.name AS customer, p.name AS product`.",
          ],
          tests: [
            { id: "rows", name: "Millbrook's orders, with names", sql: { kind: "rows", file: "millbrook.sql", columns: ["id", "customer", "product", "amount"], rows: millbrook } },
            { id: "order", name: "in order of id", sql: { kind: "rows", file: "millbrook.sql", columns: ["id", "customer", "product", "amount"], rows: millbrook, ordered: true } },
          ],
        },
        {
          id: "by-category",
          title: "Takings by category",
          body: "In `by_category.sql`: for each product category that has sold anything, `category`, `orders` (how many) and `takings` (the total `amount` paid). Biggest takings first. Use `amount`, not `qty * price`.",
          hints: [
            "Join `orders` to `products` to reach `category`, then `GROUP BY p.category`.",
            "If yarn comes out at 24270, you are using today's prices; what was actually paid comes to less.",
          ],
          tests: [
            { id: "rows", name: "each category's orders and takings, from what was paid", sql: { kind: "rows", file: "by_category.sql", columns: ["category", "orders", "takings"], rows: byCategory } },
            { id: "order", name: "biggest takings first", sql: { kind: "rows", file: "by_category.sql", columns: ["category", "orders", "takings"], rows: byCategory, ordered: true } },
          ],
        },
        {
          id: "every-customer",
          title: "Every customer, even the quiet ones",
          body: "In `every_customer.sql`: **every** customer, with `name`, `orders` (how many) and `spent` (the total `amount`). Customers who have never ordered show `0` and `0`, not `1` and not `NULL`. In order of name.",
          hints: [
            "Start from `customers` and `LEFT JOIN orders`, so every customer stays.",
            "`COUNT(o.id)` skips the `NULL` that a customer with no orders gets; `COUNT(*)` would count it as 1.",
            "`COALESCE(SUM(o.amount), 0)` turns the `NULL` total into 0.",
          ],
          tests: [
            { id: "rows", name: "all eight customers, with 0 and 0 for those who never ordered", sql: { kind: "rows", file: "every_customer.sql", columns: ["name", "orders", "spent"], rows: every } },
            { id: "order", name: "in order of name", sql: { kind: "rows", file: "every_customer.sql", columns: ["name", "orders", "spent"], rows: every, ordered: true } },
          ],
        },
      ],
      solution: { "millbrook.sql": millbrookSolution, "by_category.sql": byCategorySolution, "every_customer.sql": everySolution },
    },
    {
      id: "windows-over-each-customer",
      title: "Windows over each customer",
      body: `\`GROUP BY\` gives one row per group and loses the rows inside it. A **window function** calculates over a group but keeps every row. You write it with \`OVER (...)\`:

- \`PARTITION BY customer_id\` splits the rows into one group per customer.
- \`ORDER BY ...\` inside the brackets sets the order within each group, for things that depend on order, such as a running total or a rank.

\`SUM(amount) OVER (PARTITION BY customer_id ORDER BY ordered_on)\` gives each row the total of that customer's amounts **up to and including this row**. One catch: by default "up to this row" includes every row with the same \`ORDER BY\` value. Mina Patel placed two orders on 3 February, so ordering by date alone gives both the same running total. Order by \`ordered_on, id\` and every row has its own place.

For rankings there are three functions. \`ROW_NUMBER()\` numbers rows 1, 2, 3 even when they tie; \`RANK()\` gives ties the same number and then skips, 1, 1, 3; \`DENSE_RANK()\` does not skip, 1, 1, 2. A window function cannot go in \`WHERE\`, because \`WHERE\` runs first; to filter on one, compute it in a \`WITH\` query and filter that.`,
      files: { "running.sql": runningStarter, "ranked.sql": rankedStarter, "biggest.sql": biggestStarter, "try.sql": tryIt, "tables.sql": tables },
      readOnly: ["tables.sql"],
      main: "try.sql",
      tasks: [
        {
          id: "running",
          title: "A running total per customer",
          body: "In `running.sql`: every order, with `customer_id`, `id`, `ordered_on`, `amount` and `running_total`, the customer's total spent up to and including that order. Within a customer, orders go by date, and orders on the same day by `id`.",
          hints: [
            "`SUM(amount) OVER (PARTITION BY customer_id ORDER BY ordered_on, id) AS running_total`.",
            "If Mina Patel's two orders on 2026-02-03 both show 5140, add `id` to the window's `ORDER BY`.",
          ],
          tests: [
            { id: "rows", name: "each order's running total, with same-day orders apart", sql: { kind: "rows", file: "running.sql", columns: ["customer_id", "id", "ordered_on", "amount", "running_total"], rows: running } },
          ],
        },
        {
          id: "ranked",
          title: "Rank each customer's orders",
          body: "In `ranked.sql`: every order with `customer_id`, `id`, `amount` and `place`, its rank among **that customer's** orders by amount, biggest first. Equal amounts share a place and the next place is skipped: 1, 1, 3.",
          hints: [
            "`RANK() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS place`.",
            "Rosa Lind has two orders of 2520: both should be place 1, and her next order place 3.",
          ],
          tests: [
            { id: "rows", name: "places within each customer, ties shared", sql: { kind: "rows", file: "ranked.sql", columns: ["customer_id", "id", "amount", "place"], rows: ranked } },
          ],
        },
        {
          id: "biggest",
          title: "Each customer's biggest order",
          body: "In `biggest.sql`: for each customer who has ordered, their single biggest order: `name`, `id`, `amount`, `ordered_on`. When two orders tie for biggest, keep the **earlier** one. In order of name.",
          hints: [
            "In a `WITH numbered AS (...)` query, number each customer's orders with `ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY amount DESC, ordered_on, id) AS n`.",
            "Then select from `numbered`, join `customers` for the name, and keep `WHERE n = 1`.",
            "`RANK()` would give Rosa Lind two rows, because her two biggest orders tie.",
          ],
          tests: [
            { id: "rows", name: "one row per customer, the earlier order on a tie", sql: { kind: "rows", file: "biggest.sql", columns: ["name", "id", "amount", "ordered_on"], rows: biggest } },
          ],
        },
      ],
      solution: { "running.sql": runningSolution, "ranked.sql": rankedSolution, "biggest.sql": biggestSolution },
    },
  ],
};
