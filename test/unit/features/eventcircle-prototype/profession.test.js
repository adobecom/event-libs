import { expect } from '@esm-bundle/chai';
import getProfession, { getPeerDetails } from '../../../../event-libs/tools/da-apps/eventcircle-prototype/profession.js';

describe('EventCircle RSVP professions', () => {
  it('maps every job-title choice on the test-circle RSVP form', () => {
    const choices = [
      ['Art or Creative Director', 'Art and Creative Directors'],
      ['Animator', 'Animators'],
      ['Artist / Illustrator', 'Artists and Illustrators'],
      ['Hobbyist', 'Hobbyists'],
      ['Graphic Designer', 'Graphic Designers'],
      ['UI / UX Designer', 'UI / UX Designers'],
      ['Designer - Other', 'Designers'],
      ['Multidisciplinary (Print/Layout, Web, Mobile)', 'Multidisciplinary Designers'],
      ['Filmmaker', 'Filmmakers'],
      ['Motion Graphics/Visual Effect Artist', 'Motion Graphics and Visual Effects Artists'],
      ['AI Developer', 'AI Developers'],
    ];
    choices.forEach(([title, expected]) => expect(getProfession(title)).to.equal(expected));
  });

  it('recognizes photography and sales titles without using products or a default profession', () => {
    expect(getProfession('Portrait photographer')).to.equal('Photographers');
    expect(getProfession('Sales Representative')).to.equal('Sales Professionals');
    expect(getProfession('Salesperson')).to.equal('Sales Professionals');
    expect(getProfession('  gRaphic   Designer ')).to.equal('Graphic Designers');
    [undefined, null, '', '-', 'Other', 'Photoshop', {}, ['Animator']].forEach((value) => {
      expect(getProfession(value)).to.equal(null);
    });
  });

  it('uses the same role for specialties, interests, and follow labels across each recommended peer', () => {
    ['Animator', 'Graphic Designer', 'Salesperson'].forEach((title) => {
      const profession = getProfession(title);
      for (let index = 0; index < 4; index += 1) {
        const peer = getPeerDetails(profession, index);
        expect(peer.specialty).to.be.a('string').and.not.equal('');
        expect(peer.bio).to.not.include('photography');
        expect(peer.interests).to.not.include('Lightroom');
        expect(peer.followLabel).to.not.include('photographer');
      }
    });
    expect(getPeerDetails('Graphic Designers', 3).specialty).to.equal('Packaging graphic designer');
    expect(getPeerDetails('Sales Professionals', 0).followLabel).to.equal('Follow sales professional');
    expect(getPeerDetails(null, 0).specialty).to.equal('Event attendee');
    expect(getPeerDetails('constructor', 0).followLabel).to.equal('Follow circle member');
  });
});
