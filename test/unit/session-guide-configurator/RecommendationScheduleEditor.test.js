import { expect } from '@esm-bundle/chai';
import RecommendationScheduleEditor, {
  normalizeEditorSchedule, parseWindowDateTime,
} from '../../../event-libs/session-guide-configurator/components/RecommendationScheduleEditor.js';

const render = (schedule) => RecommendationScheduleEditor({
  schedule, sessions: [], sessionTimes: [], tracks: [], onChange: () => {},
});

describe('RecommendationScheduleEditor/normalizeEditorSchedule', () => {
  it('turns a saved schedule that is not an array into no windows', () => {
    expect(normalizeEditorSchedule({ startDateTime: 1 })).to.deep.equal([]);
    expect(normalizeEditorSchedule(undefined)).to.deep.equal([]);
  });

  it('coerces bad fields the way the guide reads them, keeping the window editable', () => {
    const [w, numeric, bare] = normalizeEditorSchedule([
      {
        id: 'w1', label: 3, startDateTime: 'tomorrow', endDateTime: 2000, recommendedSessions: 'a',
      },
      {
        id: 'w2', label: 'Ok', startDateTime: '1000', endDateTime: '2000', recommendedSessions: ['a', 5, ''],
      },
      null,
    ]);
    expect(w).to.include({
      id: 'w1', label: '', startDateTime: null, endDateTime: 2000,
    });
    expect(w.recommendedSessions).to.deep.equal([]);
    expect(numeric).to.include({ startDateTime: 1000, endDateTime: 2000 });
    expect(numeric.recommendedSessions).to.deep.equal(['a']);
    expect(bare).to.include({ id: 'window-3', startDateTime: null });
  });
});

describe('RecommendationScheduleEditor/render', () => {
  it('stays open for a saved schedule that is not an array, and says so', () => {
    const out = render({ not: 'a list' });
    expect(out).to.include('The saved schedule couldn');
    expect(out).to.include('Add time window');
  });

  it('renders a window with a non-numeric start as incomplete instead of throwing', () => {
    const out = render([{ id: 'w1', startDateTime: 'abc', endDateTime: 'xyz', recommendedSessions: ['a'] }]);
    expect(out).to.include('Incomplete');
    expect(out).to.include('No dates set');
  });

  it('builds no fields or session picker for collapsed windows', () => {
    const out = render([{
      id: 'w1', startDateTime: 1000, endDateTime: 2000, recommendedSessions: ['a'],
    }]);
    expect(out).to.include('sgc-schedule-editor__summary');
    expect(out).to.not.include('sgc-schedule-editor__body');
    expect(out).to.not.include('sgc-window-w1-start');
  });
});

describe('RecommendationScheduleEditor/parseWindowDateTime', () => {
  it('rejects a time inside the spring-forward gap with a message', () => {
    const { ms, error } = parseWindowDateTime('2026-03-08T02:30');
    expect(ms).to.equal(undefined);
    expect(error).to.include('doesn\'t exist');
  });

  it('stores ordinary times and clears a value', () => {
    expect(parseWindowDateTime('2026-11-10T09:00')).to.deep.equal({ ms: Date.parse('2026-11-10T17:00:00Z') });
    expect(parseWindowDateTime('')).to.deep.equal({ ms: null });
  });
});
