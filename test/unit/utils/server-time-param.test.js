import { expect } from '@esm-bundle/chai';
import { getServerTimeParam, setServerTimeParam } from '../../../event-libs/v1/utils/server-time-param.js';

describe('server-time-param', () => {
  [
    ['reads lowercase', '?servertime=1800000000000', '1800000000000'],
    ['accepts legacy', '?serverTime=1700000000000', '1700000000000'],
    ['prefers non-empty lowercase', '?serverTime=1700000000000&servertime=1800000000000', '1800000000000'],
    ['falls back when lowercase is empty', '?servertime=&serverTime=1700000000000', '1700000000000'],
    ['preserves zero', '?servertime=0&serverTime=1700000000000', '0'],
    ['returns null without either spelling', '?campaign=test', null],
    ['returns null for empty lowercase without legacy', '?servertime=', null],
    ['preserves an empty legacy value', '?serverTime=', ''],
  ].forEach(([label, search, expected]) => {
    it(`${label} for string and URLSearchParams inputs`, () => {
      expect(getServerTimeParam(search)).to.equal(expected);
      expect(getServerTimeParam(new URLSearchParams(search))).to.equal(expected);
    });
  });

  it('reads the page URL by default', () => {
    const originalUrl = window.location.href;
    try {
      history.replaceState(null, '', '?servertime=1800000000000');
      expect(getServerTimeParam()).to.equal('1800000000000');
    } finally {
      history.replaceState(null, '', originalUrl);
    }
  });

  it('writes one lowercase clock, removing legacy and duplicate values without losing other params', () => {
    const params = new URLSearchParams('autoplay=true&serverTime=1&servertime=2&quality=9&serverTime=3&servertime=4');

    setServerTimeParam(params, '0');

    expect(params.toString()).to.equal('autoplay=true&servertime=0&quality=9');
  });
});
