---
title: Gradients by Themselves
order: 1
level: Intermediate
summary: Write the engine that sits under every deep learning library, then train a network with it.
reads: learning-systems/04-from-baseline-to-model, generative-systems/01-one-token-at-a-time
---
When you train a network with one of the big libraries, you write the forward pass and call `backward()`. The gradients appear. It looks like magic, and it is about a hundred lines of code.

You will write those lines. An array that remembers how it was made can work out, on its own, how much each of its ingredients is to blame for the result. Once you have that, a new kind of layer costs you one line for the way forward and one for the way back.

In the last step you use your engine to teach a small network to tell two spirals apart, which no straight line can do.

You need to know the chain rule by sight. If it is a while ago, take the lesson [Blame Flows Back](/bench/lessons/blame-flows-back/) first.

# remember: Numbers That Remember
A `Tensor` holds an array in `data`. When you add or multiply two tensors, the result notes two more things: which tensors it was **made from**, and a small function, `pass_back`, that hands its blame on to them.

The blame of a tensor sits in `grad`: how much the final result would change if you nudged each number a little.

- For `c = a + b`, a nudge to `a` moves `c` by the same amount. So `a.grad` grows by `c.grad`, and so does `b.grad`.
- For `c = a * b`, a nudge to `a` moves `c` by `b` times as much. So `a.grad` grows by `b.data * c.grad`.

Note the word *grows*. If a tensor is used twice, it collects blame from both places, so always use `+=`.

`backward()` starts at the end, where the blame is 1, and walks back. A tensor may pass on its blame only when it has received all of it, so the order matters: every tensor comes before the ones it was made from.

## File tensor.py
```python
import numpy as np


class Tensor:
    """An array that remembers how it was made, so that blame can flow back."""

    def __init__(self, data, made_from=()):
        self.data = np.asarray(data, dtype=float)
        self.grad = np.zeros_like(self.data)
        self.made_from = made_from
        self.pass_back = lambda: None

    def __add__(self, other):
        out = Tensor(self.data + other.data, (self, other))
        # out.pass_back should hand out.grad on to self.grad and other.grad.
        return out

    def __mul__(self, other):
        out = Tensor(self.data * other.data, (self, other))
        return out

    def backward(self):
        """Work out the grad of every tensor that this one was made from."""
        self.grad = np.ones_like(self.data)
```

## Run demo.py
```python
from tensor import Tensor

price = Tensor(4.0)
count = Tensor(3.0)
tip = Tensor(2.0)

total = price * count + tip
total.backward()

print("total", total.data)
print("one more per item adds ", price.grad)
print("one more item adds     ", count.grad)
print("one more in tips adds  ", tip.grad)
```

## Solution tensor.py
```python
import numpy as np


class Tensor:
    """An array that remembers how it was made, so that blame can flow back."""

    def __init__(self, data, made_from=()):
        self.data = np.asarray(data, dtype=float)
        self.grad = np.zeros_like(self.data)
        self.made_from = made_from
        self.pass_back = lambda: None

    def __add__(self, other):
        out = Tensor(self.data + other.data, (self, other))

        def pass_back():
            self.grad += out.grad
            other.grad += out.grad

        out.pass_back = pass_back
        return out

    def __mul__(self, other):
        out = Tensor(self.data * other.data, (self, other))

        def pass_back():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad

        out.pass_back = pass_back
        return out

    def backward(self):
        """Work out the grad of every tensor that this one was made from."""
        order, seen, stack = [], set(), [(self, False)]
        while stack:
            t, ready = stack.pop()
            if ready:
                order.append(t)
            elif id(t) not in seen:
                seen.add(id(t))
                stack.append((t, True))
                stack.extend((m, False) for m in t.made_from)
        for t in order:
            t.grad = np.zeros_like(t.data)
        self.grad = np.ones_like(self.data)
        for t in reversed(order):
            t.pass_back()
```

## Task two-rules: Two rules for the way back
Give the results of `+` and `*` a `pass_back` of their own. Then let `backward()` call it on every tensor, starting from the end.

### Check A sum and a product
```python
from tensor import Tensor
a, b, c = Tensor([1.0, 2.0]), Tensor([3.0, -1.0]), Tensor([0.5, 0.5])
out = a * b + c
out.backward()
assert a.grad.tolist() == [3.0, -1.0], f"a.grad is {a.grad}, but should be b, [3, -1]"
assert b.grad.tolist() == [1.0, 2.0], f"b.grad is {b.grad}, but should be a, [1, 2]"
assert c.grad.tolist() == [1.0, 1.0], f"c.grad is {c.grad}, but should be [1, 1]"
```

### Check A tensor used twice collects both shares
```python
from tensor import Tensor
a = Tensor(3.0)
(a * a + a).backward()
assert float(a.grad) == 7.0, f"for a*a + a at a = 3 the grad is 2*3 + 1 = 7, not {float(a.grad)}. Are you using += ?"
```

### Hints
- Inside `__add__`, define a function `pass_back()` that changes `self.grad` and `other.grad`, and then set `out.pass_back = pass_back`.
- `out.grad` is read when `pass_back` runs, not when you define it, so it is fine that it is still zero while you go forward.

## Task right-order: The right order
Make `backward()` visit every tensor after everything that uses it, and make it work for a chain of thousands.

### Check A diamond
```python
from tensor import Tensor
a = Tensor(2.0)
b = a * a          # 4
c = b + a          # 6
out = c * b        # (a² + a)·a² = a⁴ + a³
out.backward()
assert float(a.grad) == 44.0, f"4a³ + 3a² at a = 2 is 44, not {float(a.grad)}. b was probably visited before it had all its blame"
```

### Check Two thousand steps deep
```python
from tensor import Tensor
x = Tensor(1.0)
chain = [x]
for _ in range(2000):
    chain.append(chain[-1] + x)
chain[-1].backward()
assert float(x.grad) == 2001.0, f"x is used 2,001 times, but its grad is {float(x.grad)}"
```

### Check Calling backward again starts afresh
```python
from tensor import Tensor
a = Tensor(3.0)
out = a * a
out.backward()
out.backward()
assert float(a.grad) == 6.0, f"after a second backward() the grad should still be 6, not {float(a.grad)}"
```

### Hints
- List the tensors so that each one comes after all it was made from. Go through that list backwards.
- A function that calls itself is the short way to make that list, but Python stops it at a depth of 1,000. Keep your own stack instead.
- Push each tensor twice: once to look at what it was made from, and once, underneath, to add it to the list when those are done.

# shapes: Arrays of Any Shape
NumPy stretches arrays to fit each other. You can add one row of 3 numbers to a table of 5 × 3, and the row is used five times.

On the way back, that needs care. The blame arrives with the shape of the *result*, 5 × 3, but the row has only 3 numbers. It was used five times, so it collects blame five times: **add up** along every direction that was stretched.

You also need the matrix product. If `C = A @ B`, then

$$\text{grad}_A \mathrel{+}= \text{grad}_C\, B^\top \qquad \text{grad}_B \mathrel{+}= A^\top \text{grad}_C$$

You can read this off the shapes. There is only one way to multiply them that fits.

## File tensor.py
```python
import numpy as np


def fit(grad, shape):
    """Add up grad along the directions that were stretched, until it has the given shape."""
    return np.zeros(shape)


def as_tensor(x):
    return x if isinstance(x, Tensor) else Tensor(x)


class Tensor:
    """An array that remembers how it was made, so that blame can flow back."""

    def __init__(self, data, made_from=()):
        self.data = np.asarray(data, dtype=float)
        self.grad = np.zeros_like(self.data)
        self.made_from = made_from
        self.pass_back = lambda: None

    @property
    def shape(self):
        return self.data.shape

    def __add__(self, other):
        other = as_tensor(other)
        out = Tensor(self.data + other.data, (self, other))

        def pass_back():
            self.grad += fit(out.grad, self.shape)
            other.grad += fit(out.grad, other.shape)

        out.pass_back = pass_back
        return out

    def __mul__(self, other):
        other = as_tensor(other)
        out = Tensor(self.data * other.data, (self, other))

        def pass_back():
            self.grad += fit(other.data * out.grad, self.shape)
            other.grad += fit(self.data * out.grad, other.shape)

        out.pass_back = pass_back
        return out

    __radd__ = __add__
    __rmul__ = __mul__

    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + -as_tensor(other)

    def __matmul__(self, other):
        out = Tensor(self.data @ other.data, (self, other))
        return out

    def sum(self, axis=None):
        out = Tensor(self.data.sum(axis=axis), (self,))
        return out

    def mean(self, axis=None):
        """The average, made from sum and a multiplication."""
        return self

    def backward(self):
        """Work out the grad of every tensor that this one was made from."""
        order, seen, stack = [], set(), [(self, False)]
        while stack:
            t, ready = stack.pop()
            if ready:
                order.append(t)
            elif id(t) not in seen:
                seen.add(id(t))
                stack.append((t, True))
                stack.extend((m, False) for m in t.made_from)
        for t in order:
            t.grad = np.zeros_like(t.data)
        self.grad = np.ones_like(self.data)
        for t in reversed(order):
            t.pass_back()
```

## Run demo.py
```python
import numpy as np
from tensor import Tensor

table = Tensor(np.arange(15.0).reshape(5, 3))
row = Tensor([10.0, 20.0, 30.0])

out = (table + row).sum()
out.backward()
print("the row was used five times, so its grad is", row.grad)

weights = Tensor(np.ones((3, 2)))
out = (table @ weights).mean()
out.backward()
print("grad of the weights:")
print(weights.grad)
```

## Solution tensor.py
```python
import numpy as np


def fit(grad, shape):
    """Add up grad along the directions that were stretched, until it has the given shape."""
    while grad.ndim > len(shape):
        grad = grad.sum(axis=0)
    for axis, size in enumerate(shape):
        if size == 1 and grad.shape[axis] != 1:
            grad = grad.sum(axis=axis, keepdims=True)
    return grad


def as_tensor(x):
    return x if isinstance(x, Tensor) else Tensor(x)


class Tensor:
    """An array that remembers how it was made, so that blame can flow back."""

    def __init__(self, data, made_from=()):
        self.data = np.asarray(data, dtype=float)
        self.grad = np.zeros_like(self.data)
        self.made_from = made_from
        self.pass_back = lambda: None

    @property
    def shape(self):
        return self.data.shape

    def __add__(self, other):
        other = as_tensor(other)
        out = Tensor(self.data + other.data, (self, other))

        def pass_back():
            self.grad += fit(out.grad, self.shape)
            other.grad += fit(out.grad, other.shape)

        out.pass_back = pass_back
        return out

    def __mul__(self, other):
        other = as_tensor(other)
        out = Tensor(self.data * other.data, (self, other))

        def pass_back():
            self.grad += fit(other.data * out.grad, self.shape)
            other.grad += fit(self.data * out.grad, other.shape)

        out.pass_back = pass_back
        return out

    __radd__ = __add__
    __rmul__ = __mul__

    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + -as_tensor(other)

    def __matmul__(self, other):
        out = Tensor(self.data @ other.data, (self, other))

        def pass_back():
            self.grad += out.grad @ other.data.T
            other.grad += self.data.T @ out.grad

        out.pass_back = pass_back
        return out

    def sum(self, axis=None):
        out = Tensor(self.data.sum(axis=axis), (self,))

        def pass_back():
            grad = out.grad if axis is None else np.expand_dims(out.grad, axis)
            self.grad += np.broadcast_to(grad, self.shape)

        out.pass_back = pass_back
        return out

    def mean(self, axis=None):
        """The average, made from sum and a multiplication."""
        total = self.sum(axis)
        return total * (total.data.size / self.data.size)

    def backward(self):
        """Work out the grad of every tensor that this one was made from."""
        order, seen, stack = [], set(), [(self, False)]
        while stack:
            t, ready = stack.pop()
            if ready:
                order.append(t)
            elif id(t) not in seen:
                seen.add(id(t))
                stack.append((t, True))
                stack.extend((m, False) for m in t.made_from)
        for t in order:
            t.grad = np.zeros_like(t.data)
        self.grad = np.ones_like(self.data)
        for t in reversed(order):
            t.pass_back()
```

## Task stretched: Undo the stretching
Write `fit(grad, shape)`. It adds up `grad` along the directions that NumPy stretched, so that the result has exactly the given `shape`. There are two cases: whole dimensions that were added in front, and dimensions of size 1.

### Check A row, a column and a single number
```python
import numpy as np
from tensor import fit
g = np.arange(12.0).reshape(3, 4)
assert fit(g, (3, 4)).tolist() == g.tolist(), "with the same shape, nothing should change"
assert fit(g, (4,)).tolist() == g.sum(0).tolist(), "a row of 4 was used 3 times"
assert fit(g, (3, 1)).tolist() == g.sum(1, keepdims=True).tolist(), "a column (3, 1) was used 4 times, and keeps its shape"
assert np.shape(fit(g, ())) == () and float(fit(g, ())) == 66.0, "a single number was used 12 times"
assert fit(np.ones((2, 3, 4)), (3, 1)).tolist() == [[8.0], [8.0], [8.0]], "both cases can happen at once"
```

### Check A bias added to a table
```python
import numpy as np
from tensor import Tensor
x, b = Tensor(np.ones((5, 3))), Tensor(np.zeros(3))
((x + b) * 2.0).backward()
assert b.grad.shape == (3,) and b.grad.tolist() == [10.0, 10.0, 10.0], f"b.grad is {b.grad}"
```

### Hints
- While `grad` has more dimensions than `shape`, add up along axis 0.
- Then go through `shape`. Where it says 1 and `grad` has more, add up along that axis with `keepdims=True`.

## Task products: Products, sums and averages
Give `@` and `sum` their way back, and build `mean` from parts you already have.

### Check The matrix product
```python
import numpy as np
from tensor import Tensor
r = np.random.default_rng(1)
A, B, w = Tensor(r.normal(size=(4, 3))), Tensor(r.normal(size=(3, 2))), r.normal(size=(4, 2))
((A @ B) * w).sum().backward()
assert np.allclose(A.grad, w @ B.data.T), "the grad of A should be grad_C @ B.T"
assert np.allclose(B.grad, A.data.T @ w), "the grad of B should be A.T @ grad_C"
```

### Check Sums along an axis
```python
import numpy as np
from tensor import Tensor
x = Tensor(np.arange(6.0).reshape(2, 3))
s = x.sum(axis=1)
assert s.data.tolist() == [3.0, 12.0]
(s * np.array([1.0, 10.0])).sum().backward()
assert x.grad.tolist() == [[1, 1, 1], [10, 10, 10]], f"each number gets the blame of its own row, not {x.grad.tolist()}"
```

### Check The mean, whole and by column
```python
import numpy as np
from tensor import Tensor
x = Tensor(np.arange(6.0).reshape(2, 3))
m = x.mean()
assert float(m.data) == 2.5, f"the mean is 2.5, not {m.data}"
m.backward()
assert np.allclose(x.grad, 1 / 6)
c = x.mean(axis=0)
assert c.data.tolist() == [1.5, 2.5, 3.5]
c.backward()
assert np.allclose(x.grad, 0.5)
```

### Hints
- For `sum`, each number of the input gets the blame of the sum it went into. `np.expand_dims(out.grad, axis)` puts the missing axis back, and `np.broadcast_to` stretches it.
- The mean is the sum divided by how many numbers went into each result. That is `self.data.size / total.data.size`.

# bends: Bends and a Loss
Stack ten matrix products and you still have one matrix product. A network needs something that is not straight between its layers.

- **ReLU** keeps positive numbers and turns negative ones into 0. Blame passes only where the number was positive.
- **tanh** squeezes everything between −1 and 1. Its slope is $1 - \tanh^2$.

And it needs a **loss**. For picking one of several classes, take the softmax of the scores, and then the average surprise at the right answers. Doing both in one operation is safer, because $\log(\text{softmax})$ in two steps can run into $\log 0$. It also has a lovely way back:

$$\text{grad}_\text{scores} = \frac{\text{probabilities} - \text{one-hot labels}}{n}$$

How do you know that your gradients are right? **Nudge and look.** Change one number by a tiny step in both directions, see how much the result moves, and compare. It is far too slow for training and perfect for testing.

## Given base.py
```python
import numpy as np


def fit(grad, shape):
    """Add up grad along the directions that were stretched, until it has the given shape."""
    while grad.ndim > len(shape):
        grad = grad.sum(axis=0)
    for axis, size in enumerate(shape):
        if size == 1 and grad.shape[axis] != 1:
            grad = grad.sum(axis=axis, keepdims=True)
    return grad


def as_tensor(x):
    return x if isinstance(x, Tensor) else Tensor(x)


class Tensor:
    """The tensor from the last two steps."""

    def __init__(self, data, made_from=()):
        self.data = np.asarray(data, dtype=float)
        self.grad = np.zeros_like(self.data)
        self.made_from = made_from
        self.pass_back = lambda: None

    @property
    def shape(self):
        return self.data.shape

    def __add__(self, other):
        other = as_tensor(other)
        out = Tensor(self.data + other.data, (self, other))

        def pass_back():
            self.grad += fit(out.grad, self.shape)
            other.grad += fit(out.grad, other.shape)

        out.pass_back = pass_back
        return out

    def __mul__(self, other):
        other = as_tensor(other)
        out = Tensor(self.data * other.data, (self, other))

        def pass_back():
            self.grad += fit(other.data * out.grad, self.shape)
            other.grad += fit(self.data * out.grad, other.shape)

        out.pass_back = pass_back
        return out

    __radd__ = __add__
    __rmul__ = __mul__

    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + -as_tensor(other)

    def __matmul__(self, other):
        out = Tensor(self.data @ other.data, (self, other))

        def pass_back():
            self.grad += out.grad @ other.data.T
            other.grad += self.data.T @ out.grad

        out.pass_back = pass_back
        return out

    def sum(self, axis=None):
        out = Tensor(self.data.sum(axis=axis), (self,))

        def pass_back():
            grad = out.grad if axis is None else np.expand_dims(out.grad, axis)
            self.grad += np.broadcast_to(grad, self.shape)

        out.pass_back = pass_back
        return out

    def mean(self, axis=None):
        total = self.sum(axis)
        return total * (total.data.size / self.data.size)

    def backward(self):
        order, seen, stack = [], set(), [(self, False)]
        while stack:
            t, ready = stack.pop()
            if ready:
                order.append(t)
            elif id(t) not in seen:
                seen.add(id(t))
                stack.append((t, True))
                stack.extend((m, False) for m in t.made_from)
        for t in order:
            t.grad = np.zeros_like(t.data)
        self.grad = np.ones_like(self.data)
        for t in reversed(order):
            t.pass_back()
```

## File ops.py
```python
import numpy as np
from base import Tensor


def relu(x):
    """Keep what is above zero."""
    out = Tensor(np.maximum(0, x.data), (x,))
    return out


def tanh(x):
    """Squeeze everything between -1 and 1."""
    out = Tensor(np.tanh(x.data), (x,))
    return out


def cross_entropy(scores, labels):
    """The average surprise at the right answers. scores is (n, classes), labels holds n class numbers."""
    return Tensor(0.0, (scores,))


def largest_error(f, tensors, step=1e-5):
    """Compare the grads of f() with nudging. Returns the largest difference found.

    f takes no arguments and returns a tensor with a single number. It uses the given tensors."""
    return 0.0
```

## Run demo.py
```python
import numpy as np
from base import Tensor
from ops import cross_entropy, largest_error, relu, tanh

scores = Tensor([[2.0, 1.0, 0.1], [0.5, 2.5, 0.3]])
labels = np.array([0, 1])
loss = cross_entropy(scores, labels)
loss.backward()
print("loss", loss.data)
print("the right answers are pushed up, so their grads are negative:")
print(scores.grad.round(3))

r = np.random.default_rng(0)
x, w = r.normal(size=(6, 4)), Tensor(r.normal(size=(4, 3)))
y = r.integers(0, 3, 6)
print("largest error, relu:", largest_error(lambda: cross_entropy(relu(Tensor(x) @ w), y), [w]))
print("largest error, tanh:", largest_error(lambda: cross_entropy(tanh(Tensor(x) @ w), y), [w]))
```

## Solution ops.py
```python
import numpy as np
from base import Tensor


def relu(x):
    """Keep what is above zero."""
    out = Tensor(np.maximum(0, x.data), (x,))

    def pass_back():
        x.grad += (x.data > 0) * out.grad

    out.pass_back = pass_back
    return out


def tanh(x):
    """Squeeze everything between -1 and 1."""
    out = Tensor(np.tanh(x.data), (x,))

    def pass_back():
        x.grad += (1 - out.data**2) * out.grad

    out.pass_back = pass_back
    return out


def cross_entropy(scores, labels):
    """The average surprise at the right answers. scores is (n, classes), labels holds n class numbers."""
    n = len(labels)
    shifted = scores.data - scores.data.max(axis=1, keepdims=True)
    log_p = shifted - np.log(np.exp(shifted).sum(axis=1, keepdims=True))
    out = Tensor(-log_p[np.arange(n), labels].mean(), (scores,))

    def pass_back():
        blame = np.exp(log_p)
        blame[np.arange(n), labels] -= 1
        scores.grad += blame / n * out.grad

    out.pass_back = pass_back
    return out


def largest_error(f, tensors, step=1e-5):
    """Compare the grads of f() with nudging. Returns the largest difference found.

    f takes no arguments and returns a tensor with a single number. It uses the given tensors."""
    f().backward()
    grads = [t.grad.copy() for t in tensors]
    worst = 0.0
    for t, grad in zip(tensors, grads):
        for i in np.ndindex(t.shape):
            before = t.data[i]
            t.data[i] = before + step
            up = float(f().data)
            t.data[i] = before - step
            down = float(f().data)
            t.data[i] = before
            worst = max(worst, abs((up - down) / (2 * step) - grad[i]))
    return worst
```

## Task bend: Two bends
Write the way back for `relu` and `tanh`.

### Check ReLU
```python
import numpy as np
from base import Tensor
from ops import relu
x = Tensor([-2.0, 3.0, 0.5])
(relu(x) * np.array([10.0, 20.0, 30.0])).sum().backward()
assert x.grad.tolist() == [0.0, 20.0, 30.0], f"blame passes only where x > 0, but x.grad is {x.grad}"
```

### Check tanh
```python
import numpy as np
from base import Tensor
from ops import tanh
x = Tensor([0.0, 1.0, -2.0])
tanh(x).sum().backward()
assert np.allclose(x.grad, 1 - np.tanh([0.0, 1.0, -2.0]) ** 2), f"x.grad is {x.grad}"
```

### Hints
- `(x.data > 0)` is an array of true and false. Multiplied by numbers, it acts as 1 and 0.
- `out.data` already holds the tanh. There is no need to work it out again.

## Task surprise: The loss
Write `cross_entropy(scores, labels)`, with its way back. It must also survive scores in the thousands.

### Check The value
```python
import numpy as np
from base import Tensor
from ops import cross_entropy
s = np.array([[2.0, 1.0, 0.1], [0.5, 2.5, 0.3], [1.0, 1.0, 1.0]])
p = np.exp(s) / np.exp(s).sum(1, keepdims=True)
want = -np.mean([np.log(p[0, 0]), np.log(p[1, 1]), np.log(p[2, 2])])
got = float(cross_entropy(Tensor(s), np.array([0, 1, 2])).data)
assert abs(got - want) < 1e-9, f"the loss should be {want:.6f}, not {got:.6f}"
```

### Check The way back
```python
import numpy as np
from base import Tensor
from ops import cross_entropy
s = Tensor([[2.0, 1.0, 0.1], [0.5, 2.5, 0.3]])
cross_entropy(s, np.array([0, 1])).backward()
p = np.exp(s.data) / np.exp(s.data).sum(1, keepdims=True)
p[0, 0] -= 1
p[1, 1] -= 1
assert np.allclose(s.grad, p / 2), "the grad should be (probabilities - one-hot labels) / n"
```

### Check Huge scores
```python
import numpy as np
from base import Tensor
from ops import cross_entropy
s = Tensor([[5000.0, 0.0], [0.0, 5000.0]])
loss = cross_entropy(s, np.array([0, 0]))
loss.backward()
assert abs(float(loss.data) - 2500.0) < 1e-6, f"one answer is certain and right, the other is off by 5,000, so the mean is 2,500, not {float(loss.data)}"
assert np.isfinite(s.grad).all(), "the grads must stay finite"
```

### Hints
- Subtract the largest score of each row first. This changes no probability, and the largest exponent becomes 0.
- $\log \text{softmax}(s) = s - \log \sum e^s$. Never take the log of a probability.
- `log_p[np.arange(n), labels]` picks the right answer from each row.

## Task nudge: Nudge and look
Write `largest_error(f, tensors)`. Call `f()` once and run it backwards. Then nudge every number of every tensor by `step`, up and down, and compare. Put each number back when you are done with it.

### Check It finds nothing wrong with right grads
```python
import numpy as np
from base import Tensor
from ops import largest_error
r = np.random.default_rng(3)
a, b = Tensor(r.normal(size=(3, 2))), Tensor(r.normal(size=(2, 2)))
before = a.data.copy()
e = largest_error(lambda: ((a @ b) * (a @ b)).sum(), [a, b])
assert e < 1e-6, f"these grads are right, but the error found is {e}"
assert np.array_equal(a.data, before), "the tensor was not put back as it was"
```

### Check It catches a wrong one
```python
import numpy as np
from base import Tensor
from ops import largest_error
def wrong_square(x):
    out = Tensor(x.data**2, (x,))
    def back():
        x.grad += x.data * out.grad   # forgot the 2
    out.pass_back = back
    return out
x = Tensor([1.0, 2.0, 3.0])
e = largest_error(lambda: wrong_square(x).sum(), [x])
assert abs(e - 3.0) < 1e-3, f"the grad at 3 is 3 instead of 6, so the largest error is 3, not {e}"
```

### Hints
- `for i in np.ndindex(t.shape)` visits every place in an array of any shape.
- Copy the grads before you start nudging, because every call of `f()` builds new tensors.
- The slope is `(f at x + step − f at x − step) / (2 · step)`.

# train: Two Spirals
Everything is in place. A **layer** is a matrix product and a shift. A **network** is a few layers with bends in between. To **train** it: go forward, work out the loss, go back, and move every weight a little against its grad.

Moving by a fixed share of the grad works. **Adam** works with less fiddling. It keeps two running averages for each weight, one of the grad and one of its square, and divides the one by the root of the other. If that is new to you, solve [this problem](/bench/problems/adam-step/) first.

The data are two spirals wound around each other. The best straight line gets about two in three right. Your network should pass 95% within a few hundred steps, in a few seconds.

## Carry base.py
## Carry ops.py
## Given spirals.py
```python
import numpy as np


def spirals(n=100, seed=0):
    """n points on each of two arms, wound around each other. Returns positions (2n, 2) and labels."""
    r = np.random.default_rng(seed)
    turn = np.sqrt(r.uniform(0.02, 1, n)) * 3 * np.pi
    arm = np.stack([turn * np.cos(turn), turn * np.sin(turn)], axis=1) / (3 * np.pi)
    x = np.concatenate([arm, -arm]) + r.normal(scale=0.015, size=(2 * n, 2))
    return x, np.repeat([0, 1], n)


def picture(guess, size=21):
    """Draw what the network says about each place. guess takes positions and returns labels."""
    side = np.linspace(-1.05, 1.05, size)
    places = np.array([[x, y] for y in side[::-1] for x in np.linspace(-1.05, 1.05, 2 * size)])
    marks = np.where(np.asarray(guess(places)) == 1, "#", ".").reshape(size, 2 * size)
    return "\n".join("".join(row) for row in marks)
```

## File network.py
```python
import numpy as np
from base import Tensor
from ops import cross_entropy, relu, tanh


class Network:
    """Layers of the given sizes, such as [2, 32, 32, 2], with a tanh between them."""

    def __init__(self, sizes, seed=0):
        r = np.random.default_rng(seed)
        self.layers = []   # pairs of tensors: weights (inputs, outputs) and shifts (outputs,)

    def weights(self):
        """All the tensors that training may change, in one list."""
        return [t for pair in self.layers for t in pair]

    def __call__(self, x):
        """Scores for each row of x."""
        return Tensor(x)

    def guess(self, x):
        return self(x).data.argmax(axis=1)


class Adam:
    def __init__(self, weights, rate=0.01, keep=(0.9, 0.999)):
        self.weights, self.rate, self.keep = weights, rate, keep
        self.steps = 0
        self.mean = [np.zeros(w.shape) for w in weights]
        self.square = [np.zeros(w.shape) for w in weights]

    def step(self):
        """Move every weight by its grad, once."""


def train(net, x, y, steps=400, rate=0.02):
    """Train on all rows at every step. Returns the loss at each step."""
    losses = []
    return losses
```

## Run demo.py
```python
from network import Network, train
from spirals import picture, spirals

x, y = spirals()
net = Network([2, 32, 32, 2])
losses = train(net, x, y)
for i in range(0, len(losses), 50):
    print(f"step {i:3}   loss {losses[i]:.3f}")
print(f"right on the points it saw: {(net.guess(x) == y).mean():.1%}")
fresh, labels = spirals(seed=1)
print(f"right on new points:        {(net.guess(fresh) == labels).mean():.1%}")
print(picture(net.guess))
```

## Solution network.py
```python
import numpy as np
from base import Tensor
from ops import cross_entropy, relu, tanh


class Network:
    """Layers of the given sizes, such as [2, 32, 32, 2], with a tanh between them."""

    def __init__(self, sizes, seed=0):
        r = np.random.default_rng(seed)
        self.layers = []   # pairs of tensors: weights (inputs, outputs) and shifts (outputs,)
        for a, b in zip(sizes, sizes[1:]):
            self.layers.append((Tensor(r.normal(size=(a, b)) / np.sqrt(a)), Tensor(np.zeros(b))))

    def weights(self):
        """All the tensors that training may change, in one list."""
        return [t for pair in self.layers for t in pair]

    def __call__(self, x):
        """Scores for each row of x."""
        out = Tensor(x)
        for i, (w, b) in enumerate(self.layers):
            out = out @ w + b
            if i < len(self.layers) - 1:
                out = tanh(out)
        return out

    def guess(self, x):
        return self(x).data.argmax(axis=1)


class Adam:
    def __init__(self, weights, rate=0.01, keep=(0.9, 0.999)):
        self.weights, self.rate, self.keep = weights, rate, keep
        self.steps = 0
        self.mean = [np.zeros(w.shape) for w in weights]
        self.square = [np.zeros(w.shape) for w in weights]

    def step(self):
        """Move every weight by its grad, once."""
        self.steps += 1
        a, b = self.keep
        for i, w in enumerate(self.weights):
            self.mean[i] = a * self.mean[i] + (1 - a) * w.grad
            self.square[i] = b * self.square[i] + (1 - b) * w.grad**2
            mean = self.mean[i] / (1 - a**self.steps)
            square = self.square[i] / (1 - b**self.steps)
            w.data -= self.rate * mean / (np.sqrt(square) + 1e-8)


def train(net, x, y, steps=400, rate=0.02):
    """Train on all rows at every step. Returns the loss at each step."""
    losses = []
    adam = Adam(net.weights(), rate)
    for _ in range(steps):
        loss = cross_entropy(net(x), y)
        loss.backward()
        adam.step()
        losses.append(float(loss.data))
    return losses
```

## Task layers: Layers
Fill `self.layers` with one pair of tensors for each step from one size to the next, and write `__call__`. Draw the weights from a normal distribution and divide them by the square root of the number of inputs. Start the shifts at 0. Put a `tanh` after every layer except the last.

### Check Shapes and sizes
```python
import numpy as np
from network import Network
net = Network([2, 8, 5, 3])
assert [w.shape for w in net.weights()] == [(2, 8), (8,), (8, 5), (5,), (5, 3), (3,)], f"the shapes are {[w.shape for w in net.weights()]}"
assert net(np.zeros((7, 2))).shape == (7, 3), "seven rows in, seven rows of 3 scores out"
big = Network([400, 300, 2])
assert abs(big.layers[0][0].data.std() - 0.05) < 0.005, "weights for 400 inputs should have a spread of 1/√400 = 0.05"
```

### Check A bend between layers, and none at the end
```python
import numpy as np
from network import Network
net = Network([2, 4, 2], seed=5)
(w1, b1), (w2, b2) = net.layers
x = np.array([[0.3, -2.0], [5.0, 1.0]])
want = np.tanh(x @ w1.data + b1.data) @ w2.data + b2.data
assert np.allclose(net(x).data, want), "expected tanh(x @ w1 + b1) @ w2 + b2"
```

### Hints
- `zip(sizes, sizes[1:])` gives the pairs (2, 32), (32, 32), (32, 2).
- `enumerate` tells you when you have reached the last layer.

## Task learn: Learn
Write `Adam.step` and `train`.

### Check One step of Adam
```python
import numpy as np
from base import Tensor
from network import Adam
w = Tensor([1.0, -2.0])
adam = Adam([w], rate=0.1)
w.grad = np.array([0.5, -300.0])
adam.step()
assert np.allclose(w.data, [0.9, -1.9]), f"the first step moves each weight by the rate, whatever the size of its grad. Got {w.data}"
w.grad = np.array([0.5, 300.0])
adam.step()
assert np.allclose(w.data[0], 0.8), "with the same grad again, the first weight moves by the rate once more"
assert abs(w.data[1] + 1.9) < 0.02, "with the opposite grad, the second one hardly moves"
```

### Check The spirals come apart
```python
import numpy as np
from network import Network, train
from spirals import spirals
x, y = spirals()
net = Network([2, 32, 32, 2])
losses = train(net, x, y)
assert len(losses) == 400, "train returns one loss for each step"
assert losses[-1] < 0.1, f"the loss should end below 0.1, not at {losses[-1]:.3f}"
fresh, labels = spirals(seed=1)
right = (net.guess(fresh) == labels).mean()
assert right > 0.95, f"on new points the network is right {right:.1%} of the time, and it should pass 95%"
```

### Hints
- Each step is: loss, `backward()`, `adam.step()`, and note the loss.
- `backward()` clears the old grads in your engine, so there is nothing to reset.
- The averages start at 0 and are too small at first. Divide them by `1 - keep ** steps`.
