# Every lost ask with all its events, verbatim

29 asks without a card (all arms, both forms). Each block: idx, arm, form, set, id, depth, error code, failure message, attempts, then the events array exactly as recorded.

## idx 26, BRANCH, planned, baseline, , balanced

prompt: what does softmax do?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 27, BRANCH, planned, baseline, , balanced

prompt: compare a stack and a queue

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 45, BRANCH, planned, aiml, , balanced

prompt: what is batch normalization?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 64, BASE, planned, content, , balanced

prompt: what is the difference between precision and recall?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_bad_diagram: the rh-diagram spec is not valid (diagram.rows.0.cells: The number of cells must match the number of columns; diagram.rows.1.cells: The number of cells must match the number of columns; diagram.rows.0.cells: The number of cells must match the number of columns)"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels."
 }
]
```

## idx 64, BRANCH, planned, content, , balanced

prompt: what is the difference between precision and recall?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 93, BRANCH, planned, correct-svg, , balanced

prompt: what is entropy?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_bad_diagram: the rh-diagram spec is not valid (diagram.before.items: A transformation of one item into one item shows nothing: write the concrete items before and after the operation, with their values, or use the kind the plan names.)"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card must keep one to three visuals; every diagram was invalid and none could be rebuilt in its own kind from its labels."
 }
]
```

## idx 94, BASE, planned, correct-svg, , detailed

prompt: what is entropy?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 97, BRANCH, planned, correct-svg, , detailed

prompt: what is gini impurity

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 101, BASE, planned, correct-svg, , brief

prompt: what does softmax do?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 109, BRANCH, planned, correct-svg, , detailed

prompt: what is a learning rate schedule?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 117, BASE, planned, correct-svg, , balanced

prompt: what is the difference between precision and recall?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 118, BRANCH, planned, correct-svg, , detailed

prompt: what is the difference between precision and recall?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 119, BRANCH, planned, illustrations, , balanced

prompt: How does a transformer get query, key and value vectors from one token?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 120, BRANCH, planned, illustrations, , balanced

prompt: When the word sat attends to the sentence the cat sat on the mat, which words matter most?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_bad_token: {{d:1.diagram.queries.0.weights.5}} does not name a number in diagram 1. A number the figure computes is written as {{d:N.path}} (the figure's own number, filled in by the server), never typed"]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_bad_token: {{d:1.diagram.queries.0.weights.1}} does not name a number in diagram 1. A number the figure computes is written as {{d:N.path}} (the figure's own number, filled in by the server), never typed"
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_bad_token: {{d:1.diagram.queries.0.weights.5}} does not name a number in diagram 1. A number the figure computes is written as {{d:N.path}} (the figure's own number, filled in by the server), never typed"
 }
]
```

## idx 128, BASE, planned, illustrations, , balanced

prompt: How does a transformer turn the words in a sentence into embeddings?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 129, BRANCH, planned, illustrations, , balanced

prompt: How does a transformer get a match score between words?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 131, BRANCH, planned, illustrations, , balanced

prompt: How does a transformer mix the word values after it has attention weights?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 131, BASE, planned, illustrations, , balanced

prompt: How does a transformer mix the word values after it has attention weights?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 132, BRANCH, planned, illustrations, , balanced

prompt: Why does a transformer use more than one attention head?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 136, BASE, no plan, regression-noplan, , balanced

prompt: how does the water cycle work?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 138, BASE, no plan, regression-noplan, , balanced

prompt: how is Earth's atmosphere structured?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 140, BASE, no plan, regression-noplan, , balanced

prompt: how did the Roman Empire rise and fall?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 143, BRANCH, no plan, baseline-noplan, , balanced

prompt: how does photosynthesis work?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 145, BRANCH, no plan, baseline-noplan, , balanced

prompt: what happens during mitosis?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 145, BASE, no plan, baseline-noplan, , balanced

prompt: what happens during mitosis?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 152, BASE, no plan, baseline-noplan, , balanced

prompt: how is Earth's atmosphere structured?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 176, BRANCH, no plan, aiml-noplan, , balanced

prompt: what is the difference between a CPU and a GPU?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 177, BRANCH, no plan, aiml-noplan, , balanced

prompt: how does dropout work?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```

## idx 189, BRANCH, no plan, sequence-noplan, , balanced

prompt: how does the TCP handshake work?

errorCode: provider_error

failureMessage: Artifact generation unavailable (model HTTP 404). Try again.

attempts: [{"provider":"google","model":"gemini-3.5-flash-lite","outcome":"validation_error","repairs":1,"failedOn":["validation_error","validation_error"],"issues":["explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."]},{"provider":"fireworks","model":"accounts/fireworks/models/gpt-oss-120b","outcome":"provider_error"}]

events:

```json
[
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 0,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 },
 {
  "event": "learn_artifact_invalid",
  "primitive": "explanation",
  "attempt": 1,
  "error": "explanation_missing_visual: the card needs one to three visuals, an rh-diagram or an rh-illustration fence, each with prose before and after it; add one that shows what the question asks."
 }
]
```
