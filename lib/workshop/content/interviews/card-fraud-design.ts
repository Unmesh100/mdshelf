import type { Interview } from "../../types";

export const interview: Interview = {
  id: "card-fraud-design",
  title: "System design: spot a stolen card at the till",
  kind: "design",
  level: "Senior",
  minutes: 50,
  summary: "Score every card payment in a tenth of a second: put a price on both mistakes, learn from late and missing labels, keep facts fresh, and bring in a new model safely.",
  brief: `A payment company handles 40 million card payments a day, 2,000 a second at the peak. About 1 in 1,000 is made with a stolen card or stolen details. You are asked to design the system that looks at each payment and decides, before the till says "approved", whether to let it through.

You will go through five parts. Write each answer the way you would say it at the whiteboard: the decision first, then the reason. Do the sums where there are sums to do. You can sketch the design on the Board in another tab as you go.

The debrief shows a model answer for each part and a rubric to score yourself.`,
  chapters: ["learning-systems/01-is-it-a-learning-problem", "learning-systems/05-measuring-what-matters", "learning-systems/06-serving-predictions", "learning-systems/07-watching-for-drift"],
  board: "a-payment-in-a-blink",
  beats: [
    {
      id: "frame",
      title: "What are we deciding?",
      minutes: 10,
      prompt: `What exactly should the model predict, and what should happen with its answer?

The interviewer gives you two prices. A fraudulent payment that goes through costs 80 euros on average. An honest payment that is refused costs 4 euros: the lost fee, and some customers who do not come back. From which probability of fraud should you refuse?`,
      rubric: [
        "Has the model predict a probability of fraud, and keeps the decision (approve, refuse, send to a person) outside the model.",
        "Compares the two expected costs and finds a limit near 5%, not 50%.",
        "Works out what is at stake: 40,000 frauds a day at 80 euros, or 3.2 million euros a day.",
        "Points out that the limit depends on the amount of the payment.",
        "Starts from what exists today, such as simple rules, as the baseline to beat.",
      ],
      model: `The model predicts **the probability that this payment is fraud**. What to do with that number is a separate decision, because prices and policy change more often than models do.

Say the probability is $p$. Letting the payment through costs $80p$ on average. Refusing it costs $4(1-p)$. Refuse when the first is larger:

$$80p > 4(1-p) \\quad\\Rightarrow\\quad p > \\frac{4}{84} \\approx 4.8\\%$$

So we refuse payments that are 95% likely to be honest. That feels wrong and is right, because one mistake costs twenty times as much as the other. It only works if the probabilities are true ones, so calibration matters here.

- The limit moves with the amount. For a coffee, let it go. For a 2,000-euro phone, 80 is the wrong price to use.
- Between "surely fine" and "surely not" there is a middle: ask the customer for a second proof, or show the payment to a person. A reviewer can look at a few thousand cases a day, so only the most doubtful large ones go there.
- **At stake**: 40 million ÷ 1,000 = 40,000 frauds a day × 80 euros = 3.2 million euros a day.
- **Baseline**: the rules that run today. If the model cannot beat them at the same number of refusals, stop.`,
    },
    {
      id: "labels",
      title: "Where does the truth come from?",
      minutes: 10,
      prompt: `Customers can dispute a payment for up to 60 days. Payments that you refuse never happen, so nobody can dispute them. What does that do to your training data, and how do you deal with it?

Honest payments outnumber fraud a thousand to one. You decide to train on all of the fraud and 1 in 50 of the honest payments. What must you do to the model's answers afterwards?`,
      rubric: [
        "Sees that a recent payment without a dispute is not yet known to be honest, and waits or treats it as unfinished.",
        "Sees that refused payments have no outcome, so the model would only learn from what earlier models let through.",
        "Lets a small random share of payments that would be refused go through, keeps track of the chance, and says what it costs.",
        "Cuts training and test data by time, with a gap for the disputes still to come.",
        "Corrects the probabilities after leaving out honest payments, with the right formula or by calibrating on untouched data.",
      ],
      model: `**Late labels.** Today's payments all look honest. Train on payments that are at least 60 days old, and add the reviewers' verdicts, which arrive within hours, for the newest tricks. Never count "no dispute yet" as "honest".

**Missing labels.** Whatever we refuse, we learn nothing about. After a year, the model knows only the frauds that got past it. So let a small random share of would-be refusals through, say 1 in 200, for small amounts only, and write down that chance so that each such payment can be given the weight 200 in training. It costs real money, and it is the only honest way to find out how many good customers we turn away.

**The cut.** Train on January to June, leave the gap, test on September. A random cut would put payments from the same stolen card on both sides.

**Leaving out honest payments.** With 1 in 50 honest payments kept, the odds of fraud in the training data are 50 times too high, so the model's answer $p'$ must be brought back:

$$p = \\frac{p'}{p' + 50\\,(1 - p')}$$

An answer of 0.5 really means $1/51 \\approx 2\\%$, which is under our limit. Forget this step and we would refuse a crowd of honest people. Check it with a calibration table on data where nothing was left out.`,
    },
    {
      id: "facts",
      title: "A tenth of a second",
      minutes: 12,
      prompt: `The till waits at most 100 milliseconds for your answer. The most useful facts are counts, such as "payments with this card in the last ten minutes" and "average amount in this shop". Where do they come from, and how do you make sure the model sees the same kind of fact in training and at the till?`,
      rubric: [
        "Keeps running counts up to date from the stream of payments, so the till reads them and does not compute them.",
        "Splits the 100 milliseconds between network, reading facts and scoring, and gives reading a time limit of its own.",
        "Reads all facts in one or two grouped requests rather than one at a time.",
        "Trains on facts as they stood at the moment of each payment, by logging what was served or by a join in time.",
        "Says what happens when a fact is missing or the model is late: a default and simple rules, and the payment goes on.",
      ],
      model: `Every payment is published as an event. A worker keeps the **running counts** (per card, per shop, per device, over 10 minutes, a day, 30 days) and writes them to a feature store in memory. At the till we only read.

A budget for the 100 ms:

| Step | Time |
|---|---|
| Network there and back | 20 ms |
| Reading about 60 facts, in two grouped reads | 15 ms |
| Scoring with a tree model | 5 ms |
| Rules and writing the log | 10 ms |
| Room for bad moments | 50 ms |

At 2,000 payments a second that is 4,000 grouped reads a second, which one good machine could serve. We run three for safety.

**The same facts twice.** The commonest silent fault is a count that is worked out one way in training and another way live. Two guards: one piece of code defines each fact for both, and we **log the facts exactly as they were served** and train on that log. For a new fact with no log yet, rebuild it from the events as of each payment's own moment. Today's value of "payments with this card" would include the fraud that came next.

**When something is slow.** Reads stop after 20 ms and missing facts get a marked default, which the model has also seen in training. If the model itself does not answer in time, a handful of rules decides: refuse a very large amount from a new device, let the rest through. A payment company that stops taking payments has a bigger problem than fraud.`,
    },
    {
      id: "measure",
      title: "Is it any good?",
      minutes: 8,
      prompt: `A teammate says the model is 99.9% accurate. What do you say?

On last month's test data, at the limit you chose, the model refuses 80,000 payments a day and 28,000 of them are fraud. How good is that, in counts and in money?`,
      rubric: [
        "Says that a model that never refuses anything is also 99.9% accurate.",
        "Works out the share of fraud caught, 28,000 of 40,000 or 70%, and the share of refusals that are right, 28,000 of 80,000 or 35%.",
        "Works out that 52,000 honest payments are refused, about 0.13% of all honest ones.",
        "Puts it in money: about 2.24 million euros saved and 0.21 million lost each day.",
        "Compares with the present rules at the same number of refusals, and looks at groups such as countries or new customers.",
      ],
      model: `With 1 fraud in 1,000 payments, a model that approves everything is 99.9% accurate as well. The number says nothing.

At our limit:

- **Caught**: 28,000 of 40,000 frauds = 70%.
- **Refusals that are right**: 28,000 of 80,000 = 35%. Two in three refused customers did nothing wrong.
- **Honest people refused**: 52,000 of 39.96 million = 0.13%.
- **Money**: 28,000 × 80 = 2.24 million euros saved; 52,000 × 4 = 0.21 million lost. About 2 million a day to the good.

35% sounds poor, but our prices say that it is fine as long as it stays above 5% for the most doubtful payment we refuse.

Then ask the harder questions. How do today's rules do with the same 80,000 refusals? Are the 52,000 spread evenly, or do travellers, new customers or people from one country carry most of them? Take the test month's payments grouped by card, so that one stolen card with 40 payments does not count as 40 separate successes.`,
    },
    {
      id: "live",
      title: "Going live, and the day after",
      minutes: 10,
      prompt: `How do you bring a new model into use? And what do you do when, on a Tuesday evening, a gang finds a trick that your model has never seen?`,
      rubric: [
        "Scores live payments in silence first, and compares answers, facts and speed with the present model.",
        "Moves on in steps, by card and not by payment, with a way back that takes minutes.",
        "Does not wait 60 days for warnings: watches the scores, the share refused, reviewers' verdicts and each fact.",
        "Can add a rule by hand within minutes, and gives rules an owner and an end date.",
        "Trains often, because the other side changes on purpose, and can tell a refused customer the reason.",
      ],
      model: `**In silence.** The new model scores every live payment for two weeks and decides nothing. We compare its scores with the present model's, check that the facts it got match those of training, and see that it stays inside its 5 ms. Payments where the two disagree go to reviewers, which gives us labels where they matter most.

**In steps.** Then it decides for 1% of cards, 10%, half, all. By card, so that no customer is treated two ways. Going back is a switch in the registry and takes a minute.

**The day after.** Disputes come in weeks later, so we watch what moves early: the distribution of scores, the share refused per hour and per country, how often reviewers agree, and how each fact is spread compared with training.

**Tuesday evening.** A model needs data, and there is none yet. So the first answer is a **rule**, written by an analyst and live within minutes: "gift cards, over 200 euros, device first seen today: ask for a second proof". Each rule has an owner and an end date, or in a year nobody dares to touch the 400 of them. The verdicts it produces are tomorrow's training data. We train weekly, because the other side reads our behaviour and changes on purpose. That is the difference between fraud and, say, the weather.

A refused customer should be able to hear why, and to have a person look at it. That is decent, and in many countries it is the law.`,
    },
  ],
};
