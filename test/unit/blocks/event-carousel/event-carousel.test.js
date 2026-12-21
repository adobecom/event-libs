import { expect } from '@esm-bundle/chai';
import { readFile, setViewport } from '@web/test-runner-commands';
import sinon from 'sinon';
import init from '../../../../event-libs/v1/c2/blocks/event-carousel/event-carousel.js';

describe('event-carousel', () => {
  beforeEach(async () => {
    document.body.innerHTML = await readFile({ path: './mocks/default.html' });
    document.head.innerHTML = '';
  });

  it('wraps the sibling cards in a single shared track', async () => {
    const [headerCarousel, footerCarousel] = [...document.querySelectorAll('.event-carousel')];

    await init(headerCarousel);
    await init(footerCarousel);

    const tracks = document.querySelectorAll('.carousel-track');
    expect(tracks).to.have.lengthOf(1);
    expect(tracks[0].querySelectorAll(':scope > .event-card')).to.have.lengthOf(2);
    expect(tracks[0].dataset.carouselId).to.be.a('string').that.is.not.empty;
  });

  it('renders heading and pills for the header instance', async () => {
    const [headerCarousel, footerCarousel] = [...document.querySelectorAll('.event-carousel')];
    await init(headerCarousel);
    await init(footerCarousel);

    expect(headerCarousel.querySelector('.carousel-heading')).to.exist;
    expect(headerCarousel.querySelectorAll('.carousel-pill')).to.have.lengthOf(3);
    expect(headerCarousel.querySelector('.carousel-pill.is-active').textContent).to.equal('All');
  });

  it('renders arrows-only for the footer instance', async () => {
    const [headerCarousel, footerCarousel] = [...document.querySelectorAll('.event-carousel')];
    await init(headerCarousel);
    await init(footerCarousel);

    expect(footerCarousel.querySelector('.carousel-heading')).to.not.exist;
    expect(footerCarousel.querySelector('.carousel-pills')).to.not.exist;
    expect(footerCarousel.querySelector('.carousel-arrows')).to.exist;
  });

  it('scrolls the shared track when an arrow is clicked', async () => {
    const [headerCarousel, footerCarousel] = [...document.querySelectorAll('.event-carousel')];
    await init(headerCarousel);
    await init(footerCarousel);

    const track = document.querySelector('.carousel-track');
    let scrollArgs;
    track.scrollBy = (args) => { scrollArgs = args; };

    const nextBtn = footerCarousel.querySelector('.carousel-arrow-next');
    // In an unlaid-out test DOM the track has no overflow, so the arrow starts
    // disabled (correct end-of-range behavior); force-enable it here purely to
    // verify the click handler is wired to the shared track.
    nextBtn.disabled = false;
    nextBtn.click();
    expect(scrollArgs.left).to.be.greaterThan(0);
  });

  describe('Milo base-card cards (Event Carousel (base-cards))', () => {
    beforeEach(async () => {
      document.body.innerHTML = await readFile({ path: './mocks/base-cards.html' });
    });

    it('wraps the following base-cards in the track, keeping their content', async () => {
      const el = document.querySelector('.event-carousel');
      await init(el);

      const track = document.querySelector('.carousel-track');
      expect(track).to.exist;
      expect(track.previousElementSibling).to.equal(el);
      expect(track.querySelectorAll(':scope > .base-card')).to.have.lengthOf(3);
      expect(track.querySelectorAll('a[href*="/fragments/speakers/"]')).to.have.lengthOf(2);
      expect(el.querySelector('.carousel-arrows')).to.exist;
    });

    it('scrolls by one base-card width plus the gap', async () => {
      const el = document.querySelector('.event-carousel');
      await init(el);

      const track = document.querySelector('.carousel-track');
      const card = track.querySelector('.base-card');
      card.style.width = '200px';
      let scrollArgs;
      track.scrollBy = (args) => { scrollArgs = args; };

      const nextBtn = el.querySelector('.carousel-arrow-next');
      nextBtn.disabled = false;
      nextBtn.click();
      expect(scrollArgs.left).to.equal(card.getBoundingClientRect().width + 8);
    });

    describe('layout (event-carousel.css)', () => {
      let css;
      before(async () => {
        css = await readFile({ path: '../../../../event-libs/v1/c2/blocks/event-carousel/event-carousel.css' });
      });
      beforeEach(() => { document.head.innerHTML = `<style>${css}</style>`; });
      afterEach(async () => {
        document.head.innerHTML = '';
        await setViewport({ width: 800, height: 600 });
      });

      it('spaces the track 32px from the content around it, with no padding around the cards', async () => {
        await init(document.querySelector('.event-carousel'));
        const style = getComputedStyle(document.querySelector('.carousel-track'));
        expect(style.padding).to.equal('0px');
        expect(style.marginTop).to.equal('32px');
        expect(style.marginBottom).to.equal('32px');
      });

      it('lays out Photo Tiles before Milo base-card decoration finishes', async () => {
        const el = document.querySelector('.event-carousel');
        const card = el.nextElementSibling;
        card.classList.replace('base-card', 'photo-tile');

        await init(el);

        expect(card.parentElement.classList.contains('carousel-track')).to.be.true;
        expect(getComputedStyle(card).flexShrink).to.equal('0');
        expect(parseFloat(getComputedStyle(card).marginInlineStart)).to.be.above(0);
      });

      [[390, '16px'], [800, '24px'], [1440, '12px']].forEach(([width, gutter]) => {
        it(`runs the track edge to edge and starts the first card after the ${gutter} gutter at ${width}px`, async () => {
          const card = document.querySelector('.base-card');
          card.after(card.cloneNode(true), card.cloneNode(true));
          await setViewport({ width, height: 800 });
          await init(document.querySelector('.event-carousel'));
          const track = document.querySelector('.carousel-track');
          const [first, second] = track.querySelectorAll(':scope > .base-card');
          expect(track.scrollWidth).to.be.greaterThan(track.clientWidth);
          const style = getComputedStyle(track);
          expect(style.marginLeft).to.equal('0px');
          expect(style.paddingLeft).to.equal('0px');
          expect(style.scrollPaddingLeft).to.equal(gutter);
          expect(getComputedStyle(first).marginLeft).to.equal(gutter);
          expect(getComputedStyle(second).marginLeft).to.equal('0px');
        });
      });

      it('centers the cards and hides the arrows only when every card fits (no paging needed)', async () => {
        let refresh;
        const observer = sinon.stub(window, 'ResizeObserver').callsFake((callback) => {
          refresh = callback;
          return { observe() {}, disconnect() {} };
        });
        const el = document.querySelector('.event-carousel');
        try {
          await init(el);
        } finally {
          observer.restore();
        }
        const track = document.querySelector('.carousel-track');
        const arrows = el.querySelector('.carousel-arrows');
        const resize = async (width) => {
          await setViewport({ width, height: 800 });
          refresh();
        };

        await resize(800);
        expect(track.classList.contains('is-static')).to.be.false;
        expect(getComputedStyle(arrows).display).to.not.equal('none');
        expect(getComputedStyle(track).justifyContent).to.equal('normal');

        await resize(1440);
        expect(track.classList.contains('is-static')).to.be.true;
        expect(getComputedStyle(arrows).display).to.equal('none');
        expect(getComputedStyle(track).justifyContent).to.equal('center');
        const first = track.querySelector('.base-card').getBoundingClientRect();
        const cards = track.querySelectorAll('.base-card');
        const last = cards[cards.length - 1].getBoundingClientRect();
        const box = track.getBoundingClientRect();
        expect(Math.abs((first.left - box.left) - (box.right - last.right))).to.be.below(6);

        await resize(800);
        expect(track.classList.contains('is-static')).to.be.false;
      });

      it('starts at the first card with the previous arrow disabled (no track padding to skip)', async () => {
        const el = document.querySelector('.event-carousel');
        await init(el);
        const track = document.querySelector('.carousel-track');
        expect(track.scrollLeft).to.equal(0);
        expect(el.querySelector('.carousel-arrow-prev').disabled).to.be.true;
      });
    });
  });

  describe('without the base-cards option (dev behaviour)', () => {
    beforeEach(async () => {
      document.body.innerHTML = await readFile({ path: './mocks/mixed.html' });
    });

    it('Event Card, Carousel, Base Card: wraps the Event Card and leaves the Base Card in place', async () => {
      const section = document.querySelector('#ec-carousel-bc');
      await init(section.querySelector('.event-carousel'));
      const track = section.querySelector('.carousel-track');
      expect(track.querySelectorAll('.event-card')).to.have.lengthOf(1);
      expect(track.querySelector('.base-card')).to.equal(null);
      expect(section.querySelector(':scope > .base-card')).to.not.equal(null);
    });

    it('Carousel, Event Card, Base Card: wraps only the Event Card', async () => {
      const section = document.querySelector('#carousel-ec-bc');
      await init(section.querySelector('.event-carousel'));
      const track = section.querySelector('.carousel-track');
      expect(track.querySelectorAll(':scope > .event-card')).to.have.lengthOf(1);
      expect(track.querySelector('.base-card')).to.equal(null);
      expect(section.querySelector(':scope > .base-card')).to.not.equal(null);
    });
  });

  it('removes the block when no adjacent cards are found', async () => {
    document.body.innerHTML = '<div class="event-carousel"><div><div></div></div></div>';
    const el = document.querySelector('.event-carousel');
    await init(el);

    expect(document.querySelector('.event-carousel')).to.not.exist;
  });

  it('adds a right-edge margin only to carousels in right-stretched sections on tablet and larger screens', async () => {
    const css = await readFile({ path: '../../../../event-libs/v1/c2/blocks/event-carousel/event-carousel.css' });
    document.head.innerHTML = `<style>${css}</style>`;
    const originalViewport = { width: window.innerWidth, height: window.innerHeight };

    try {
      for (const width of [375, 767, 768, 1024, 1440]) {
        await setViewport({ width, height: originalViewport.height });
        ['ltr', 'rtl'].forEach((direction) => {
          ['', 'stretch', 'stretch-left', 'stretch-right', 'stretch-left stretch-right'].forEach((variant) => {
            document.body.innerHTML = `
              <main dir="${direction}">
                <div class="section ${variant}">
                  <div class="event-carousel"></div>
                  <div class="carousel-track"></div>
                  <div class="featured-sessions">
                    <div class="event-carousel" id="featured-carousel"></div>
                    <div class="carousel-track" id="featured-track"></div>
                  </div>
                  <div class="other-block"></div>
                  <div class="section">
                    <div class="event-carousel" id="nested"></div>
                    <div class="featured-sessions">
                      <div class="event-carousel" id="nested-featured-carousel"></div>
                    </div>
                  </div>
                </div>
              </main>
            `;
            const section = document.querySelector('.section');
            const carousel = section.querySelector('.event-carousel');
            const rightStretched = variant.split(' ').some((value) => ['stretch', 'stretch-right'].includes(value));
            const expectedMargin = width >= 768 && rightStretched ? 24 : 0;
            const context = `${variant || 'plain'}, ${direction}, ${width}px`;

            expect(getComputedStyle(carousel).marginRight, context).to.equal(`${expectedMargin}px`);
            expect(getComputedStyle(carousel).marginLeft, context).to.equal('0px');
            expect(section.getBoundingClientRect().right - carousel.getBoundingClientRect().right, context)
              .to.equal(expectedMargin);
            const featured = document.getElementById('featured-carousel');
            expect(getComputedStyle(featured).marginRight, context).to.equal(`${expectedMargin}px`);
            expect(getComputedStyle(featured).marginLeft, context).to.equal('0px');
            expect(featured.parentElement.getBoundingClientRect().right - featured.getBoundingClientRect().right, context)
              .to.equal(expectedMargin);
            ['.section', '.carousel-track', '.featured-sessions', '#featured-track', '.other-block', '#nested', '#nested-featured-carousel'].forEach((selector) => {
              expect(getComputedStyle(document.querySelector(selector)).marginRight, context).to.equal('0px');
            });
          });
        });
      }
    } finally {
      await setViewport(originalViewport);
    }
  });

  describe('theme', () => {
    function buildStandaloneCarousel({ dark = false } = {}) {
      document.body.innerHTML = '';
      const section = document.createElement('div');
      section.className = dark ? 'section dark' : 'section';
      section.innerHTML = `
        <div class="event-carousel"><div><div></div></div></div>
        <div class="event-card ratio-4-3">
          <div><div><picture><img src="/test/unit/mocks/media/session.jpg" alt="Session 1"></picture></div></div>
          <div><div><p>Session One</p><p>Description one</p></div></div>
        </div>
      `;
      document.body.append(section);
      return section.querySelector('.event-carousel');
    }

    it('sets no theme attribute in a section with no dark style metadata — pure CSS, nothing for JS to compute', async () => {
      const el = buildStandaloneCarousel();
      await init(el);

      expect(el.dataset.carouselTheme).to.equal(undefined);
      expect(el.classList.contains('dark-carousel')).to.equal(false);
    });

    it('leaves the carousel under its ancestor .section.dark for event-carousel.css to key off, with no card-level class added', async () => {
      const el = buildStandaloneCarousel({ dark: true });
      await init(el);

      expect(el.closest('.section.dark')).to.exist;
      expect(el.dataset.carouselTheme).to.equal(undefined);
      expect(el.classList.contains('dark-carousel')).to.equal(false);
    });

    it('leaves an authored dark-carousel class in place for event-carousel.css to key off', async () => {
      const el = buildStandaloneCarousel();
      el.classList.add('dark-carousel');
      await init(el);

      expect(el.classList.contains('dark-carousel')).to.equal(true);
      expect(el.dataset.carouselTheme).to.equal(undefined);
    });
  });
});
