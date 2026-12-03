import test from 'node:test';
import assert from 'node:assert/strict';
import { motionStyle } from '../src/motion-style.js';

test('a request naming the Manim style goes to Manim, without the style phrase', () => {
  assert.deepEqual(motionStyle('create a Manim style video of how light bends'), { style: 'manim', request: 'create a video of how light bends' });
  assert.deepEqual(motionStyle('explain softmax in 3Blue1Brown style'), { style: 'manim', request: 'explain softmax' });
  assert.equal(motionStyle('a manim-styled clip of eigenvectors').style, 'manim');
  assert.equal(motionStyle('MANIM derivative').request, 'derivative');
  assert.equal(motionStyle('3b1b the chain rule, 30 seconds').request, 'the chain rule, 30 seconds');
  assert.equal(motionStyle('in manim style why 1 + 2 + ... + n equals n(n+1)/2').request, 'why 1 + 2 + ... + n equals n(n+1)/2', 'the learner\'s own text is kept as typed');
  assert.equal(motionStyle('explain gradient descent in manim style, briefly').request, 'explain gradient descent, briefly');
  assert.equal(motionStyle('in manim style, dark background: why 1 + 2 + ... + n').request, 'dark background: why 1 + 2 + ... + n', 'no leading comma');
});

test('any other request keeps the current animated pipeline, unchanged', () => {
  for (const text of ['create an animated video of photosynthesis', 'manimal kingdom tour', 'a 3 blue 2 brown chart', '']) {
    assert.deepEqual(motionStyle(text), { style: 'default', request: text.trim() });
  }
});
