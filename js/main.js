/* Saltmarsh — interactions. Vanilla JS, no dependencies. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Open / closed status + today's hours ---------- */
  // [open, close] in 24h, index 0 = Sunday
  const hours = [[12, 21], null, [17, 22], [17, 22], [17, 22], [17, 23], [17, 23]];
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const fmt = (h) => (h === 12 ? '12pm' : h > 12 ? `${h - 12}pm` : `${h}am`);
  const statusEl = $('[data-open-status]');
  const updateStatus = () => {
    const now = new Date();
    const d = now.getDay();
    const today = hours[d];
    const h = now.getHours() + now.getMinutes() / 60;
    if (today && h >= today[0] && h < today[1]) {
      statusEl.textContent = `Open now until ${fmt(today[1])}`;
    } else if (today && h < today[0]) {
      statusEl.textContent = `Opens today at ${fmt(today[0])}`;
    } else {
      let n = (d + 1) % 7;
      while (!hours[n]) n = (n + 1) % 7;
      statusEl.textContent = `Closed · opens ${n === (d + 1) % 7 ? 'tomorrow' : names[n]} at ${fmt(hours[n][0])}`;
    }
    const rowIndex = d === 1 ? 0 : d === 0 ? 3 : d <= 4 ? 1 : 2;
    $$('.hours > div').forEach((row, i) => row.classList.toggle('is-today', i === rowIndex));
  };
  updateStatus();
  setInterval(updateStatus, 60_000);

  /* ---------- Catch board: landing times ---------- */
  $$('.board__row[data-landed]').forEach((row) => {
    $('[data-ago]', row).textContent = `Landed ${row.dataset.landed}am`;
  });

  /* ---------- Nav: solid after scrolling, hides on scroll down past hero ---------- */
  const nav = $('[data-nav]');
  const hero = $('.hero');
  let lastY = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-solid', y > hero.offsetHeight - 80);
    nav.classList.toggle('is-hidden', y > hero.offsetHeight && y > lastY && !document.body.classList.contains('menu-open'));
    lastY = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const links = $$('.nav__links a');
  const sectionObs = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === `#${e.target.id}`));
    }),
    { rootMargin: '-45% 0px -50% 0px' }
  );
  ['catch', 'menu', 'story', 'visit'].forEach((id) => sectionObs.observe(document.getElementById(id)));

  /* ---------- Mobile menu ---------- */
  const toggle = $('[data-menu-toggle]');
  const sheet = $('[data-mobile-menu]');
  const setMenu = (open) => {
    toggle.setAttribute('aria-expanded', open);
    $('.sr-only', toggle).textContent = open ? 'Close menu' : 'Open menu';
    document.body.classList.toggle('menu-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      sheet.hidden = false;
      requestAnimationFrame(() => sheet.classList.add('is-open'));
      nav.classList.remove('is-hidden');
    } else {
      sheet.classList.remove('is-open');
      setTimeout(() => { if (!sheet.classList.contains('is-open')) sheet.hidden = true; }, reduced ? 0 : 300);
    }
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  $$('a', sheet).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheet.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });

  /* ---------- Scroll reveals ---------- */
  const revealTargets = ['.section__head', '.board', '.menu__side', '.story__photo', '.story__text', '.reviews__grid', '.book__intro', '.form'];
  revealTargets.forEach((s) => $$(s).forEach((el) => el.setAttribute('data-reveal', '')));
  if (reduced || !('IntersectionObserver' in window)) {
    $$('[data-reveal]').forEach((el) => el.classList.add('is-in'));
  } else {
    const revealObs = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); revealObs.unobserve(e.target); } }),
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    $$('[data-reveal]').forEach((el) => revealObs.observe(el));
  }

  /* ---------- Menu tabs (WAI-ARIA tabs pattern) ---------- */
  const tabs = $$('[data-tab]');
  const selectTab = (tab, focus = false) => {
    const key = tab.dataset.tab;
    tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    $$('[data-panel]').forEach((p) => {
      const on = p.dataset.panel === key;
      p.hidden = !on;
      p.classList.toggle('is-active', on);
      if (on) $$('li', p).forEach((li, i) => li.style.setProperty('--i', i));
    });
    $$('[data-menu-photos] img').forEach((im) => im.classList.toggle('is-active', im.dataset.for === key));
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', (e) => {
      const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (dir) { e.preventDefault(); selectTab(tabs[(i + dir + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); selectTab(tabs[0], true); }
      if (e.key === 'End') { e.preventDefault(); selectTab(tabs[tabs.length - 1], true); }
    });
  });

  /* ---------- Booking form ---------- */
  const form = $('[data-form]');
  const guestsOut = $('[data-guests]');
  const minus = $('[data-step="-1"]');
  const plus = $('[data-step="1"]');
  let guests = 2;
  const setGuests = (n) => {
    guests = Math.max(1, Math.min(8, n));
    guestsOut.textContent = guests;
    minus.disabled = guests === 1;
    plus.disabled = guests === 8;
  };
  [minus, plus].forEach((b) => b.addEventListener('click', () => setGuests(guests + Number(b.dataset.step))));

  const dateInput = $('[data-date]');
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayD = new Date();
  dateInput.min = iso(todayD);
  const maxD = new Date(todayD); maxD.setDate(maxD.getDate() + 60);
  dateInput.max = iso(maxD);
  const next = new Date(todayD);
  while (!hours[next.getDay()]) next.setDate(next.getDate() + 1);
  dateInput.value = iso(next);

  const err = $('[data-form-error]');
  const body = $('[data-form-body]');
  const done = $('[data-form-done]');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
    const name = $('#name');
    const email = $('#email');
    const problems = [];
    const picked = new Date(`${dateInput.value}T12:00`);
    if (!dateInput.value) problems.push([dateInput, 'Choose a date for your visit.']);
    else if (!hours[picked.getDay()]) problems.push([dateInput, 'We’re closed on Mondays. Please choose another day.']);
    if (!name.value.trim()) problems.push([name, 'Add the name the booking should be under.']);
    if (!/^\S+@\S+\.\S+$/.test(email.value)) problems.push([email, 'Add an email address so we can send your confirmation.']);
    if (problems.length) {
      problems.forEach(([el]) => el.classList.add('is-invalid'));
      err.textContent = problems[0][1];
      problems[0][0].focus();
      return;
    }
    err.textContent = '';
    const time = $('input[name="time"]:checked', form).value;
    const when = picked.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    $('[data-form-summary]').textContent =
      `${guests} ${guests === 1 ? 'guest' : 'guests'} on ${when} at ${time}, under ${name.value.trim()}. A confirmation is on its way to ${email.value}.`;
    body.hidden = true;
    done.hidden = false;
    done.focus();
  });
  $('[data-form-reset]').addEventListener('click', () => {
    form.reset();
    dateInput.value = iso(next);
    setGuests(2);
    done.hidden = true;
    body.hidden = false;
    $('#name').focus();
  });
  setGuests(2);

  $('[data-year]').textContent = new Date().getFullYear();
})();
