## (a) Commands: the 13 chat-route files on the branch

Cases sent: 117; JEV calls: 117; median / p90 ms: 269 / 324.

| file | cases | correct | wrong |
|---|---|---|---|
| 3d.json | 6 | 1 | 5 |
| arxiv.json | 6 | 2 | 4 |
| code.json | 6 | 6 | 0 |
| diagram.json | 6 | 4 | 2 |
| explain.json | 45 | 40 | 5 |
| flashcards.json | 6 | 4 | 2 |
| graph.json | 6 | 5 | 1 |
| interactive.json | 6 | 6 | 0 |
| photos.json | 6 | 0 | 6 |
| practice.json | 6 | 2 | 4 |
| quiz.json | 6 | 4 | 2 |
| wikipedia.json | 6 | 2 | 4 |
| youtube.json | 6 | 0 | 6 |
| **all** | **117** | **76** | **41** |

### Every miss (a)

| case | expected (want) | got | p(decision) | p(route) | text |
|---|---|---|---|---|---|
| 3d:0 | 3d (3d) | unsupported | 0.66 | 0.96 | I want to rotate a model of a DNA double helix and look at it from every side. |
| 3d:1 | 3d (3d) | explain | 0.5 | 0.5 | Build a scene where I can see the earth, moon and sun orbiting in space. |
| 3d:2 | 3d (3d) | unsupported | 0.58 | 0.97 | Show the inside of a jet engine as something I can spin around and inspect. |
| 3d:3 | 3d (3d) | unsupported | 0.64 | 0.68 | Make a spatial model of a benzene ring that I can move around. |
| 3d:4 | 3d (3d) | unsupported | 0.69 | 0.96 | Set up a model of the solar system I can fly through. |
| arxiv:1 | arxiv (arxiv) | unsupported | 0.79 | 0.99 | Are there recent research papers on diffusion models for audio? |
| arxiv:2 | arxiv (arxiv) | unsupported | 0.81 | 1 | Look for preprints about quantum error correction. |
| arxiv:4 | arxiv (arxiv) | unsupported | 0.81 | 0.96 | Search the scientific literature for work on protein folding with deep learning. |
| arxiv:5 | arxiv (arxiv) | unsupported | 0.64 | 1 | Show me a few papers on reinforcement learning from human feedback. |
| diagram:1 | diagram (shapes) | unsupported | 0.58 | 0.98 | Sketch how the parts of a CPU connect to each other. |
| diagram:4 | diagram (shapes) | explain | 0.65 | 0.78 | Visualise how a request travels from the browser to the database. |
| explain:16 | answer (note) | clarify | 0.84 | 0.37 | Is attention better than an RNN here? |
| explain:17 | diagram (shapes) | clarify | 0.57 | 0.86 | Draw how attention flows between the tokens. |
| explain:25 | explanation (explanation) | clarify | 0.81 | 0.86 | How is working the tokenization? I am confuse |
| explain:41 | explanation (explanation) | note | 0.56 | 0.74 | what is rag |
| explain:45 | explanation (explanation) | note | 0.8 | 0.49 | what is inflation |
| flashcards:4 | flashcards (flashcards) | clarify | 0.69 | 1 | I keep forgetting these formulas: can you set up a deck to review them? |
| flashcards:5 | flashcards (flashcards) | clarify | 0.89 | 0.97 | Turn these definitions into a set I can study on my phone. |
| graph:3 | graph (graph) | unsupported | 0.55 | 0.86 | Draw the supply and demand curves and where they meet. |
| photos:0 | image (image) | unsupported | 0.84 | 1 | Find me real pictures of the Eiffel Tower at sunrise. |
| photos:1 | image (image) | unsupported | 0.74 | 1 | I need a snapshot of a monarch butterfly on a flower, one that was really taken. |
| photos:2 | image (image) | unsupported | 0.85 | 1 | Search for existing pictures of the Apollo 11 landing site. |
| photos:3 | image (image) | unsupported | 0.88 | 1 | Get a real picture of a red panda from the web with credit. |
| photos:4 | image (image) | unsupported | 0.72 | 1 | Look for a genuine picture of the Great Wall of China in autumn. |
| photos:5 | image (image) | unsupported | 0.72 | 0.99 | Show me what a coral reef looks like in real life. |
| practice:0 | practice (practice) | clarify | 0.89 | 0.91 | Let me try teaching this back to you and tell me what I got wrong. |
| practice:2 | practice (practice) | unsupported | 0.45 | 0.97 | I want to attempt describing backpropagation in my own words and get feedback. |
| practice:4 | practice (practice) | clarify | 0.72 | 0.81 | Can I have something to work through that checks how I'd actually use this? |
| practice:5 | practice (practice) | clarify | 0.62 | 0.86 | Let me have a go at solving one myself and then review my attempt. |
| quiz:0 | quiz (quiz) | clarify | 0.85 | 0.99 | Test me on what we just covered. |
| quiz:3 | quiz (quiz) | explanation | 0.66 | 0.62 | See if I really know the difference between a list and a tuple. |
| wikipedia:1 | wikipedia (wikipedia) | unsupported | 0.65 | 0.93 | I want to read the reference article about the Krebs cycle. |
| wikipedia:2 | wikipedia (wikipedia) | unsupported | 0.66 | 0.78 | Look up the background article on Ada Lovelace. |
| wikipedia:3 | wikipedia (wikipedia) | unsupported | 0.51 | 0.77 | Is there an article that lays out the history of the printing press? |
| wikipedia:4 | wikipedia (wikipedia) | unsupported | 0.49 | 0.75 | Get me the standard reference page on plate tectonics. |
| youtube:0 | youtube (youtube) | unsupported | 0.71 | 1 | Find me a good lecture on linear algebra to watch. |
| youtube:1 | youtube (youtube) | unsupported | 0.53 | 0.93 | Is there a clip that explains how vaccines work? |
| youtube:2 | youtube (youtube) | unsupported | 0.8 | 1 | Show me some videos of people solving a Rubik's cube quickly. |
| youtube:3 | youtube (youtube) | unsupported | 0.8 | 0.99 | I'd like to watch a talk about the history of the internet. |
| youtube:4 | youtube (youtube) | unsupported | 0.71 | 0.76 | Look for a tutorial on drawing with perspective. |
| youtube:5 | youtube (youtube) | unsupported | 0.67 | 1 | Find something to watch about how bridges are built. |

**Misses by what was returned:** unsupported 27; clarify 9; proceed, other route: explain 2; proceed, other route: note 2; proceed, other route: explanation 1.

## (b) Native outputs: 24 cases, main and branch

| tree | sha | calls | note | shapes | equation | all | median / p90 ms |
|---|---|---|---|---|---|---|---|
| main | f9d50be5e | 24 | 8/8 | 5/8 | 8/8 | 21/24 | 227 / 325 |
| branch | 33ea70498 | 24 | 8/8 | 4/8 | 8/8 | 20/24 | 254 / 387 |

### Every native case wrong on either tree

| case | expected | main got | branch got | text |
|---|---|---|---|---|
| shapes-2 | shapes | shapes (ok) | unsupported | Turn these steps into a flowchart. |
| shapes-4 | shapes | unsupported | unsupported | Sketch with boxes and arrows how these parts connect. |
| shapes-5 | shapes | unsupported | unsupported | Lay these events out as a timeline diagram. |
| shapes-7 | shapes | unsupported | unsupported | Draw this team as an org chart. |

Total JEV calls: commands 117, native 48, all 165 (cap 400).
