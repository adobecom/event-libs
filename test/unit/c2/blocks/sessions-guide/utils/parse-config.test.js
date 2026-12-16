import { expect } from '@esm-bundle/chai';
import { parseSessionsGuideConfig } from '../../../../../../event-libs/v1/c2/blocks/sessions-guide/utils/parse-config.js';

function elWithConfig(config) {
  const el = document.createElement('div');
  el.dataset.sessionGuideConfig = JSON.stringify(config);
  return el;
}

describe('parse-config/filterCategories', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('falls back to an empty array (no panel) when nothing is authored', () => {
    const config = parseSessionsGuideConfig(elWithConfig({}));
    expect(config.filterCategories).to.deep.equal([]);
  });

  it('maps authored filterCategories to { id: attributeId, label: displayName, slug }, preserving order', () => {
    const config = parseSessionsGuideConfig(elWithConfig({
      filterCategories: [
        { attributeId: 'attr-audience', label: 'Audience', displayName: 'Who it\'s for', enabled: true },
        { attributeId: 'attr-level', label: 'Technical Level', displayName: 'Level', enabled: true },
      ],
    }));
    expect(config.filterCategories).to.deep.equal([
      { id: 'attr-audience', label: 'Who it\'s for', slug: 'who-its-for' },
      { id: 'attr-level', label: 'Level', slug: 'level' },
    ]);
  });

  it('falls back to the original label when displayName is absent', () => {
    const config = parseSessionsGuideConfig(elWithConfig({
      filterCategories: [{ attributeId: 'attr-audience', label: 'Audience', enabled: true }],
    }));
    expect(config.filterCategories).to.deep.equal([{ id: 'attr-audience', label: 'Audience', slug: 'audience' }]);
  });

  it('drops disabled entries', () => {
    const config = parseSessionsGuideConfig(elWithConfig({
      filterCategories: [
        { attributeId: 'attr-audience', label: 'Audience', displayName: 'Audience', enabled: false },
        { attributeId: 'attr-level', label: 'Level', displayName: 'Level', enabled: true },
      ],
    }));
    expect(config.filterCategories).to.deep.equal([{ id: 'attr-level', label: 'Level', slug: 'level' }]);
  });

  it('slugifies the label: lowercase, spaces to hyphens, punctuation stripped', () => {
    const config = parseSessionsGuideConfig(elWithConfig({
      filterCategories: [{ attributeId: 'attr-1', label: 'x', displayName: 'Who it\'s for?', enabled: true }],
    }));
    expect(config.filterCategories[0].slug).to.equal('who-its-for');
  });

  it('disambiguates two categories that slugify to the same value, in authoring order', () => {
    const config = parseSessionsGuideConfig(elWithConfig({
      filterCategories: [
        { attributeId: 'attr-a', label: 'Region', displayName: 'Region', enabled: true },
        { attributeId: 'attr-b', label: 'region', displayName: 'region', enabled: true },
      ],
    }));
    expect(config.filterCategories.map((c) => c.slug)).to.deep.equal(['region', 'region-2']);
  });

  it('falls back to the attributeId when the label slugifies to an empty string', () => {
    const config = parseSessionsGuideConfig(elWithConfig({
      filterCategories: [{ attributeId: 'attr-1', label: '???', displayName: '???', enabled: true }],
    }));
    expect(config.filterCategories[0].slug).to.equal('attr-1');
  });

  it('yields an empty array (no panel) when authored but every entry is disabled', () => {
    const config = parseSessionsGuideConfig(elWithConfig({
      filterCategories: [{ attributeId: 'attr-audience', label: 'Audience', displayName: 'Audience', enabled: false }],
    }));
    expect(config.filterCategories).to.deep.equal([]);
  });

  it('falls back to an empty array when filterCategories is present but not an array', () => {
    const config = parseSessionsGuideConfig(elWithConfig({ filterCategories: { attributeId: 'attr-audience' } }));
    expect(config.filterCategories).to.deep.equal([]);
  });

  it('no longer exposes a separate authoredFilterCategories field', () => {
    const config = parseSessionsGuideConfig(elWithConfig({
      filterCategories: [{ attributeId: 'attr-audience', label: 'Audience', displayName: 'Audience', enabled: true }],
    }));
    expect(config).to.not.have.property('authoredFilterCategories');
  });
});

describe('parse-config/recommendationSchedule', () => {
  it('is [] for configs authored before scheduling existed', () => {
    const config = parseSessionsGuideConfig(elWithConfig({ recommendedSessions: ['a'] }));
    expect(config.recommendationSchedule).to.deep.equal([]);
    expect(config.recommendedSessions).to.deep.equal(['a']);
  });

  it('normalizes authored windows and drops the ones the guide cannot evaluate', () => {
    window.lana = { log: () => {} };
    const config = parseSessionsGuideConfig(elWithConfig({
      recommendationSchedule: [
        {
          id: 'w1', label: 'Morning', startDateTime: 1000, endDateTime: 2000, recommendedSessions: ['a'],
        },
        {
          id: 'w2', label: '', startDateTime: null, endDateTime: 2000, recommendedSessions: ['b'],
        },
      ],
    }));
    expect(config.recommendationSchedule).to.deep.equal([{
      id: 'w1', label: 'Morning', startMs: 1000, endMs: 2000, sessionIds: ['a'],
    }]);
  });
});
