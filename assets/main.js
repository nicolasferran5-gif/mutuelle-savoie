/* Bonne Cordée — scripts du site : menu, formulaires de demande, simulateur, check-up conformité. */
var CONFIG = {
  site: 'mutuelle-savoie.fr',
  marque: 'Bonne Cordée',
  emailjsPublicKey: 'O5AIQpxXdcsONBjCo',
  emailjsService: 'service_b1o3yyd',
  emailjsTemplate: 'template_4z3s4jd',
  preview: !!window.__bxPreview,
  telephone: '01 87 66 70 31',
  leadUrl: 'https://www.wealthwiseconseil.fr/api/lead'
};

(function () {
  /* Menu mobile */
  var btn = document.querySelector('.menu-btn'), nav = document.querySelector('.nav');
  if (btn && nav) btn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  /* Formulaires de demande */
  try { if (window.emailjs && !CONFIG.preview) emailjs.init({ publicKey: CONFIG.emailjsPublicKey }); } catch (e) {}
  document.querySelectorAll('form.lead-form').forEach(function (form) {
    var box = form.closest('.ticket');
    var msg = form.querySelector('.form-msg');
    var submit = form.querySelector('[type=submit]');
    var ref = 'BC-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    var refEl = box && box.querySelector('.ticket-ref');
    if (refEl) refEl.textContent = 'Fiche n° ' + ref;

    function val(name) {
      var el = form.elements[name]; if (!el) return '';
      if (el.length && !el.tagName) { for (var i = 0; i < el.length; i++) if (el[i].checked) return el[i].value; return ''; }
      return (el.value || '').trim();
    }
    function err(t, field) { msg.textContent = t; msg.hidden = false; if (field && form.elements[field]) form.elements[field].focus(); }

    form.addEventListener('submit', function (e) {
      e.preventDefault(); msg.hidden = true;
      var nom = val('nom'), email = val('email'), tel = val('tel');
      var consentEl = form.elements.consent, consent = consentEl && consentEl.checked;
      if (!nom) return err('Indiquez votre prénom et votre nom.', 'nom');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Vérifiez votre adresse e-mail : elle semble incomplète.', 'email');
      if (consent && tel.replace(/\D/g, '').length < 9) return err('Pour être rappelé(e), indiquez un numéro de téléphone valide.', 'tel');

      var when = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' });
      var consentText = form.querySelector('.consent-text') ? form.querySelector('.consent-text').textContent : '';
      var lines = [
        'Site source : ' + CONFIG.site + ' (' + CONFIG.marque + ')',
        'Référence : ' + ref,
        'Formulaire : ' + (form.dataset.origin || 'accueil'),
        'Type d\'établissement : ' + (val('type') || 'Non précisé'),
        'Besoin : ' + (val('besoin') || 'Non précisé'),
        'Nombre de salariés : ' + (val('salaries') || 'Non précisé'),
        'Code postal : ' + (val('cp') || 'Non renseigné'),
        'Échéance du contrat actuel : ' + (val('echeance') || 'Non renseignée'),
        'Message : ' + (val('message') || '—'),
        'Consentement au rappel téléphonique : ' + (consent ? 'OUI, le ' + when + ' (Europe/Paris). Texte accepté : « ' + consentText + ' »' : 'NON : répondre uniquement par e-mail, ne pas appeler.'),
        'Page : ' + location.href
      ];
      var params = {
        from_name: '[' + CONFIG.marque + '] ' + nom,
        email: email,
        telephone: tel || 'Non renseigné',
        entreprise: (val('etablissement') || 'Non renseigné') + ' — ' + (val('type') || 'Entreprise de montagne') + ' — via ' + CONFIG.site,
        salaries: val('salaries') || 'Non précisé',
        message: lines.join('\n'),
        reply_to: email
      };
      submit.disabled = true; var orig = submit.textContent; submit.textContent = 'Envoi en cours…';
      function ok() {
        form.hidden = true;
        var done = box.querySelector('.lead-done'); done.hidden = false;
        if (!consent) done.querySelector('.done-text').textContent = 'Un conseiller vous répond par e-mail sous 24 h ouvrées avec les premières pistes.';
        done.querySelector('.ref').textContent = 'Référence de votre demande : ' + ref + (CONFIG.preview ? ' · Aperçu : aucune demande envoyée' : '');
        if (window.gtag) try { gtag('event', 'generate_lead', { site: CONFIG.site }); } catch (e) {}
      }
      var lead = {
        site: CONFIG.site, marque: CONFIG.marque, from_name: nom,
        entreprise: val('etablissement'), siret: val('siret'),
        telephone: tel, email: email, type: val('type'), besoin: val('besoin'),
        salaries: val('salaries'), cp: val('cp'), contrat: val('contrat'),
        assureur: val('assureur'), echeance: val('echeance'),
        consentement: consent ? 'OUI, le ' + when + ' (Europe/Paris). Texte accepté : « ' + consentText + ' »' : 'NON : répondre uniquement par e-mail, ne pas appeler.',
        reference: ref, formulaire: form.dataset.origin || 'accueil',
        page: location.href, message: val('message'), website: val('website')
      };
      if (CONFIG.preview) { setTimeout(ok, 450); return; }
      function viaEmailjs() {
        if (!window.emailjs) return Promise.reject();
        return emailjs.send(CONFIG.emailjsService, CONFIG.emailjsTemplate, params);
      }
      Promise.resolve().then(function () {
        return fetch(CONFIG.leadUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) });
      }).then(function (r) {
        if (!r.ok) throw new Error('lead ' + r.status);
      }).catch(viaEmailjs).then(ok).catch(function () {
        submit.disabled = false; submit.textContent = orig;
        err('L\'envoi n\'a pas abouti. Réessayez dans un instant, ou appelez le ' + CONFIG.telephone + '.');
      });
    });
  });

  /* Simulateur de coût (montagne : mutuelle et prévoyance au tarif et au taux du contrat) */
  var sim = document.getElementById('simulateur');
  if (sim) {
    var PASS_M = 4005, CAD = 0.015, FS = 0.08;
    var eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
    var eur2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
    function n(id) { var v = parseFloat(String(document.getElementById(id).value).replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; }
    function calc() {
      var PREV = n('s-prev') / 100; var nc = Math.round(n('s-nc')), c = Math.round(n('s-c')), salNc = n('s-salnc'), salC = n('s-salc'), mut = n('s-mut');
      var part = Math.max(0.5, Math.min(n('s-part'), 100) / 100);
      var effectif = nc + c;
      var mutEmp = effectif * mut * part;
      var prevEmp = (nc * Math.min(salNc, PASS_M) + c * Math.min(salC, PASS_M)) * PREV * 0.5;
      var prevCEmp = c * Math.min(salC, PASS_M) * CAD;
      var base = mutEmp + prevEmp + prevCEmp;
      var fs = effectif >= 11 ? base * FS : 0;
      var mois = base + fs;
      document.getElementById('o-mois').textContent = eur.format(mois);
      document.getElementById('o-an').textContent = eur.format(mois * 12);
      document.getElementById('o-sal').textContent = eur2.format(mut * (1 - part) + Math.min(salNc, PASS_M) * PREV * 0.5);
      document.getElementById('o-detail').textContent = 'Dont mutuelle ' + eur.format(mutEmp) + ', prévoyance de branche ' + eur.format(prevEmp) +
        ', prévoyance cadres ' + eur.format(prevCEmp) + (fs ? ', forfait social ' + eur.format(fs) : ', pas de forfait social sous 11 salariés') + ' par mois.';
    }
    sim.addEventListener('input', calc); calc();
  }

  /* Check-up conformité */
  var chk = document.getElementById('checkup');
  if (chk) {
    function score() {
      var items = chk.querySelectorAll('.check-item'), answered = 0, issues = [];
      items.forEach(function (it) {
        var sel = it.querySelector('input:checked');
        if (sel) { answered++; if (sel.value === 'non') issues.push(it.dataset.fix); }
      });
      var out = document.getElementById('checkup-result');
      if (!answered) { out.hidden = true; return; }
      out.hidden = false;
      var title = out.querySelector('strong'), list = out.querySelector('ul'), p = out.querySelector('p');
      list.innerHTML = '';
      if (!issues.length) {
        title.textContent = answered === items.length ? 'Tout est en ordre. Bravo.' : 'Rien à signaler pour l\'instant.';
        p.textContent = answered === items.length ? 'Pensez à remettre votre contrat en concurrence tous les deux ou trois ans : à garanties égales, les écarts de prix sont fréquents.' : 'Répondez aux questions restantes pour un bilan complet.';
      } else {
        title.textContent = issues.length + (issues.length > 1 ? ' points à corriger' : ' point à corriger');
        p.textContent = 'Ce sont les écarts que l\'URSSAF ou un sinistre font apparaître. Nous pouvons les régler avec vous, gratuitement et sans engagement.';
        issues.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; list.appendChild(li); });
      }
    }
    chk.addEventListener('change', score);
  }
})();

/* ---- boost : formulaire en 2 étapes, barre d'appel sur mobile ---- */
(function () {
  document.querySelectorAll('form.lead-form').forEach(function (form) {
    var s1 = form.querySelector('.bx-step[data-s="1"]'), s2 = form.querySelector('.bx-step[data-s="2"]');
    if (!s1 || !s2) return;
    form.classList.add('js-steps'); form.dataset.step = '1';
    var lab = form.querySelector('.bx-steps span');
    function go(n) {
      form.dataset.step = String(n);
      if (lab) lab.textContent = 'Étape ' + n + ' sur 2';
      if (n === 2) { var f = s2.querySelector('input:not([type=hidden])'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }
      if (window.gtag && n === 2) try { gtag('event', 'form_step_2', { site: CONFIG.site }); } catch (e) {}
    }
    var next = form.querySelector('.bx-next'), back = form.querySelector('.bx-back');
    if (next) next.addEventListener('click', function () { go(2); });
    if (back) back.addEventListener('click', function () { go(1); });
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && form.dataset.step === '1' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); go(2); }
    });
  });
  var bar = document.querySelector('.bx-sticky');
  if (bar) {
    var forms = document.querySelectorAll('.ticket');
    var onScroll = function () {
      var show = window.scrollY > 500;
      forms.forEach(function (t) { var r = t.getBoundingClientRect(); if (r.top < window.innerHeight - 80 && r.bottom > 80) show = false; });
      bar.classList.toggle('on', show);
    };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }
})();

/* ---- boost : diagnostic express, progression de lecture ---- */
(function () {
  var box = document.querySelector('[data-quiz]');
  if (box) {
    var items = [].map.call(box.querySelectorAll('.bx-quiz-list li'), function (li) {
      return { q: li.querySelector('strong').textContent, t: li.dataset.t, x: li.dataset.x, na: li.dataset.na === '1' };
    });
    var ans = [], i = 0, view = document.createElement('div'); box.appendChild(view); box.classList.add('on');
    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
    function ask() {
      view.innerHTML = '';
      var top = el('div', 'bx-q-top'); top.appendChild(el('span', '', 'Question ' + (i + 1) + ' sur ' + items.length));
      var dots = el('div', 'bx-q-dots'); items.forEach(function (_, k) { var d = el('i', k <= i ? 'd' : ''); dots.appendChild(d); }); top.appendChild(dots);
      view.appendChild(top); view.appendChild(el('p', 'bx-q-text', items[i].q));
      var row = el('div', 'bx-q-ans');
      [['Oui', 'oui'], ['Non', 'non'], ['Je ne sais pas', 'nsp']].concat(items[i].na ? [['Pas de cadre', 'na']] : []).forEach(function (o) {
        var b = el('button', '', o[0]); b.type = 'button';
        b.addEventListener('click', function () { ans[i] = o[1]; i++; if (i < items.length) ask(); else result(); });
        row.appendChild(b);
      });
      view.appendChild(row);
    }
    function result() {
      var ok = ans.filter(function (a) { return a === 'oui' || a === 'na'; }).length, n = items.length, bad = n - ok;
      view.innerHTML = '';
      var res = el('div', 'bx-q-res'), C = 2 * Math.PI * 52;
      res.innerHTML = '<svg class="bx-ring" viewBox="0 0 132 132" role="img" aria-label="' + ok + ' point(s) sur ' + n + ' en règle"><circle class="bg" cx="66" cy="66" r="52"/><circle class="fg" cx="66" cy="66" r="52" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '"/><text x="66" y="76" text-anchor="middle">' + ok + '/' + n + '</text></svg>';
      var txt = el('div');
      txt.appendChild(el('h3', '', bad === 0 ? 'Tout semble en ordre.' : bad + ' point' + (bad > 1 ? 's' : '') + ' à vérifier'));
      txt.appendChild(el('p', '', bad === 0 ? 'Reste à savoir si vous payez le bon prix : un comparatif gratuit le dit en quelques jours.' : 'Rien de grave si on s\'en occupe maintenant. Un conseiller reprend ces points avec vous, gratuitement.'));
      res.appendChild(txt);
      var ul = el('ul', 'bx-q-issues');
      items.forEach(function (it, k) {
        var good = ans[k] === 'oui' || ans[k] === 'na', li = el('li', good ? 'ok' : '');
        li.appendChild(el('strong', '', (good ? 'En règle : ' : 'À vérifier : ') + it.t)); if (!good) li.appendChild(el('span', '', it.x)); ul.appendChild(li);
      });
      res.appendChild(ul);
      var cta = el('div', 'bx-q-cta'), go = el('a', 'btn btn-red', 'Faire vérifier ces points gratuitement'); go.href = '#etude';
      go.addEventListener('click', function () {
        var form = document.querySelector('#etude form.lead-form'); if (!form) return;
        var m = form.elements.message; if (!m) { m = document.createElement('input'); m.type = 'hidden'; m.name = 'message'; form.appendChild(m); }
        m.value = 'Diagnostic express : ' + items.map(function (it, k) { return it.t + ' = ' + ans[k]; }).join(' ; ');
        [].forEach.call(form.querySelectorAll('input[name=besoin]'), function (r) { if (/audit/i.test(r.value)) r.checked = true; });
      });
      var again = el('button', 'link', 'Recommencer'); again.type = 'button'; again.addEventListener('click', function () { ans = []; i = 0; ask(); });
      cta.appendChild(go); cta.appendChild(again); res.appendChild(cta); view.appendChild(res);
      setTimeout(function () { res.querySelector('.fg').setAttribute('stroke-dashoffset', C * (1 - ok / n)); }, 60);
      if (window.gtag) try { gtag('event', 'diagnostic_termine', { site: CONFIG.site, score: ok }); } catch (e) {}
    }
    ask();
  }
  var pr = document.querySelector('.bx-progress i'), art = document.querySelector('article');
  if (pr && art) {
    var upd = function () { var r = art.getBoundingClientRect(), tot = r.height - window.innerHeight; pr.style.width = Math.max(0, Math.min(100, tot > 0 ? (-r.top / tot) * 100 : 0)) + '%'; };
    window.addEventListener('scroll', upd, { passive: true }); upd();
  }
})();

/* ---- boost : situations types en onglets ---- */
(function () {
  var box = document.querySelector('[data-sits]'); if (!box) return;
  var arts = [].slice.call(box.querySelectorAll('.bx-sit')), tabs = document.createElement('div');
  tabs.className = 'bx-sit-tabs'; tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Situations types');
  function show(k) { arts.forEach(function (a, i) { a.classList.toggle('cur', i === k); tabs.children[i].setAttribute('aria-selected', i === k ? 'true' : 'false'); }); }
  arts.forEach(function (a, i) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = a.dataset.tag;
    b.addEventListener('click', function () { show(i); }); tabs.appendChild(b);
  });
  box.insertBefore(tabs, box.firstChild); box.classList.add('on'); show(0);
  box.addEventListener('click', function (e) {
    var go = e.target.closest('.bx-sit-go'); if (!go) return;
    var form = document.querySelector('#etude form.lead-form'); if (!form) return;
    var m = form.elements.message; if (!m) { m = document.createElement('input'); m.type = 'hidden'; m.name = 'message'; form.appendChild(m); }
    m.value = 'Situation type choisie : ' + go.dataset.sit;
  });
})();

/* ---- boost : recherche dans le lexique ---- */
(function () {
  var inp = document.querySelector('[data-lex]'); if (!inp) return;
  var terms = [].slice.call(document.querySelectorAll('.bx-term')), empty = document.querySelector('.bx-lex-empty');
  function norm(t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  inp.addEventListener('input', function () {
    var q = norm(inp.value.trim()), n = 0;
    terms.forEach(function (t) { var ok = !q || norm(t.textContent).indexOf(q) >= 0; t.hidden = !ok; if (ok) n++; });
    if (empty) empty.hidden = n > 0;
  });
})();

/* ---- boost : simulateur d'arrêt de travail (règles légales de maintien de salaire) ---- */
(function () {
  var box = document.querySelector('[data-arret]'); if (!box) return;
  var q = function (s) { return box.querySelector(s); };
  var day = q('[data-day]'), anc = q('[data-anc]');
  function calc() {
    var d = +day.value, a = +anc.value;
    var dur = a < 1 ? 0 : Math.min(90, 30 + 10 * Math.floor((a - 1) / 5));
    var secu = d >= 4 ? 50 : 0, total = secu, phase = '';
    if (a >= 1 && d >= 8 && d <= 7 + dur) { total = 90; phase = 'p1'; }
    else if (a >= 1 && d > 7 + dur && d <= 7 + 2 * dur) { total = 66.7; phase = 'p2'; }
    else if (d < 4) phase = 'carence';
    else if (a >= 1 && d < 8) phase = 'attente';
    else phase = 'fin';
    var emp = Math.max(0, total - secu), trou = 100 - total;
    q('[data-jour]').textContent = d;
    q('[data-b-secu]').style.width = secu + '%'; q('[data-b-emp]').style.width = emp + '%'; q('[data-b-trou]').style.width = trou + '%';
    var f = function (v) { return (Math.round(v * 10) / 10).toString().replace('.', ',') + ' %'; };
    q('[data-v-secu]').textContent = f(secu); q('[data-v-emp]').textContent = f(emp); q('[data-v-trou]').textContent = f(trou);
    var m = { carence: 'Jours 1 à 3 : délai de carence de la Sécurité sociale, le salarié ne perçoit rien sans prévoyance ni accord plus favorable.',
      attente: 'Jours 4 à 7 : seule la Sécurité sociale verse ses indemnités. Le complément de l\'employeur commence au 8e jour.',
      p1: 'L\'employeur complète jusqu\'à 90 % du salaire brut pendant ' + dur + ' jours. Une prévoyance peut lui rembourser ce coût.',
      p2: 'L\'employeur ne complète plus qu\'aux deux tiers du salaire brut, pendant ' + dur + ' jours.',
      fin: a < 1 ? 'Moins d\'un an d\'ancienneté : la loi n\'impose aucun complément à l\'employeur. Sans prévoyance, le salarié vit avec la moitié de son salaire.'
                 : 'Le maintien de salaire est terminé : sans prévoyance, le salarié ne perçoit plus que les indemnités de la Sécurité sociale.' };
    q('[data-msg]').textContent = m[phase];
  }
  day.addEventListener('input', calc); anc.addEventListener('change', calc); calc();
})();

/* ---- boost : calculateur de coût employeur, check-list ---- */
(function () {
  var box = document.querySelector('[data-calc]');
  if (box) {
    var q = function (s) { return box.querySelector(s); }, eur = function (v) { return v.toFixed(2).replace('.', ',') + ' \u20ac'; };
    var run = function () {
      var cot = Math.max(0, +q('[data-c-cot]').value || 0), part = +q('[data-c-part]').value, n = Math.max(1, Math.round(+q('[data-c-n]').value || 1));
      var emp = cot * part / 100, fs = n >= 11 ? emp * 0.08 : 0, tot = (emp + fs) * n;
      q('[data-c-pv]').textContent = part; q('[data-c-emp]').textContent = eur(emp);
      q('[data-c-fs]').textContent = n >= 11 ? eur(fs) + ' par salarié' : 'Non dû (moins de 11 salariés)';
      q('[data-c-tot]').textContent = eur(tot); q('[data-c-an]').textContent = eur(tot * 12);
      q('[data-c-sal]').textContent = eur(cot - emp); q('[data-c-csg]').textContent = eur(emp * 0.097);
    };
    box.addEventListener('input', run); run();
  }
  var ck = document.querySelector('[data-check]');
  if (ck) {
    var boxes = [].slice.call(ck.querySelectorAll('[data-ck]')), KEY = 'bx-checklist';
    var saved = []; try { saved = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) {}
    boxes.forEach(function (b) { if (saved.indexOf(b.dataset.ck) >= 0) b.checked = true; });
    var upd = function () {
      var on = boxes.filter(function (b) { return b.checked; }), n = on.length, t = boxes.length;
      ck.querySelector('[data-ck-n]').textContent = n + ' sur ' + t;
      ck.querySelector('[data-ck-bar]').style.width = (n / t * 100) + '%';
      ck.querySelector('[data-ck-msg]').textContent = n === t ? 'Dossier complet. Pensez à le revérifier chaque début d\'année.' : n === 0 ? 'Cochez les documents que vous avez sous la main.' : 'Il vous manque ' + (t - n) + ' document' + (t - n > 1 ? 's' : '') + '. Nous pouvons les préparer avec vous.';
      try { localStorage.setItem(KEY, JSON.stringify(on.map(function (b) { return b.dataset.ck; }))); } catch (e) {}
    };
    ck.addEventListener('change', upd); upd();
    ck.querySelector('[data-ck-print]').addEventListener('click', function () { window.print(); });
    ck.querySelector('[data-ck-reset]').addEventListener('click', function () { boxes.forEach(function (b) { b.checked = false; }); upd(); });
  }
})();

/* ---- mesure d'audience : événements clés (Vercel Web Analytics, sans cookie) ---- */
(function () {
  function track(name, data) { try { if (window.va) window.va('event', { name: name, data: data || {} }); } catch (e) {} }
  var page = location.pathname;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (h.indexOf('tel:') === 0) track('Clic telephone', { page: page });
    else if (h.indexOf('wa.me') > -1 || h.indexOf('whatsapp') > -1) track('Clic WhatsApp', { page: page });
    else if (h.indexOf('mailto:') === 0) track('Clic e-mail', { page: page });
    else if (h.indexOf('wealthwiseconseil.fr') > -1) track('Clic vers WealthWise', { page: page });
  });
  document.querySelectorAll('form.lead-form').forEach(function (form) {
    var origine = form.dataset.origin || 'accueil', vu2 = false, commence = false;
    form.addEventListener('input', function () { if (!commence) { commence = true; track('Formulaire commence', { page: page, formulaire: origine }); } });
    new MutationObserver(function () {
      if (form.dataset.step === '2' && !vu2) { vu2 = true; track('Formulaire etape 2', { page: page, formulaire: origine }); }
    }).observe(form, { attributes: true, attributeFilter: ['data-step'] });
    var box = form.closest('.ticket') || form.parentNode, done = box && box.querySelector('.lead-done');
    if (done) new MutationObserver(function () {
      if (!done.hidden) track('Demande envoyee', { page: page, formulaire: origine });
    }).observe(done, { attributes: true, attributeFilter: ['hidden'] });
  });
})();

/* ---- Google : bouton « Ajouter aux sources préférées » (pied de page + fin d'article) ---- */
(function () {
  if (window.__gps) return; window.__gps = 1;
  function box(theme, txt) {
    var d = document.createElement('div');
    d.className = 'gps';
    d.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 16px;text-align:center;line-height:1.4';
    var t = document.createElement('span');
    t.textContent = txt;
    t.style.cssText = 'font-size:.95rem';
    var b = document.createElement('div');
    b.setAttribute('google-add-preferred-source-btn', '');
    if (theme) b.setAttribute('data-theme', theme);
    d.appendChild(t); d.appendChild(b);
    return d;
  }
  var placed = false;
  var og = document.querySelector('meta[property="og:type"]');
  var isArticle = (og && og.getAttribute('content') === 'article') || /\/blog\/./.test(location.pathname);
  var foot = document.querySelector('footer');
  if (isArticle) {
    var a = box('', 'Cet article vous a été utile ? Retrouvez nos prochains articles en priorité dans Google.');
    a.style.margin = '40px auto 8px'; a.style.padding = '18px 20px'; a.style.maxWidth = '760px';
    a.style.border = '1px solid rgba(127,127,127,.25)'; a.style.borderRadius = '12px';
    var art = document.querySelector('article');
    if (art) { art.appendChild(a); placed = true; }
    else if (foot && foot.parentNode) { foot.parentNode.insertBefore(a, foot); placed = true; }
  }
  if (foot) {
    var f = box('dark', 'Retrouvez-nous en priorité dans Google :');
    f.style.padding = '0 20px 28px'; f.style.color = 'inherit';
    foot.insertBefore(f, foot.firstChild); placed = true;
  }
  if (!placed) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://news.google.com/swg/js/v1/publisher.js';
  document.head.appendChild(s);
})();
