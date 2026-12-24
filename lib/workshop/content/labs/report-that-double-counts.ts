import type { Lab } from "../../types";

const setup = `CREATE TABLE products (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL,
  category TEXT NOT NULL,
  price    INTEGER NOT NULL
);
CREATE TABLE orders (
  id        INTEGER PRIMARY KEY,
  placed_on TEXT NOT NULL,
  total     INTEGER NOT NULL
);
CREATE TABLE order_lines (
  order_id   INTEGER NOT NULL REFERENCES orders (id),
  product_id INTEGER REFERENCES products (id),
  qty        INTEGER NOT NULL,
  line_total INTEGER NOT NULL
);
CREATE TABLE refunds (
  id          INTEGER PRIMARY KEY,
  order_id    INTEGER NOT NULL REFERENCES orders (id),
  refunded_on TEXT NOT NULL,
  amount      INTEGER NOT NULL
);
INSERT INTO products VALUES
  (1, 'Sourdough loaf', 'bread', 450),
  (2, 'Seeded rye', 'bread', 400),
  (3, 'Cinnamon bun', 'pastry', 275),
  (4, 'Almond croissant', 'pastry', 300),
  (5, 'Lemon drizzle cake', 'cake', 1800),
  (6, 'Carrot cake', 'cake', 2000),
  (7, 'Celebration cake', 'cake', 4500);
INSERT INTO orders VALUES
  (1, '2026-01-08', 1175),
  (2, '2026-01-15', 2150),
  (3, '2026-01-22', 400),
  (4, '2026-01-29', 5150),
  (5, '2026-02-03', 1425),
  (6, '2026-02-10', 2350),
  (7, '2026-02-14', 9350),
  (8, '2026-02-20', 850),
  (9, '2026-02-27', 1800),
  (10, '2026-03-02', 2350),
  (11, '2026-03-09', 2000),
  (12, '2026-03-16', 5450),
  (13, '2026-03-23', 450),
  (14, '2026-03-30', 2000);
INSERT INTO order_lines VALUES
  (1, 1, 2, 900),
  (1, 3, 1, 275),
  (2, 5, 1, 1800),
  (2, NULL, 1, 350),
  (3, 2, 1, 400),
  (4, 7, 1, 4500),
  (4, 4, 1, 300),
  (4, NULL, 1, 350),
  (5, 3, 3, 825),
  (5, 4, 2, 600),
  (6, 6, 1, 2000),
  (6, NULL, 1, 350),
  (7, 7, 2, 9000),
  (7, NULL, 1, 350),
  (8, 1, 1, 450),
  (8, 2, 1, 400),
  (9, 5, 1, 1800),
  (10, 1, 2, 900),
  (10, 3, 4, 1100),
  (10, NULL, 1, 350),
  (11, 6, 1, 2000),
  (12, 7, 1, 4500),
  (12, 4, 2, 600),
  (12, NULL, 1, 350),
  (13, 1, 1, 450),
  (14, 3, 6, 1650),
  (14, NULL, 1, 350);
INSERT INTO refunds VALUES
  (1, 2, '2026-01-16', 900),
  (2, 7, '2026-02-18', 4500),
  (3, 10, '2026-03-03', 350);
`;

const tables = `-- The bakery's tables. Every check creates them, with the same rows, before it
-- runs your query, so this file is only for reading. Money is in whole pence.
--
-- products     id, name, category, price
-- orders       id, placed_on, total
--                total: what the customer paid for the whole order, delivery included
--                placed_on: the date as text, 'YYYY-MM-DD'
-- order_lines  order_id, product_id, qty, line_total
--                one row per product in an order, and one more for delivery:
--                the delivery line has product_id NULL
-- refunds      id, order_id, refunded_on, amount
`;

const tryIt = `-- Run shows the results of the last three statements in this file.
-- Use it to look into the data while you hunt.
SELECT * FROM orders;
SELECT * FROM order_lines;
SELECT * FROM refunds;
`;

const monthlyBuggy = `-- Each month: how many orders, what they took, and how many items were sold.
SELECT substr(o.placed_on, 1, 7) AS month,
       COUNT(*) AS orders,
       SUM(o.total) AS takings,
       SUM(l.qty) AS items
FROM orders AS o
JOIN order_lines AS l ON l.order_id = o.id
WHERE l.product_id IS NOT NULL
GROUP BY month
ORDER BY month;
`;

const monthlyFixed = `-- Each month: how many orders, what they took, and how many items were sold.
-- Lines are added up per order first, so each order is one row before the join.
WITH items_per_order AS (
  SELECT order_id, SUM(qty) AS items
  FROM order_lines
  WHERE product_id IS NOT NULL
  GROUP BY order_id
)
SELECT substr(o.placed_on, 1, 7) AS month,
       COUNT(*) AS orders,
       SUM(o.total) AS takings,
       COALESCE(SUM(i.items), 0) AS items
FROM orders AS o
LEFT JOIN items_per_order AS i ON i.order_id = o.id
GROUP BY month
ORDER BY month;
`;

const unsoldBuggy = `-- Products that nobody bought in March 2026.
SELECT name
FROM products
WHERE id NOT IN (
  SELECT l.product_id
  FROM order_lines AS l
  JOIN orders AS o ON o.id = l.order_id
  WHERE o.placed_on >= '2026-03-01' AND o.placed_on < '2026-04-01'
)
ORDER BY name;
`;

const unsoldFixed = `-- Products that nobody bought in March 2026.
SELECT name
FROM products
WHERE id NOT IN (
  SELECT l.product_id
  FROM order_lines AS l
  JOIN orders AS o ON o.id = l.order_id
  WHERE o.placed_on >= '2026-03-01' AND o.placed_on < '2026-04-01'
    AND l.product_id IS NOT NULL  -- one NULL in the list makes NOT IN match nothing
)
ORDER BY name;
`;

const refundsBuggy = `-- Each month: takings, refunds, and the refunds as a percentage of takings.
WITH takings AS (
  SELECT substr(placed_on, 1, 7) AS month, SUM(total) AS takings
  FROM orders
  GROUP BY month
), refunded AS (
  SELECT substr(refunded_on, 1, 7) AS month, SUM(amount) AS refunded
  FROM refunds
  GROUP BY month
)
SELECT t.month,
       t.takings,
       COALESCE(r.refunded, 0) AS refunded,
       ROUND(COALESCE(r.refunded, 0) / t.takings * 100, 1) AS refund_pct
FROM takings AS t
LEFT JOIN refunded AS r ON r.month = t.month
ORDER BY t.month;
`;

const refundsFixed = `-- Each month: takings, refunds, and the refunds as a percentage of takings.
WITH takings AS (
  SELECT substr(placed_on, 1, 7) AS month, SUM(total) AS takings
  FROM orders
  GROUP BY month
), refunded AS (
  SELECT substr(refunded_on, 1, 7) AS month, SUM(amount) AS refunded
  FROM refunds
  GROUP BY month
)
SELECT t.month,
       t.takings,
       COALESCE(r.refunded, 0) AS refunded,
       -- 100.0 makes the sum a real number before dividing, so nothing is cut off
       ROUND(100.0 * COALESCE(r.refunded, 0) / t.takings, 1) AS refund_pct
FROM takings AS t
LEFT JOIN refunded AS r ON r.month = t.month
ORDER BY t.month;
`;

export const lab: Lab = {
  id: "report-that-double-counts",
  title: "The report that double counts",
  kind: "bug",
  lang: "sql",
  level: "Intermediate",
  summary: "A bakery's monthly report overstates its takings, cannot find the cake nobody bought, and says no money was ever refunded. Three queries, three classic SQL mistakes.",
  about: `A small bakery takes orders online for bread, pastries and cakes, some delivered and some collected. At the start of each month its owner runs three queries: a summary of the month, a list of products that did not sell, and the refund rate. Each query runs without an error. Each one is wrong.

The three mistakes are among the most common in SQL, because each looks reasonable until the data has the shape that breaks it: a join that repeats rows, a \`NULL\` inside \`NOT IN\`, and whole numbers divided as whole numbers. You will find each one by reading the owner's report, looking at the data, and fixing one query.

It draws on *Systems at Scale*, chapter 3, Choosing Where Data Lives: relational tables, keys, and the queries that join them.`,
  chapters: ["systems-at-scale/03-choosing-where-data-lives"],
  setup,
  steps: [
    {
      id: "three-queries",
      title: "Three queries, three reports",
      body: `\`tables.sql\` describes the four tables. One detail matters for everything here: an order has **one row in \`order_lines\` per product**, plus one more for delivery if it was delivered, and that delivery line has \`product_id\` set to \`NULL\`. \`orders.total\` is what the customer paid for the whole order.

**Report 1, about \`monthly.sql\`.** "The report says March took £200.50 from 7 orders. The bank says £122.50, from 5 orders. The number of items looks right."

**Report 2, about \`unsold.sql\`.** "This should list what nobody bought in March. It is empty, but nobody bought a single lemon drizzle cake all month; we gave the last ones to the food bank."

**Report 3, about \`refunds.sql\`.** "The refund percentage has said 0.0 every month since we started. In February alone we refunded a £45 celebration cake."

Each report is one bug in one file. Keep the columns as they are and change only what is wrong. **Run** shows \`try.sql\`: look at the rows a query joins before deciding what it does.`,
      files: { "monthly.sql": monthlyBuggy, "unsold.sql": unsoldBuggy, "refunds.sql": refundsBuggy, "try.sql": tryIt, "tables.sql": tables },
      readOnly: ["tables.sql"],
      main: "try.sql",
      tasks: [
        {
          id: "fan-out",
          title: "Report 1: takings counted more than once",
          body: "Joining `orders` to `order_lines` gives one row per **line**, not per order. An order with two products appears twice, so `COUNT(*)` counts it twice and `SUM(o.total)` adds its total twice. Fix `monthly.sql` so each order counts once, while `items` still adds up the quantity of every product line.",
          hints: [
            "Run `SELECT o.id, o.total, l.qty FROM orders AS o JOIN order_lines AS l ON l.order_id = o.id` in `try.sql` and look at order 10.",
            "Add up the lines per order first, in a `WITH items_per_order AS (SELECT order_id, SUM(qty) AS items ... GROUP BY order_id)` query; then each order joins to exactly one row.",
            "Keep the delivery lines out of `items`: they are not things the bakery made.",
          ],
          tests: [
            {
              id: "rows",
              name: "each month's orders and takings count every order once; items unchanged",
              sql: { kind: "rows", file: "monthly.sql", columns: ["month", "orders", "takings", "items"], ordered: true, rows: [["2026-01", 4, 8875, 7], ["2026-02", 5, 15775, 11], ["2026-03", 5, 12250, 17]] },
            },
          ],
        },
        {
          id: "not-in-null",
          title: "Report 2: the empty list",
          body: "`x NOT IN (list)` is true only if `x` is different from **every** value in the list. Compared with `NULL`, the answer is not true or false but unknown, so a single `NULL` in the list makes `NOT IN` true for nothing at all. March's orders include delivery lines, whose `product_id` is `NULL`. Fix `unsold.sql` so it lists the products nobody bought in March.",
          hints: [
            "Run the inner `SELECT` on its own in `try.sql`. Is there a `NULL` among the ids?",
            "Either keep `NULL` out of the list with `AND l.product_id IS NOT NULL`, or rewrite the test as `NOT EXISTS (...)`, which does not have this trap.",
          ],
          tests: [
            {
              id: "rows",
              name: "the two products nobody bought in March",
              sql: { kind: "rows", file: "unsold.sql", ordered: true, rows: [["Lemon drizzle cake"], ["Seeded rye"]] },
            },
          ],
        },
        {
          id: "integer-division",
          title: "Report 3: always 0.0",
          body: "Both `refunded` and `takings` are whole numbers of pence, and SQLite divides two whole numbers as whole numbers, throwing away the remainder: `4500 / 15775` is `0`, and `0 * 100` is still `0`. Fix `refunds.sql` so `refund_pct` is the refunds as a percentage of takings, rounded to one decimal place.",
          hints: [
            "Try `SELECT 4500 / 15775, 4500.0 / 15775` in `try.sql`.",
            "Make the top of the division a real number before dividing: `100.0 * refunded / takings`.",
          ],
          tests: [
            {
              id: "rows",
              name: "refund percentages to one decimal place",
              sql: { kind: "rows", file: "refunds.sql", columns: ["month", "takings", "refunded", "refund_pct"], ordered: true, rows: [["2026-01", 8875, 900, 10.1], ["2026-02", 15775, 4500, 28.5], ["2026-03", 12250, 350, 2.9]] },
            },
          ],
        },
      ],
      solution: { "monthly.sql": monthlyFixed, "unsold.sql": unsoldFixed, "refunds.sql": refundsFixed },
    },
  ],
};
