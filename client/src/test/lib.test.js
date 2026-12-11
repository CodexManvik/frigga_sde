import { describe, expect, it } from 'vitest';
import { toSentence } from '../lib/errors.js';
import { teamColor } from '../lib/teamColor.js';

describe('toSentence', () => {
  it('adds field details to validation errors', () => {
    const err = { code: 'VALIDATION_ERROR', message: 'Request validation failed', details: [{ path: 'tier', message: 'tier must be the number 1, 2 or 3' }] };
    expect(toSentence(err)).toBe('Request validation failed. tier: tier must be the number 1, 2 or 3.');
  });

  it('ends other messages with a full stop, once', () => {
    expect(toSentence({ message: 'Service not found' })).toBe('Service not found.');
    expect(toSentence({ message: 'Done!' })).toBe('Done!');
    expect(toSentence(null)).toBe('Something went wrong.');
  });
});

describe('teamColor', () => {
  it('gives a team the same palette colour every time', () => {
    expect(teamColor('payments')).toBe(teamColor('payments'));
    expect(teamColor('payments')).toMatch(/^var\(--team-[0-8]\)$/);
  });
});
