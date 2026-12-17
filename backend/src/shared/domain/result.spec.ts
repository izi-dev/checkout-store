import { jest } from '@jest/globals';
import { err, flatMap, flatMapAsync, fromNullable, map, mapError, match, ok, Result } from './result.js';

describe('Result (ROP)', () => {
  const double = (n: number) => n * 2;

  it('map transforms the success track only', () => {
    expect(map(ok(2), double)).toEqual(ok(4));
    expect(map(err('boom') as Result<number, string>, double)).toEqual(err('boom'));
  });

  it('flatMap chains steps and short-circuits on error', () => {
    const positive = (n: number): Result<number, string> => (n > 0 ? ok(n) : err('not positive'));
    expect(flatMap(ok(3), positive)).toEqual(ok(3));
    expect(flatMap(ok(-1), positive)).toEqual(err('not positive'));
    expect(flatMap(err('first') as Result<number, string>, positive)).toEqual(err('first'));
  });

  it('flatMapAsync chains async steps and short-circuits on error', async () => {
    const step = jest.fn(async (n: number) => ok(n + 1));
    await expect(flatMapAsync(ok(1), step)).resolves.toEqual(ok(2));
    await expect(flatMapAsync(err('x') as Result<number, string>, step)).resolves.toEqual(err('x'));
    expect(step).toHaveBeenCalledTimes(1);
  });

  it('mapError transforms the failure track only', () => {
    expect(mapError(err('a'), (e) => e.toUpperCase())).toEqual(err('A'));
    expect(mapError(ok(1) as Result<number, string>, (e) => e.toUpperCase())).toEqual(ok(1));
  });

  it('match folds both tracks into a single value', () => {
    const handlers = { ok: (v: number) => `ok:${v}`, err: (e: string) => `err:${e}` };
    expect(match(ok(1), handlers)).toBe('ok:1');
    expect(match(err('e') as Result<number, string>, handlers)).toBe('err:e');
  });

  it('fromNullable converts null and undefined into errors', () => {
    expect(fromNullable(0, () => 'missing')).toEqual(ok(0));
    expect(fromNullable(null, () => 'missing')).toEqual(err('missing'));
    expect(fromNullable(undefined, () => 'missing')).toEqual(err('missing'));
  });
});
