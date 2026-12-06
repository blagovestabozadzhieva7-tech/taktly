/* Taktly Webshop – Demo-Logik (kein Backend, alles gemockt)
   Warenkorb und Cookie-Einwilligung werden im localStorage des Browsers gespeichert. */
(function () {
  "use strict";

  // ---------- Produktkatalog ----------
  var PLANS = {
    free:     { name: "Free",     monthly: 0,  yearly: 0 },
    team:     { name: "Team",     monthly: 39, yearly: 390 },
    business: { name: "Business", monthly: 99, yearly: 990 }
  };
  var ADDONS = {
    setup:    { name: "Einrichtungspaket", price: 199, unit: "einmalig" },
    training: { name: "Online-Schulung (2 Std.)", price: 149, unit: "einmalig" },
    terminal: { name: "Terminal-Lizenz (je Gerät)", price: 9, unit: "pro Monat" }
  };
  var VAT = 0.20; // österreichische Umsatzsteuer

  var euro = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });

  // ---------- Speicher (mit Fehlerbehandlung) ----------
  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* Speicher nicht verfügbar */ }
  }

  function getCart() { return load("tw-cart", { plan: null, addons: {} }); }
  function setCart(c) { save("tw-cart", c); updateCount(); }

  function cartItemCount(c) {
    var n = c.plan ? 1 : 0;
    Object.keys(c.addons).forEach(function (k) { n += c.addons[k]; });
    return n;
  }

  function updateCount() {
    var el = document.getElementById("cart-count");
    if (!el) return;
    var n = cartItemCount(getCart());
    el.textContent = n;
    var link = el.closest("a");
    if (link) link.setAttribute("aria-label", "Warenkorb, " + n + (n === 1 ? " Artikel" : " Artikel"));
  }

  function announce(id, text) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = "";
    window.setTimeout(function () { el.textContent = text; }, 50);
  }

  // ---------- Preisseite ----------
  function initPricing() {
    var radios = document.querySelectorAll('input[name="period"]');
    if (!radios.length) return;

    function period() {
      var p = document.querySelector('input[name="period"]:checked');
      return p ? p.value : "monthly";
    }
    function render() {
      var p = period();
      document.querySelectorAll("[data-plan-price]").forEach(function (el) {
        var plan = PLANS[el.getAttribute("data-plan-price")];
        var val = plan[p];
        el.innerHTML = euro.format(val) + " <small>" + (p === "monthly" ? "pro Monat" : "pro Jahr") + ", netto</small>";
      });
    }
    radios.forEach(function (r) { r.addEventListener("change", render); });
    render();

    document.querySelectorAll("[data-add-plan]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-add-plan");
        var c = getCart();
        var replaced = c.plan && c.plan.id !== id;
        c.plan = { id: id, period: period() };
        setCart(c);
        announce("cart-status",
          "Tarif " + PLANS[id].name + " (" + (period() === "monthly" ? "monatlich" : "jährlich") + ") liegt im Warenkorb" +
          (replaced ? " und ersetzt den bisherigen Tarif." : "."));
      });
    });
    document.querySelectorAll("[data-add-addon]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-add-addon");
        var c = getCart();
        c.addons[id] = (c.addons[id] || 0) + 1;
        setCart(c);
        announce("cart-status", ADDONS[id].name + " wurde in den Warenkorb gelegt.");
      });
    });
  }

  // ---------- Warenkorb ----------
  function cartLines(c) {
    var lines = [];
    if (c.plan && PLANS[c.plan.id]) {
      var pl = PLANS[c.plan.id];
      lines.push({ key: "plan", name: "Tarif " + pl.name, billing: c.plan.period === "monthly" ? "monatlich" : "jährlich",
        qty: 1, price: pl[c.plan.period], editable: false });
    }
    Object.keys(c.addons).forEach(function (id) {
      if (!ADDONS[id] || c.addons[id] < 1) return;
      lines.push({ key: id, name: ADDONS[id].name, billing: ADDONS[id].unit, qty: c.addons[id],
        price: ADDONS[id].price * c.addons[id], editable: true });
    });
    return lines;
  }

  function totals(lines) {
    var net = lines.reduce(function (s, l) { return s + l.price; }, 0);
    var vat = Math.round(net * VAT * 100) / 100;
    return { net: net, vat: vat, gross: net + vat };
  }

  function initCart() {
    var box = document.getElementById("cart");
    if (!box) return;

    function render() {
      var c = getCart();
      var lines = cartLines(c);
      if (!lines.length) {
        box.innerHTML = '<p>Ihr Warenkorb ist leer.</p><p><a class="btn" href="preise.html">Zu den Tarifen</a></p>';
        return;
      }
      var t = totals(lines);
      var rows = lines.map(function (l) {
        var qty = l.editable
          ? '<label class="visually-hidden" for="qty-' + l.key + '">Menge ' + l.name + '</label>' +
            '<input type="number" id="qty-' + l.key + '" min="1" max="99" value="' + l.qty + '" data-qty="' + l.key + '">'
          : "1";
        return "<tr><th scope=\"row\">" + l.name + "</th><td>" + l.billing + "</td><td>" + qty +
          "</td><td class=\"num\">" + euro.format(l.price) + "</td>" +
          '<td><button type="button" class="btn-secondary" data-remove="' + l.key + '">Entfernen<span class="visually-hidden"> ' + l.name + "</span></button></td></tr>";
      }).join("");
      box.innerHTML =
        '<div class="table-scroll"><table><caption>Artikel im Warenkorb</caption>' +
        '<thead><tr><th scope="col">Produkt</th><th scope="col">Abrechnung</th><th scope="col">Menge</th>' +
        '<th scope="col" class="num">Preis (netto)</th><th scope="col"><span class="visually-hidden">Aktion</span></th></tr></thead>' +
        "<tbody>" + rows + "</tbody>" +
        '<tfoot><tr><th scope="row" colspan="3">Zwischensumme (netto)</th><td class="num">' + euro.format(t.net) + "</td><td></td></tr>" +
        '<tr><th scope="row" colspan="3">zzgl. 20 % USt.</th><td class="num">' + euro.format(t.vat) + "</td><td></td></tr>" +
        '<tr><th scope="row" colspan="3">Betrag der ersten Abrechnung (brutto)</th><td class="num"><strong>' + euro.format(t.gross) + "</strong></td><td></td></tr></tfoot>" +
        "</table></div>" +
        '<p class="hint">Abonnements verlängern sich automatisch und sind zum Ende des jeweiligen Abrechnungszeitraums kündbar.</p>' +
        '<div class="btn-row"><a class="btn" href="kasse.html">Zur Kasse</a><a class="btn btn-secondary" href="preise.html">Weiter einkaufen</a></div>';

      box.querySelectorAll("[data-remove]").forEach(function (b) {
        b.addEventListener("click", function () {
          var key = b.getAttribute("data-remove");
          var cc = getCart();
          var name = key === "plan" ? "Tarif" : ADDONS[key].name;
          if (key === "plan") cc.plan = null; else delete cc.addons[key];
          setCart(cc);
          render();
          announce("cart-status", name + " wurde entfernt.");
          var h = document.querySelector("h1"); if (h) h.focus();
        });
      });
      box.querySelectorAll("[data-qty]").forEach(function (inp) {
        inp.addEventListener("change", function () {
          var key = inp.getAttribute("data-qty");
          var v = Math.max(1, Math.min(99, parseInt(inp.value, 10) || 1));
          var cc = getCart(); cc.addons[key] = v; setCart(cc);
          render();
          announce("cart-status", "Menge für " + ADDONS[key].name + " auf " + v + " geändert.");
          var again = document.getElementById("qty-" + key); if (again) again.focus();
        });
      });
    }
    render();
  }

  // ---------- Formular-Validierung (gemeinsam für Kasse und Kontakt) ----------
  function validate(form) {
    var errors = [];
    form.querySelectorAll("[data-error]").forEach(function (e) { e.remove(); });
    form.querySelectorAll("[aria-invalid]").forEach(function (e) {
      e.removeAttribute("aria-invalid");
      var d = (e.getAttribute("aria-describedby") || "").split(" ").filter(function (x) { return x.indexOf("err-") !== 0; }).join(" ");
      if (d) e.setAttribute("aria-describedby", d); else e.removeAttribute("aria-describedby");
    });

    form.querySelectorAll("[data-required]").forEach(function (field) {
      var msg = null;
      if (field.type === "checkbox") {
        if (!field.checked) msg = field.getAttribute("data-required");
      } else if (field.type === "radio") {
        return; // Radiogruppen unten
      } else if (!field.value.trim()) {
        msg = field.getAttribute("data-required");
      } else if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim())) {
        msg = "Bitte geben Sie eine gültige E-Mail-Adresse im Format name@beispiel.at ein.";
      } else if (field.getAttribute("data-pattern") && !new RegExp(field.getAttribute("data-pattern")).test(field.value.trim())) {
        msg = field.getAttribute("data-pattern-msg");
      }
      if (msg) errors.push({ field: field, msg: msg });
    });

    form.querySelectorAll("fieldset[data-required-group]").forEach(function (fs) {
      if (!fs.querySelector("input:checked")) {
        errors.push({ field: fs.querySelector("input"), msg: fs.getAttribute("data-required-group"), group: fs });
      }
    });

    errors.forEach(function (e) {
      var id = "err-" + e.field.id;
      var span = document.createElement("span");
      span.className = "error-msg"; span.id = id; span.setAttribute("data-error", "");
      span.textContent = "Fehler: " + e.msg;
      if (e.group) {
        e.group.appendChild(span);
      } else {
        var wrap = e.field.closest(".field, .check") || e.field.parentNode;
        wrap.appendChild(span);
      }
      e.field.setAttribute("aria-invalid", "true");
      var d = e.field.getAttribute("aria-describedby");
      e.field.setAttribute("aria-describedby", (d ? d + " " : "") + id);
    });

    var summary = form.querySelector(".error-summary");
    if (summary) summary.remove();
    if (errors.length) {
      summary = document.createElement("div");
      summary.className = "error-summary"; summary.setAttribute("tabindex", "-1"); summary.setAttribute("role", "alert");
      summary.innerHTML = "<h2>Bitte korrigieren Sie " + (errors.length === 1 ? "einen Fehler" : errors.length + " Fehler") + ":</h2><ul>" +
        errors.map(function (e) { return '<li><a href="#' + e.field.id + '">' + e.msg + "</a></li>"; }).join("") + "</ul>";
      form.insertBefore(summary, form.firstChild);
      summary.focus();
    }
    return errors.length === 0;
  }

  function showSuccess(form, html) {
    var box = document.createElement("div");
    box.className = "success-box"; box.setAttribute("tabindex", "-1");
    box.innerHTML = html;
    form.parentNode.replaceChild(box, form);
    box.focus();
  }

  // ---------- Kasse ----------
  function initCheckout() {
    var form = document.getElementById("checkout-form");
    if (!form) return;
    var summaryEl = document.getElementById("order-summary");
    var c = getCart();
    var lines = cartLines(c);
    if (!lines.length) {
      form.hidden = true;
      summaryEl.innerHTML = '<p>Ihr Warenkorb ist leer. Bitte wählen Sie zuerst einen <a href="preise.html">Tarif</a>.</p>';
      return;
    }
    var t = totals(lines);
    summaryEl.innerHTML = "<ul>" + lines.map(function (l) {
      return "<li>" + l.name + (l.qty > 1 ? " × " + l.qty : "") + " (" + l.billing + "): " + euro.format(l.price) + " netto</li>";
    }).join("") + "</ul><p><strong>Gesamt: " + euro.format(t.gross) + " inkl. 20 % USt.</strong> " +
      '<a href="warenkorb.html">Warenkorb bearbeiten</a></p>';

    // Kauf auf Rechnung nur bei jährlicher Abrechnung
    var invoice = document.getElementById("pay-invoice");
    if (invoice && !(c.plan && c.plan.period === "yearly")) {
      invoice.disabled = true;
      var hint = document.getElementById("pay-invoice-hint");
      if (hint) hint.textContent = "(nur bei jährlicher Abrechnung verfügbar)";
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!validate(form)) return;
      var nr = "TW-" + Date.now().toString().slice(-8);
      setCart({ plan: null, addons: {} });
      showSuccess(form,
        "<h2>Vielen Dank für Ihre Bestellung!</h2>" +
        "<p>Bestellnummer: <strong>" + nr + "</strong></p>" +
        "<p>Dies ist eine Demo. Es wurde keine echte Bestellung ausgelöst, keine Zahlung durchgeführt und keine Daten übermittelt.</p>" +
        '<p><a href="index.html">Zur Startseite</a></p>');
    });
  }

  // ---------- Kontakt & Newsletter ----------
  function initSimpleForms() {
    var contact = document.getElementById("contact-form");
    if (contact) {
      contact.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (!validate(contact)) return;
        showSuccess(contact, "<h2>Nachricht gesendet</h2><p>Danke für Ihre Nachricht! Wir melden uns in der Regel innerhalb von zwei Werktagen.</p>" +
          "<p>(Demo: Die Nachricht wurde nicht tatsächlich übermittelt.)</p>");
      });
    }
    var news = document.getElementById("newsletter-form");
    if (news) {
      news.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (!validate(news)) return;
        showSuccess(news, "<h2>Fast geschafft!</h2><p>Wir haben Ihnen eine E-Mail mit einem Bestätigungslink geschickt. " +
          "Erst wenn Sie den Link anklicken, ist Ihre Anmeldung aktiv (Double-Opt-in).</p><p>(Demo: Es wurde keine E-Mail versendet.)</p>");
      });
    }
  }

  // ---------- Cookie-Einwilligung ----------
  function loadAnalytics() {
    // Demo: Hier würde Matomo geladen. Es wird nichts nachgeladen.
    if (window.console) console.info("[Demo] Einwilligung Statistik erteilt – Matomo würde jetzt geladen.");
  }

  function showCookieBanner(focusIt) {
    var existing = document.getElementById("cookie-banner");
    if (existing) { if (focusIt) existing.querySelector("h2").focus(); return; }
    var consent = load("tw-consent", null);
    var stats = consent ? !!consent.statistik : false;

    var el = document.createElement("section");
    el.id = "cookie-banner"; el.className = "cookie-banner";
    el.setAttribute("aria-labelledby", "cookie-title");
    el.innerHTML =
      '<div class="wrap">' +
      '<h2 id="cookie-title" tabindex="-1">Cookie-Einstellungen</h2>' +
      "<p>Technisch notwendige Speicherungen (Warenkorb, diese Einstellung) verwenden wir immer. " +
      "Statistik-Cookies (Matomo) setzen wir nur mit Ihrer Einwilligung. Sie können diese jederzeit über „Cookie-Einstellungen“ " +
      'im Fußbereich ändern. Mehr dazu in der <a href="datenschutz.html#cookies">Datenschutzerklärung</a>.</p>' +
      '<div class="check"><input type="checkbox" id="consent-stats"' + (stats ? " checked" : "") + '>' +
      '<label for="consent-stats">Statistik (Matomo): anonymisierte Auswertung der Seitennutzung</label></div>' +
      '<div class="btn-row">' +
      '<button type="button" data-consent="all">Alle akzeptieren</button>' +
      '<button type="button" data-consent="none">Alle ablehnen</button>' +
      '<button type="button" class="btn-secondary" data-consent="save">Auswahl speichern</button>' +
      "</div></div>";

    var skip = document.querySelector(".skip-link");
    skip.parentNode.insertBefore(el, skip.nextSibling);

    el.querySelectorAll("[data-consent]").forEach(function (b) {
      b.addEventListener("click", function () {
        var mode = b.getAttribute("data-consent");
        var s = mode === "all" ? true : mode === "none" ? false : document.getElementById("consent-stats").checked;
        save("tw-consent", { statistik: s, datum: new Date().toISOString() });
        el.remove();
        if (s) loadAnalytics();
        announce("global-status", "Ihre Cookie-Einstellungen wurden gespeichert.");
        var main = document.getElementById("main"); if (main) main.focus({ preventScroll: true });
      });
    });
    if (focusIt) el.querySelector("h2").focus();
  }

  function initCookies() {
    var consent = load("tw-consent", null);
    if (!consent) showCookieBanner(false);
    else if (consent.statistik) loadAnalytics();
    var btn = document.getElementById("open-cookie-settings");
    if (btn) btn.addEventListener("click", function () { showCookieBanner(true); });
  }

  // ---------- Bewegungsmarke ----------
  function initMotion() {
    var svg = document.querySelector(".tw-motion");
    if (!svg) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function play(user) {
      svg.classList.remove("is-playing", "tw-user-play");
      void svg.getBoundingClientRect(); // Neustart der CSS-Animation erzwingen
      svg.classList.add("is-playing");
      if (user) svg.classList.add("tw-user-play");
    }
    if (!reduce) play(false); // spielt einmal, ca. 1,7 Sekunden
    var btn = document.querySelector("[data-motion-replay]");
    if (btn) btn.addEventListener("click", function () { play(true); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initMotion();
    updateCount();
    initCookies();
    initPricing();
    initCart();
    initCheckout();
    initSimpleForms();
  });
})();
