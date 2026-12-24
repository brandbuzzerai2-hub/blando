if (!window.blandoStudio) {
  window.blandoStudio = true;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const editor = window.Shopify?.designMode;
  const define = (name, Class) => customElements.get(name) || customElements.define(name, Class);

  // Splits text into words so they can rise in one by one. Screen readers get the whole line.
  const split = (el) => {
    if (el.dataset.split) return;
    el.dataset.split = '1';
    const text = el.textContent.trim().replace(/[ \t]+/g, ' ');
    const label = document.createElement('span');
    label.className = 'visually-hidden';
    label.textContent = text;
    const show = document.createElement('span');
    show.setAttribute('aria-hidden', 'true');
    text.split(/(\s+)/).forEach((part) => {
      if (/^\s+$/.test(part)) return show.append(part);
      const word = document.createElement('span');
      word.className = 'bs-w';
      word.style.setProperty('--n', show.querySelectorAll('.bs-w').length);
      word.textContent = part;
      show.append(word);
    });
    el.replaceChildren(label, show);
  };
  const play = (el) => {
    if (calm.matches) return;
    el.classList.remove('is-play');
    void el.offsetWidth;
    el.classList.remove('is-hid');
    el.classList.add('is-play');
  };

  // Adds a variant to the cart and opens Dawn's own cart notification or drawer
  const addToCart = async (id, opener) => {
    const cart = document.querySelector('cart-notification') || document.querySelector('cart-drawer');
    const body = new FormData();
    body.append('id', id);
    body.append('quantity', '1');
    if (cart?.getSectionsToRender) {
      body.append('sections', cart.getSectionsToRender().map((s) => s.id));
      body.append('sections_url', location.pathname);
      cart.setActiveElement?.(opener);
    }
    const url = window.routes?.cart_add_url || '/cart/add';
    const res = await fetch(url, { method: 'POST', headers: { Accept: 'application/javascript', 'X-Requested-With': 'XMLHttpRequest' }, body });
    const data = await res.json();
    if (data.status) throw new Error(data.description || data.message);
    if (cart?.renderContents) {
      cart.classList.remove('is-empty');
      cart.renderContents(data);
    } else location.href = window.routes?.cart_url || '/cart';
    if (typeof publish === 'function' && typeof PUB_SUB_EVENTS !== 'undefined') publish(PUB_SUB_EVENTS.cartUpdate, { source: 'blando-studio', productVariantId: id, cartData: data });
  };

  define('bs-hero', class extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector('.bs-hero__track');
      this.slides = [...this.track.children];
      this.bars = [...this.querySelectorAll('.bs-bars button')];
      this.texts = this.slides.map((s) => [...s.querySelectorAll('h2, p')]);
      if (!calm.matches && !editor) this.texts.flat().forEach((el) => { split(el); el.classList.add('is-hid'); });
      this.bars.forEach((bar, i) => {
        bar.addEventListener('click', () => this.go(i));
        bar.addEventListener('animationend', () => this.go((this.at + 1) % this.slides.length));
      });
      this.addEventListener('shopify:block:select', (e) => this.go(this.slides.indexOf(e.target.closest('.bs-hero__slide'))));
      let x = null;
      this.addEventListener('pointerdown', (e) => { x = e.pointerType === 'mouse' ? null : e.clientX; });
      this.addEventListener('pointerup', (e) => {
        if (x === null || Math.abs(e.clientX - x) < 50) return;
        this.go((this.at + (e.clientX < x ? 1 : -1) + this.slides.length) % this.slides.length);
      });
      this.style.touchAction = 'pan-y';
      if (calm.matches || editor || this.slides.length < 2) this.classList.add('is-still');
      this.go(0);
    }
    go(i) {
      if (i < 0) return;
      this.at = i;
      this.track.style.transform = `translateX(${-100 * i}%)`;
      this.slides.forEach((s, n) => { s.inert = n !== i; });
      this.bars.forEach((bar, n) => {
        bar.classList.remove('is-on');
        void bar.offsetWidth;
        bar.classList.toggle('is-done', n < i);
        bar.classList.toggle('is-on', n === i);
        bar.setAttribute('aria-current', String(n === i));
      });
      if (this.classList.contains('is-still')) return;
      this.texts.forEach((list, n) => list.forEach((el) => {
        el.classList.add('is-hid');
        el.classList.remove('is-play');
        if (n === i) setTimeout(() => this.at === i && play(el), 350);
      }));
    }
  });

  define('bs-card', class extends HTMLElement {
    connectedCallback() {
      const strip = this.querySelector('.bs-card__strip');
      const total = strip?.children.length || 0;
      let at = 0;
      const go = (n) => {
        at = (n + total) % total;
        [...strip.children].forEach((img) => { img.loading = 'eager'; });
        strip.style.transform = `translateX(${-100 * at}%)`;
      };
      this.querySelector('.bs-round--prev')?.addEventListener('click', () => go(at - 1));
      this.querySelector('.bs-round--next')?.addEventListener('click', () => go(at + 1));
      if (total > 1 && matchMedia('(hover: hover)').matches) {
        this.addEventListener('mouseenter', () => at === 0 && go(1));
        this.addEventListener('mouseleave', () => go(0));
      }
      const msg = this.querySelector('.bs-card__msg');
      this.querySelectorAll('[data-add]').forEach((btn) => btn.addEventListener('click', async () => {
        if (btn.dataset.busy) return;
        const label = btn.textContent;
        btn.dataset.busy = '1';
        btn.textContent = '…';
        try {
          await (window.bsPreviewAdd || addToCart)(btn.dataset.add, btn);
          btn.textContent = '✓';
          msg.textContent = 'Added to cart';
        } catch (e) {
          btn.textContent = '!';
          btn.title = e.message;
          msg.textContent = e.message;
        }
        btn.classList.add('is-done');
        setTimeout(() => { btn.textContent = label; btn.classList.remove('is-done'); delete btn.dataset.busy; }, 1500);
      }));
    }
  });

  define('bs-rail', class extends HTMLElement {
    connectedCallback() {
      const rail = this.querySelector('.bs-rail');
      const [prev, next] = this.querySelectorAll('.bs-next');
      const update = () => {
        prev.hidden = rail.scrollLeft < 8;
        next.hidden = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
      };
      const move = (d) => rail.scrollBy({ left: d * rail.clientWidth * 0.75, behavior: calm.matches ? 'auto' : 'smooth' });
      prev.addEventListener('click', () => move(-1));
      next.addEventListener('click', () => move(1));
      rail.addEventListener('scroll', update, { passive: true });
      new ResizeObserver(update).observe(rail);
    }
  });

  // Videos play while they are on screen, unless the visitor paused them or prefers less motion
  define('bs-video', class extends HTMLElement {
    connectedCallback() {
      const video = this.querySelector('video');
      const button = this.querySelector('.bs-vid__btn');
      if (!video || this.watch) return;
      video.muted = true;
      let stopped = calm.matches;
      video.addEventListener('play', () => this.classList.add('is-on'));
      video.addEventListener('pause', () => this.classList.remove('is-on'));
      button.addEventListener('click', () => {
        stopped = !video.paused;
        if (stopped) video.pause(); else video.play().catch(() => {});
      });
      this.watch = new IntersectionObserver(([e]) => {
        if (e.isIntersecting && !stopped) video.play().catch(() => {});
        else if (!e.isIntersecting) video.pause();
      }, { threshold: 0.3 });
      this.watch.observe(this);
    }
    disconnectedCallback() { this.watch?.disconnect(); this.watch = null; }
  });

  define('bs-sort', class extends HTMLElement {
    connectedCallback() {
      this.addEventListener('change', () => (window.bsPreviewSort ? window.bsPreviewSort(this) : this.querySelector('form').submit()));
    }
  });

  // Reviews drift slowly, pause on hover, and can be moved with the arrows
  define('bs-reviews', class extends HTMLElement {
    connectedCallback() {
      const track = this.querySelector('.bs-rev__track');
      const cards = [...track.children];
      if (!cards.length || calm.matches || editor) { this.querySelectorAll('.bs-rev__btn').forEach((b) => b.remove()); track.parentElement.style.overflowX = 'auto'; return; }
      const gap = 24;
      const one = () => cards[0].offsetWidth + gap;
      const copies = Math.ceil((innerWidth * 2) / (one() * cards.length)) + 1;
      for (let c = 0; c < copies; c += 1) cards.forEach((card) => {
        const copy = card.cloneNode(true);
        copy.setAttribute('aria-hidden', 'true');
        copy.inert = true;
        track.append(copy);
      });
      let x = 0, goal = 0, hold = false, seen = false, last = 0;
      this.addEventListener('mouseenter', () => { hold = true; });
      this.addEventListener('mouseleave', () => { hold = false; });
      this.addEventListener('focusin', () => { hold = true; });
      this.addEventListener('focusout', () => { hold = false; });
      const [prev, next] = this.querySelectorAll('.bs-rev__btn');
      prev.addEventListener('click', () => { goal -= one(); });
      next.addEventListener('click', () => { goal += one(); });
      const step = (t) => {
        if (!seen || !this.isConnected) return;
        const dt = Math.min(t - last, 50);
        last = t;
        if (!hold) x += dt * 0.03;
        const ease = goal * Math.min(1, dt * 0.008);
        x += ease;
        goal -= ease;
        const loop = one() * cards.length;
        x = ((x % loop) + loop) % loop;
        track.style.transform = `translate3d(${-x}px, 0, 0)`;
        requestAnimationFrame(step);
      };
      new IntersectionObserver(([e]) => {
        const was = seen;
        seen = e.isIntersecting;
        if (seen && !was) { last = performance.now(); requestAnimationFrame(step); }
      }).observe(this);
    }
  });

  define('bs-categories', class extends HTMLElement {
    connectedCallback() {
      this.items = [...this.querySelectorAll('.bs-cat__item')];
      this.panels = [...this.querySelectorAll('.bs-cat__panel')];
      this.now = this.querySelector('[data-now]');
      this.bar = this.querySelector('.bs-cat__bar i');
      this.shop = this.querySelector('.bs-glass');
      if (!calm.matches && !editor) this.items.forEach(split);
      this.onScroll = () => {
        const box = this.getBoundingClientRect();
        if (box.bottom < 0 || box.top > innerHeight) return;
        const h = this.panels[0].offsetHeight;
        this.set(Math.max(0, Math.min(this.panels.length - 1, Math.round(-box.top / h))));
        if (calm.matches) return;
        this.panels.forEach((p, i) => {
          const off = Math.max(-1, Math.min(1, (box.top + i * h) / h));
          p.style.setProperty('--bs-move', `${off * -5}%`);
        });
      };
      addEventListener('scroll', this.onScroll, { passive: true });
      this.items.forEach((a, i) => a.addEventListener('focus', () => a.matches(':focus-visible') && scrollTo({ top: scrollY + this.getBoundingClientRect().top + i * this.panels[0].offsetHeight })));
      this.set(0);
      this.onScroll();
    }
    disconnectedCallback() { removeEventListener('scroll', this.onScroll); }
    set(i) {
      if (this.at === i) return;
      this.at = i;
      this.items.forEach((a, n) => a.classList.toggle('is-on', n === i));
      play(this.items[i]);
      this.now.textContent = i + 1;
      this.bar.style.setProperty('--bs-left', `${100 - (i / this.panels.length) * 100}%`);
      this.shop.href = this.items[i].href;
    }
  });

  define('bs-cycle', class extends HTMLElement {
    connectedCallback() {
      const words = [...this.children];
      let i = 0;
      words[0]?.classList.add('is-on');
      if (words.length < 2 || calm.matches) return;
      this.timer = setInterval(() => {
        words[i].classList.remove('is-on');
        i = (i + 1) % words.length;
        words[i].classList.add('is-on');
      }, 2200);
    }
    disconnectedCallback() { clearInterval(this.timer); }
  });

  define('bs-product', class extends HTMLElement {
    connectedCallback() {
      const view = this.querySelector('.bs-pdp__view');
      const thumbs = [...this.querySelectorAll('.bs-pdp__thumbs button')];
      const shots = view ? [...view.children] : [];
      const count = this.querySelector('[data-count]');
      let at = 0;
      const down = () => view.scrollHeight > view.clientHeight + 4;
      const go = (i) => {
        const n = (i + shots.length) % shots.length;
        const how = { behavior: calm.matches ? 'auto' : 'smooth' };
        view.scrollTo(down() ? { top: n * view.clientHeight, ...how } : { left: n * view.clientWidth, ...how });
      };
      const mark = () => {
        at = Math.round(down() ? view.scrollTop / view.clientHeight : view.scrollLeft / view.clientWidth);
        thumbs.forEach((t, i) => t.setAttribute('aria-current', String(i === at)));
        if (count) count.textContent = `${at + 1} / ${shots.length}`;
      };
      if (view) {
        view.addEventListener('scroll', mark, { passive: true });
        thumbs.forEach((t, i) => t.addEventListener('click', () => go(i)));
        this.querySelector('[data-prev]')?.addEventListener('click', () => go(at - 1));
        this.querySelector('[data-next]')?.addEventListener('click', () => go(at + 1));
        mark();
      }
      const form = this.querySelector('form[action*="/cart/add"], form[data-preview]');
      const data = this.querySelector('[data-variants]');
      if (!form || !data) return;
      const variants = JSON.parse(data.textContent);
      const id = form.querySelector('[name="id"]');
      const btn = form.querySelector('.bs-atc');
      const pick = () => {
        const chosen = [...this.querySelectorAll('.bs-opts input:checked')].map((i) => i.value);
        const v = variants.find((x) => chosen.every((c, i) => x.options[i] === c));
        btn.disabled = !v?.available;
        btn.querySelector('[data-label]').textContent = !v ? btn.dataset.none : v.available ? btn.dataset.add : btn.dataset.sold;
        if (!v) return;
        id.value = v.id;
        id.dispatchEvent(new Event('change', { bubbles: true }));
        this.querySelectorAll('[data-price]').forEach((el) => { el.textContent = v.price; });
        const was = this.querySelector('[data-was]');
        if (was) was.textContent = v.was || '';
        if (v.shot >= 0 && shots[v.shot]) go(v.shot);
        if (!form.dataset.preview) {
          const url = new URL(location.href);
          url.searchParams.set('variant', v.id);
          history.replaceState({}, '', url);
        }
      };
      this.querySelectorAll('.bs-opts input').forEach((i) => i.addEventListener('change', pick));
      const msg = this.querySelector('[data-error]');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        btn.disabled = true;
        msg.textContent = '';
        try {
          await (window.bsPreviewAdd || addToCart)(id.value, btn);
          const label = btn.querySelector('[data-label]');
          const text = label.textContent;
          label.textContent = '✓ Added';
          setTimeout(() => { label.textContent = text; }, 1600);
        } catch (err) { msg.textContent = err.message; }
        btn.disabled = false;
      });
    }
  });

  // Banner text and questions
  const seen = new IntersectionObserver((list) => list.forEach((e) => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    play(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  window.blandoStudioStart = (root = document) => {
    if (!calm.matches && !editor) root.querySelectorAll('[data-words]').forEach((el) => { split(el); el.classList.add('is-hid'); seen.observe(el); });
    root.querySelectorAll('.bs-faq details').forEach((d) => {
      if (d.dataset.ready) return;
      d.dataset.ready = '1';
      d.classList.toggle('is-open', d.open);
      d.querySelector('summary').addEventListener('click', (e) => {
        e.preventDefault();
        if (d.classList.contains('is-open')) {
          d.classList.remove('is-open');
          setTimeout(() => { if (!d.classList.contains('is-open')) d.open = false; }, calm.matches ? 0 : 400);
        } else {
          d.open = true;
          requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
        }
      });
    });
  };
  window.blandoStudioStart();
  document.addEventListener('shopify:section:load', (e) => window.blandoStudioStart(e.target));
}
