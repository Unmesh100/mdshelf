# 01. Asking Better Questions

A system design starts as a sentence that is far too short. "Build a photo app" could mean a weekend project or a thousand-person company. The first job is to find out which one it is.

## Three kinds of question

**What must it do?** Ask for the few actions that make the product worth having. Three is a good number. Everything else can be listed and set aside.

**How well must it do it?** Speed, availability and accuracy all cost money. Ask which one people would notice first if it slipped.

**What can we not change?** Budgets, laws, existing databases and team size shape a design more than any technology does.

## Turn adjectives into numbers

"Fast" and "reliable" cannot be tested. Push for a number, or offer one and see if anybody objects.

| Vague | Testable |
| --- | --- |
| Search should be fast | 95 of 100 searches return within 300 ms |
| It must not lose data | A confirmed upload survives the loss of any one data centre |
| It should always be up | At most 45 minutes of downtime in a month |
| Updates appear quickly | A change is visible to others within 5 seconds |

Notice the wording of the first row. An average hides the people who waited ten seconds, so describe the slow end as well.

## Look for the awkward requirement

Most of a design is routine. Usually one or two requirements make it hard, and they deserve most of your time. Some places to look:

- Many people want the same thing at the same moment.
- Two people can change the same thing at once.
- A mistake costs money or trust and cannot be undone.
- One user is a thousand times bigger than the rest.

If you cannot find an awkward requirement, a single server and a database may be the right answer. Say so.

## A short example

**Interviewer:** Design a service that lets neighbours lend tools to each other.
**Candidate:** Which matters more at launch: finding a tool nearby, or handling deposits and payments?
**Interviewer:** Finding tools. There are no payments yet.
**Candidate:** Roughly how many people, and are they in one city or many?
**Interviewer:** About 50,000 people in one city.
**Candidate:** Can two people request the same drill for the same day?
**Interviewer:** Yes, and only one of them should get it.

Six lines have removed payments, removed the need for many regions and uncovered the awkward requirement: two requests for one drill.

## Write down what you will not build

A list of exclusions is as useful as a list of features. It keeps the discussion on track and shows that you left things out on purpose.

## Try it

1. Write five questions for "design a service that sends birthday reminders". Which answer would change the design most?
2. Take an app you use every day and guess its most awkward requirement.
