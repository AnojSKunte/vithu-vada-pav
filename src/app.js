// Vithu Vada Pav: the order cart and the office-order form.
// No server and no tracking: the order is turned into a WhatsApp message that the customer sends themselves.
// The only thing kept is this tab's cart (sessionStorage), so a refresh doesn't empty it.
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const site = JSON.parse($('#site-data').textContent);
  const outlets = new Map(site.outlets.map((o) => [o.id, o]));
  const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;
  const cart = new Map(JSON.parse(sessionStorage.getItem('vvp-cart') || '[]'));

  const bar = $('#cart-bar');
  const sheet = $('#order-sheet');
  const lines = $('#order-lines');
  const announce = $('#announce');

  const totals = () => {
    let count = 0;
    let sum = 0;
    for (const item of cart.values()) { count += item.qty; sum += item.qty * item.price; }
    return { count, sum };
  };
  const save = () => sessionStorage.setItem('vvp-cart', JSON.stringify([...cart]));

  function renderBar(bump = false) {
    const { count, sum } = totals();
    bar.hidden = count === 0;
    document.body.classList.toggle('has-cart', count > 0);
    $('#cart-count').textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
    $('#cart-total').textContent = rupees(sum);
    if (bump) {
      const btn = bar.querySelector('.cart-open');
      btn.classList.remove('cart-bump');
      void btn.offsetWidth; // restart the animation
      btn.classList.add('cart-bump');
    }
  }

  function add(id, name, price) {
    const item = cart.get(id) || { name, price, qty: 0 };
    item.qty += 1;
    cart.set(id, item);
    save();
    renderBar(true);
    const { count, sum } = totals();
    announce.textContent = `Added ${name}. ${count} ${count === 1 ? 'item' : 'items'}, ${rupees(sum)}.`;
  }

  function setQty(id, qty) {
    const item = cart.get(id);
    if (!item) return;
    if (qty <= 0) cart.delete(id); else item.qty = qty;
    save();
    renderBar();
    renderLines();
    if (cart.size === 0) closeSheet();
  }

  function renderLines() {
    lines.replaceChildren();
    for (const [id, item] of cart) {
      const li = document.createElement('li');
      li.className = 'order-line';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = item.name;
      const qty = document.createElement('span');
      qty.className = 'qty';
      qty.innerHTML = '<button type="button" data-step="-1">−</button><output></output><button type="button" data-step="1">+</button>';
      qty.querySelector('output').textContent = item.qty;
      qty.querySelectorAll('button').forEach((b) => {
        b.dataset.id = id;
        b.setAttribute('aria-label', `${b.dataset.step === '1' ? 'One more' : 'One less'} ${item.name}`);
      });
      const total = document.createElement('span');
      total.className = 'line-total';
      total.textContent = rupees(item.qty * item.price);
      li.append(name, qty, total);
      lines.append(li);
    }
    $('#order-total').textContent = rupees(totals().sum);
  }

  function openSheet() {
    renderLines();
    const saved = localStorage.getItem('vvp-outlet');
    if (saved) { const radio = sheet.querySelector(`input[name="outlet"][value="${saved}"]`); if (radio) radio.checked = true; }
    $('#message-preview').hidden = true;
    sheet.querySelector('.form-error').hidden = true;
    document.body.classList.add('sheet-open');
    sheet.showModal();
  }
  function closeSheet() {
    if (sheet.open) sheet.close();
  }
  sheet.addEventListener('close', () => document.body.classList.remove('sheet-open'));
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); }); // tap outside

  // WhatsApp: open the chat if the outlet's number is set, otherwise show the message as a preview.
  function send(outletId, text, previewBox) {
    const outlet = outlets.get(outletId);
    const digits = (outlet?.whatsapp || '').replace(/\D/g, '');
    if (digits) {
      window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      return true;
    }
    previewBox.hidden = false;
    previewBox.querySelector('pre').textContent = text;
    previewBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return false;
  }

  function showError(form, msg) {
    const el = form.querySelector('.form-error');
    el.textContent = msg;
    el.hidden = !msg;
  }

  // Adding items (menu rows, style chips, signature cards)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    add(btn.dataset.id, btn.dataset.name, Number(btn.dataset.price));
    btn.classList.add('added');
    clearTimeout(btn._t);
    btn._t = setTimeout(() => btn.classList.remove('added'), 900);
  });

  bar.querySelector('.cart-open').addEventListener('click', openSheet);
  lines.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-step]');
    if (!b) return;
    const item = cart.get(b.dataset.id);
    if (item) setQty(b.dataset.id, item.qty + Number(b.dataset.step));
  });

  $('#send-order').addEventListener('click', () => {
    const form = $('#order-form');
    const outletId = form.querySelector('input[name="outlet"]:checked')?.value;
    if (!outletId) return showError(form, 'Pick the outlet you’ll collect from.');
    showError(form, '');
    localStorage.setItem('vvp-outlet', outletId);
    const outlet = outlets.get(outletId);
    const name = form.elements.name.value.trim();
    const note = form.elements.note.value.trim();
    const rows = [...cart.values()].map((i) => `${i.qty} × ${i.name} (${rupees(i.qty * i.price)})`);
    const text = [
      `Hello ${site.name}, ${outlet.name}!`,
      'I’d like to order:',
      ...rows,
      `Total: ${rupees(totals().sum)}`,
      name && `Name: ${name}`,
      note && `Note: ${note}`,
      '(Sent from the website)',
    ].filter(Boolean).join('\n');
    send(outletId, text, $('#message-preview'));
  });

  // Office and party orders
  const office = $('#office-form');
  const dateInput = office.elements.date;
  dateInput.min = new Date().toISOString().slice(0, 10);
  const officePreview = document.createElement('div');
  officePreview.className = 'message-preview';
  officePreview.hidden = true;
  officePreview.innerHTML = '<p class="preview-note">This outlet’s WhatsApp number isn’t added yet. This is the message the outlet will receive:</p><pre></pre>';
  office.append(officePreview);

  office.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = office.elements;
    const missing = [];
    if (!f.name.value.trim()) missing.push('your name');
    if (!f.date.value) missing.push('the date');
    if (!(Number(f.people.value) > 0)) missing.push('how many people');
    if (missing.length) return showError(office, `Please add ${missing.join(', ')}.`);
    if (!f.consent.checked) return showError(office, 'Please tick the box so we can send your request on WhatsApp.');
    showError(office, '');
    const outlet = outlets.get(f.outlet.value);
    const when = new Date(`${f.date.value}T${f.time.value || '12:00'}`);
    const day = when.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const text = [
      `Hello ${site.name}, ${outlet.name}!`,
      'Office / party order request:',
      `Name: ${f.name.value.trim()}`,
      f.company.value.trim() && `Company: ${f.company.value.trim()}`,
      `Date: ${day}${f.time.value ? `, ${when.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}`,
      `People: ${f.people.value}`,
      f.wish.value.trim() && `Would like: ${f.wish.value.trim()}`,
      'Please call me back with a plan and a price.',
      '(Sent from the website)',
    ].filter(Boolean).join('\n');
    send(outlet.id, text, officePreview);
  });

  // Menu chips: mark the section in view
  const chips = new Map([...document.querySelectorAll('.chip')].map((c) => [c.getAttribute('href').slice(1), c]));
  const row = document.querySelector('.chips-row');
  if ('IntersectionObserver' in window && chips.size) {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        chips.forEach((c) => c.removeAttribute('aria-current'));
        const chip = chips.get(en.target.id);
        if (chip) {
          chip.setAttribute('aria-current', 'true');
          row.scrollTo({ left: chip.offsetLeft - 16, behavior: 'smooth' });
        }
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('.menu-section').forEach((s) => io.observe(s));
  }

  // The dabeli film: nothing loads until someone asks to watch it. It plays once, rests on the finished dabeli,
  // and "Add to order" inside it adds the dabeli and closes the film so the cart bar shows.
  const film = $('#film');
  if (film) {
    const video = film.querySelector('video');
    const again = film.querySelector('.film-again');
    const play = () => {
      again.hidden = true;
      video.currentTime = 0;
      video.play().catch(() => { again.hidden = false; });
    };
    const toggle = () => {
      if (video.paused) { again.hidden = true; video.play().catch(() => { again.hidden = false; }); } else video.pause();
    };
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-film]')) return;
      if (!video.getAttribute('src')) { video.poster = video.dataset.poster; video.src = video.dataset.src; }
      document.body.classList.add('sheet-open');
      film.showModal();
      play();
    });
    video.addEventListener('ended', () => { again.hidden = false; });
    video.addEventListener('click', toggle);
    video.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); }
    });
    again.addEventListener('click', play);
    film.addEventListener('click', (e) => {
      if (e.target === film || e.target.closest('[data-film-close]')) film.close();
      else if (e.target.closest('[data-add]')) setTimeout(() => film.close(), 450);
    });
    film.addEventListener('close', () => { video.pause(); document.body.classList.remove('sheet-open'); });
  }

  renderBar();
})();
