import type { Interview } from "../../types";

const code = `import pandas as pd
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

torch.manual_seed(7)
rows = pd.read_csv("parcels.csv").sort_values("sent_at")

FEATURES = ["distance_km", "weight_kg", "depot_load", "doorstep_minutes"]
X = torch.tensor(rows[FEATURES].values, dtype=torch.float32)
y = torch.tensor(rows["late"].values, dtype=torch.float32)
X = (X - X.mean(0)) / X.std(0)

cut = int(0.8 * len(X))
train = DataLoader(TensorDataset(X[:cut], y[:cut]), batch_size=256, shuffle=True)
test = DataLoader(TensorDataset(X[cut:], y[cut:]), batch_size=256)

model = nn.Sequential(
    nn.Linear(4, 64), nn.ReLU(), nn.Dropout(0.3),
    nn.Linear(64, 1), nn.Sigmoid(),
)
loss_fn = nn.BCEWithLogitsLoss()
optimiser = torch.optim.AdamW(model.parameters(), lr=1e-3)


def accuracy(loader):
    right = 0
    with torch.no_grad():
        for xb, yb in loader:
            right += ((model(xb).squeeze(1) > 0.5) == yb).sum().item()
    return right / len(loader.dataset)


best = 0.0
for epoch in range(30):
    for xb, yb in train:
        loss = loss_fn(model(xb).squeeze(1), yb)
        loss.backward()
        optimiser.step()
    score = accuracy(test)
    if score > best:
        best = score
        torch.save(model.state_dict(), "late_parcels.pt")

print(f"test accuracy {best:.1%}")
`;

export const interview: Interview = {
  id: "training-script-review",
  title: "Code review: a model for late parcels",
  kind: "review",
  level: "Mid",
  minutes: 25,
  summary: "Review a short PyTorch training script that reports 96% accuracy. Find out why that number means so little, and leave the sound lines alone.",
  brief: `A colleague has trained a small network that warns customers when a parcel will be late. The pull request is one file, and it ends with a very good number.

You have twenty-five minutes. Comment on the lines that are wrong and say how serious each problem is. You are scored on the real issues your comments land on, weighted by how serious they are, and you lose a point for each line you flag that is actually fine.

Nothing here crashes. Every problem shows up later, as a model that is worse than its report says.`,
  chapters: ["learning-systems/03-features-without-leaks", "learning-systems/05-measuring-what-matters"],
  review: {
    file: "late_parcels/train.py",
    lang: "python",
    description: `**Predict late parcels**

Trains on last year's parcels and warns the customer **when the parcel is sent**. About 4% of parcels arrive late. \`depot_load\` is the number of parcels waiting at the depot at the moment of sending, and \`doorstep_minutes\` is how long the courier stood at the door.

Test accuracy is 96.1%, so I would like to ship this.`,
    code,
    issues: [
      {
        id: "future-feature",
        lines: [9],
        severity: "high",
        title: "A feature from after the event",
        explain: "The warning goes out when the parcel is sent, and nobody has stood at a door yet. In last year's file doorstep_minutes is filled in. At the moment it is needed it does not exist, so the model has learned to lean on something it will never have.",
      },
      {
        id: "scaled-with-test",
        lines: [12],
        severity: "medium",
        title: "Mean and spread taken from all rows, and then forgotten",
        explain: "The test rows help to decide the scaling, so they are no longer unseen. Work out the mean and the spread on the training rows only. They also have to be saved with the model: without them nobody can prepare a new parcel the same way.",
      },
      {
        id: "sigmoid-twice",
        lines: [20, 22],
        severity: "high",
        title: "Sigmoid applied twice",
        explain: "BCEWithLogitsLoss applies a sigmoid itself and expects raw scores. Here it gets numbers between 0 and 1, and the second sigmoid turns those into 0.5 to 0.73. The loss can never see a parcel as less than 50% likely to be late, so training pushes against a wall. Drop nn.Sigmoid() and compare the raw score with 0.",
      },
      {
        id: "no-zero-grad",
        lines: [38, 39],
        severity: "high",
        title: "Gradients are never cleared",
        explain: "backward() adds to the gradients that are already there. Without optimiser.zero_grad() every step uses the sum of all batches so far, so old batches keep steering long after they are out of date.",
      },
      {
        id: "still-training-mode",
        lines: [26, 28, 29, 30],
        severity: "medium",
        title: "Measured with dropout still on",
        explain: "torch.no_grad() stops the bookkeeping for gradients. It does not switch dropout off. Without model.eval() three in ten hidden values are dropped at random while the score is taken, so it is usually too low and changes from run to run. Call model.train() again before the next epoch.",
      },
      {
        id: "picked-on-test",
        lines: [40, 41, 42],
        severity: "high",
        title: "The test set picks the winner, and then grades it",
        explain: "The best of thirty looks at the test set is reported as the test score. Part of what makes it the best is luck. Choose the epoch on a validation part, cut from the later training rows, and touch the test rows once.",
      },
      {
        id: "accuracy-of-nothing",
        lines: [31, 45],
        severity: "high",
        title: "96% is what you get for always saying “on time”",
        explain: "Only 4% of parcels are late, so a model that never warns anybody scores 96%. Report how many late parcels are caught and how many warnings are right, next to that simple baseline.",
      },
    ],
    herrings: [
      { lines: [14], explain: "Cutting by position is right here, because the rows were sorted by the time of sending. The model learns from the past and is tested on what came later." },
      { lines: [15], explain: "Shuffling the training batches is fine. The cut by time has already been made, so no later row can slip in among them." },
      { lines: [37], explain: "squeeze(1) turns (batch, 1) into (batch,) to match the labels. Without it the loss would refuse the shapes." },
      { lines: [6], explain: "A fixed seed makes a run easier to repeat. It is good practice, though it does not make one run's score any more certain." },
    ],
  },
};
