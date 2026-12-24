# 02. Writing Chapters

Chapters are GitHub-flavoured markdown with a few additions for technical writing. This chapter uses each of them once.

## Headings and outlines

The first heading becomes the page title, and a leading number such as `02.` is dropped from it. Second and third level headings fill the outline beside the text and are added to search.

## Code in several languages

Put a language name in a third level heading above each code block. Neighbouring blocks merge into one set of tabs, and the reader's choice is remembered.

### Python
```python
def running_mean(values):
    total = 0
    means = []
    for count, value in enumerate(values, start=1):
        total += value
        means.append(total / count)
    return means
```

### JavaScript
```javascript
function runningMean(values) {
  let total = 0;
  return values.map((value, i) => {
    total += value;
    return total / (i + 1);
  });
}
```

### Java
```java
static double[] runningMean(double[] values) {
    double total = 0;
    double[] means = new double[values.length];
    for (int i = 0; i < values.length; i++) {
        total += values[i];
        means[i] = total / (i + 1);
    }
    return means;
}
```

## Maths

Inline maths goes between single dollar signs, so $m_n$ is the mean of the first $n$ values. A formula on its own line is centred:

$$m_n = m_{n-1} + \frac{x_n - m_{n-1}}{n}$$

Prices are left alone, so a notebook that costs $4 and a pen that costs $2 still read as prices.

## Images

Keep images next to the chapter and link to them by file name. An image on its own line becomes a figure that readers can zoom.

```text
![A short description of the picture](my-diagram.svg)
<p align="center">Figure 1: A caption</p>
```

## Transcripts

Lines that start with a bold `Interviewer:` or `Candidate:` are set as a conversation. The next chapter has an example.
