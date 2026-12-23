(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fmtRs(n) {
    var v = Math.round((Number(n) || 0) * 100) / 100;
    return "Rs " + v.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
  }
  function parseNum(v) { var n = parseFloat(String(v).replace(/,/g, "")); return isNaN(n) ? 0 : n; }

  /* Shared phone cleaning: strip spaces/dashes, 0 -> 92 for PK local, +/00 removed */
  function cleanPhone(raw) {
    var s = String(raw || "").trim().replace(/[\s\-()]/g, "");
    if (s.indexOf("+") === 0) s = s.slice(1);
    if (s.indexOf("00") === 0) s = s.slice(2);
    s = s.replace(/\D/g, "");
    if (s.indexOf("0") === 0 && s.length === 11) s = "92" + s.slice(1);
    else if (s.length === 10 && s.indexOf("3") === 0) s = "92" + s;
    return s;
  }
  function isValidPhone(cleaned) { return /^[0-9]{10,15}$/.test(cleaned); }

  /* ---------- Scroll reveal ---------- */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-visible"); obs.unobserve(e.target); } });
    }, { threshold: 0.08 });
    revealEls.forEach(function (el) { obs.observe(el); });
  } else { revealEls.forEach(function (el) { el.classList.add("is-visible"); }); }

  /* =====================================================
     TOOL A - INVOICE GENERATOR
  ===================================================== */
  var invItemsEl = $("inv-items");
  var invDateEl = $("inv-date");
  if (invDateEl && !invDateEl.value) invDateEl.value = new Date().toISOString().slice(0, 10);

  function createInvRow(desc, qty, rate) {
    var row = document.createElement("div");
    row.className = "inv-row";
    row.innerHTML =
      '<input type="text" class="inv-desc" placeholder="Item description" aria-label="Item description" value="' + escapeHtml(desc || "") + '">' +
      '<input type="number" class="inv-qty" placeholder="Qty" min="0" step="1" aria-label="Quantity" value="' + escapeHtml(qty != null ? qty : 1) + '">' +
      '<input type="number" class="inv-rate" placeholder="Rate (Rs)" min="0" step="any" aria-label="Rate in rupees" value="' + escapeHtml(rate != null ? rate : "") + '">' +
      '<span class="row-amount" aria-label="Line amount">Rs 0</span>' +
      '<button type="button" class="inv-remove" aria-label="Remove this item">×</button>';
    row.querySelector(".inv-remove").addEventListener("click", function () { row.remove(); recalcInvoice(); });
    row.querySelectorAll("input").forEach(function (inp) { inp.addEventListener("input", recalcInvoice); });
    invItemsEl.appendChild(row);
    return row;
  }

  function getInvoiceData() {
    var items = [];
    invItemsEl.querySelectorAll(".inv-row").forEach(function (row) {
      var desc = row.querySelector(".inv-desc").value.trim();
      var qty = parseNum(row.querySelector(".inv-qty").value);
      var rate = parseNum(row.querySelector(".inv-rate").value);
      var amountEl = row.querySelector(".row-amount");
      if (amountEl) amountEl.textContent = fmtRs(qty * rate);
      if (desc || rate > 0) items.push({ desc: desc || "Item", qty: qty, rate: rate, amount: qty * rate });
    });
    var subtotal = items.reduce(function (s, it) { return s + it.amount; }, 0);
    var taxPct = parseNum($("inv-tax").value);
    var tax = subtotal * taxPct / 100;
    return { items: items, subtotal: subtotal, taxPct: taxPct, tax: tax, grand: subtotal + tax };
  }

  function recalcInvoice() {
    var d = getInvoiceData();
    $("inv-subtotal").textContent = fmtRs(d.subtotal);
    $("inv-tax-amount").textContent = fmtRs(d.tax);
    $("inv-grand").textContent = fmtRs(d.grand);
    return d;
  }

  if (invItemsEl) {
    createInvRow("Website design service", 1, 25000);
    createInvRow("", 1, "");
    recalcInvoice();
    $("inv-tax").addEventListener("input", recalcInvoice);
    $("inv-add-row").addEventListener("click", function () { var r = createInvRow("", 1, ""); r.querySelector(".inv-desc").focus(); recalcInvoice(); });

    $("inv-generate").addEventListener("click", function () {
      var d = recalcInvoice();
      var hint = $("inv-hint");
      if (!d.items.length) { hint.textContent = "Please add at least one item with a description or rate first."; return; }
      var business = $("inv-business").value.trim() || "My Business";
      var client = $("inv-client").value.trim() || "Walk-in Customer";
      var number = $("inv-number").value.trim() || "INV-2026-001";
      var dateVal = invDateEl.value;
      var dateStr = dateVal ? new Date(dateVal + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : new Date().toLocaleDateString("en-GB");
      var rowsHtml = d.items.map(function (it) {
        return "<tr><td>" + escapeHtml(it.desc) + "</td><td class='num'>" + escapeHtml(it.qty) + "</td><td class='num'>" + fmtRs(it.rate) + "</td><td class='num'>" + fmtRs(it.amount) + "</td></tr>";
      }).join("");
      $("invoice-document").innerHTML =
        "<div class='inv-doc-head'><div><h2>" + escapeHtml(business) + "</h2><p style='color:#6B7280;font-size:.9rem'>Invoice</p></div>" +
        "<div class='inv-doc-meta'><div><strong>Invoice #:</strong> " + escapeHtml(number) + "</div><div><strong>Date:</strong> " + escapeHtml(dateStr) + "</div></div></div>" +
        "<div class='inv-doc-parties'><div><strong>Billed to:</strong><br>" + escapeHtml(client) + "</div><div style='text-align:right'><strong>From:</strong><br>" + escapeHtml(business) + "</div></div>" +
        "<table><thead><tr><th>Description</th><th class='num'>Qty</th><th class='num'>Rate</th><th class='num'>Amount</th></tr></thead><tbody>" + rowsHtml + "</tbody></table>" +
        "<div class='inv-doc-totals'><div><span>Subtotal</span><span>" + fmtRs(d.subtotal) + "</span></div>" +
        "<div><span>Tax (" + escapeHtml(d.taxPct) + "%)</span><span>" + fmtRs(d.tax) + "</span></div>" +
        "<div class='grand'><span>Grand Total</span><span>" + fmtRs(d.grand) + "</span></div></div>" +
        "<p class='inv-doc-foot'>Thank you for your business. Please mention invoice " + escapeHtml(number) + " with your payment.</p>";
      $("invoice-preview-wrap").hidden = false;
      $("inv-print").disabled = false;
      hint.textContent = "Invoice generated below - review it, then print or save as PDF.";
      $("invoice-preview-wrap").scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    $("inv-print").addEventListener("click", function () { window.print(); });
  }

  /* =====================================================
     TOOL B - WHATSAPP ORDER CONFIRMATION BUILDER
  ===================================================== */
  var waOutput = $("wa-output"), waOpen = $("wa-open"), waFeedback = $("wa-feedback");
  function buildWaMessage() {
    var name = $("wa-name").value.trim();
    var items = $("wa-items").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
    var total = $("wa-total").value.trim();
    var delivery = $("wa-delivery").value.trim();
    var business = $("wa-business").value.trim();
    var lines = [];
    lines.push("Hello " + (name || "there") + "! 👋");
    lines.push("");
    lines.push("Thank you for your order" + (business ? " at " + business : "") + " - your order is confirmed! ✅");
    if (items.length) {
      lines.push("");
      lines.push("Your items:");
      items.forEach(function (it) { lines.push("• " + it); });
    }
    if (total) { lines.push(""); lines.push("Order total: Rs " + total); }
    if (delivery) lines.push("Delivery estimate: " + delivery);
    lines.push("");
    lines.push("We will message you here when your order is on its way. If anything looks wrong, just reply to this message.");
    if (business) { lines.push(""); lines.push("- " + business); }
    return lines.join("\n");
  }
  function refreshWa() {
    var msg = buildWaMessage();
    if (waOutput) waOutput.value = msg;
    var cleaned = cleanPhone($("wa-number").value);
    if (waOpen) {
      if (cleaned && cleaned.length >= 10) {
        waOpen.href = "https://shainat-solutions.netlify.app" + cleaned + "?text=" + encodeURIComponent(msg);
        waOpen.removeAttribute("aria-disabled");
      } else {
        waOpen.href = "#";
        waOpen.setAttribute("aria-disabled", "true");
      }
    }
    return msg;
  }
  if (waOutput) {
    ["wa-name", "wa-number", "wa-items", "wa-total", "wa-delivery", "wa-business"].forEach(function (id) {
      $(id).addEventListener("input", refreshWa);
    });
    $("wa-generate").addEventListener("click", function () {
      refreshWa();
      waFeedback.textContent = cleanPhone($("wa-number").value).length >= 10
        ? "Message ready - copy it or open it in WhatsApp."
        : "Message ready to copy. Add a valid WhatsApp number to enable the Open in WhatsApp button.";
    });
    $("wa-copy").addEventListener("click", function () {
      var msg = refreshWa();
      function done() { waFeedback.textContent = "Copied ✓ Paste it anywhere."; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(msg).then(done).catch(function () { waOutput.select(); document.execCommand("copy"); done(); });
      } else { waOutput.select(); document.execCommand("copy"); done(); }
    });
    refreshWa();
  }

  /* =====================================================
     TOOL C - LEAD LIST CLEANER
     CSV parser: handles quoted fields, commas inside quotes,
     and "" escaped quotes. Limitation: no multi-line quoted
     fields spanning rows beyond standard quote handling -
     embedded newlines inside quotes ARE handled by the state
     machine below since it scans char-by-char.
  ===================================================== */
  function parseCSV(text) {
    var rows = [], row = [], field = "", inQuotes = false, i, c;
    var src = String(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    for (i = 0; i < src.length; i++) {
      c = src[i];
      if (inQuotes) {
        if (c === '"') {
          if (src[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
        } else { field += c; }
      } else if (c === '"') { inQuotes = true; }
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else { field += c; }
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function csvEscape(v) {
    var s = String(v == null ? "" : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function titleCase(s) {
    return String(s || "").trim().toLowerCase().replace(/\s+/g, " ").replace(/\b\w/g, function (ch) { return ch.toUpperCase(); });
  }
  function looksLikePhone(v) { var d = String(v || "").replace(/\D/g, ""); return d.length >= 10 && d.length <= 15; }

  var lastValidLeads = [];
  var SAMPLE_CSV = [
    "name,phone,email,city",
    "ahmed raza,0300-1234567,ahmed@example.com,karachi",
    "  AHMED RAZA  ,03001234567,ahmed@example.com,Karachi",
    "fatima khan,0321 9876543,Fatima@Example.com,lahore",
    "bilal ahmed,12345,bilal@example.com,karachi",
    "sara ali,+92 300 5551234,sara@example.com,islamabad",
    "usman tariq,0333-4445566,usman@example.com,karachi",
    "zainab bibi,,zainab@example.com,multan",
    "hassan javed,0345 7778899,hassan@example.com,lahore"
  ].join("\n");

  function cleanLeads() {
    var feedback = $("lead-feedback");
    var text = $("lead-input").value;
    if (!text.trim()) { feedback.textContent = "Paste a CSV list first, or click Load sample data."; return; }
    var parsed = parseCSV(text);
    if (!parsed.length) { feedback.textContent = "Could not read any rows from that input."; return; }

    // Header detection
    var first = parsed[0].map(function (c) { return String(c).trim().toLowerCase(); });
    var hasHeader = first.some(function (c) { return c === "name" || c.indexOf("phone") > -1 || c.indexOf("mobile") > -1 || c === "email" || c === "city"; });
    var idx = { name: 0, phone: 1, email: 2, city: 3 };
    var dataRows = parsed;
    if (hasHeader) {
      first.forEach(function (c, i) {
        if (c.indexOf("name") > -1) idx.name = i;
        else if (c.indexOf("phone") > -1 || c.indexOf("mobile") > -1 || c.indexOf("number") > -1 || c.indexOf("contact") > -1 || c.indexOf("whatsapp") > -1) idx.phone = i;
        else if (c.indexOf("email") > -1 || c.indexOf("mail") > -1) idx.email = i;
        else if (c.indexOf("city") > -1 || c.indexOf("location") > -1) idx.city = i;
      });
      dataRows = parsed.slice(1);
      // If header gave no phone column, fall back to value pattern on first data row
      var phoneNamed = first.some(function (c) { return c.indexOf("phone") > -1 || c.indexOf("mobile") > -1 || c.indexOf("number") > -1 || c.indexOf("contact") > -1 || c.indexOf("whatsapp") > -1; });
      if (!phoneNamed && dataRows.length) {
        for (var col = 0; col < dataRows[0].length; col++) { if (looksLikePhone(dataRows[0][col])) { idx.phone = col; break; } }
      }
    }

    var rowsIn = dataRows.length;
    var emptyDropped = 0, duplicates = 0;
    var seen = new Set();
    var results = [];
    dataRows.forEach(function (r) {
      var cells = r.map(function (c) { return String(c == null ? "" : c).trim(); });
      if (cells.every(function (c) { return c === ""; })) { emptyDropped++; return; }
      function get(i) { return i != null && i < cells.length ? cells[i] : ""; }
      var cleanedPhone = cleanPhone(get(idx.phone));
      // De-duplicate by normalised phone (only when a phone value exists)
      if (cleanedPhone) {
        if (seen.has(cleanedPhone)) { duplicates++; return; }
        seen.add(cleanedPhone);
      }
      var valid = isValidPhone(cleanedPhone);
      results.push({
        name: titleCase(get(idx.name)),
        phone: cleanedPhone,
        email: get(idx.email).toLowerCase(),
        city: titleCase(get(idx.city)),
        valid: valid
      });
    });
    var invalid = results.filter(function (r) { return !r.valid; }).length;
    lastValidLeads = results.filter(function (r) { return r.valid; });

    $("stat-in").textContent = rowsIn;
    $("stat-dupes").textContent = duplicates;
    $("stat-invalid").textContent = invalid;
    $("stat-out").textContent = lastValidLeads.length;
    $("lead-stats").hidden = false;

    var tbody = $("lead-tbody");
    tbody.innerHTML = results.map(function (r) {
      return "<tr" + (r.valid ? "" : " class='is-invalid'") + "><td>" + escapeHtml(r.name || "-") + "</td><td>" +
        escapeHtml(r.phone || "-") + "</td><td>" + escapeHtml(r.email || "-") + "</td><td>" + escapeHtml(r.city || "-") + "</td><td>" +
        (r.valid ? "<span class='status-ok'>✓ Valid</span>" : "<span class='status-bad'>✕ Invalid phone</span>") + "</td></tr>";
    }).join("") || "<tr><td colspan='5'>No rows left after cleaning.</td></tr>";
    $("lead-table-wrap").hidden = false;
    $("lead-export").disabled = lastValidLeads.length === 0;
    feedback.textContent = "Done - " + lastValidLeads.length + " clean rows ready to export." + (emptyDropped ? " (" + emptyDropped + " empty row" + (emptyDropped === 1 ? "" : "s") + " dropped.)" : "");
  }

  if ($("lead-clean")) {
    $("lead-clean").addEventListener("click", cleanLeads);
    $("lead-sample").addEventListener("click", function () { $("lead-input").value = SAMPLE_CSV; $("lead-feedback").textContent = "Sample loaded - now click Clean My List."; });
    $("lead-file").addEventListener("change", function (ev) {
      var file = ev.target.files && ev.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { $("lead-input").value = String(reader.result || ""); $("lead-feedback").textContent = "File loaded: " + file.name + " - now click Clean My List."; };
      reader.onerror = function () { $("lead-feedback").textContent = "Could not read that file - try pasting the CSV instead."; };
      reader.readAsText(file);
    });
    $("lead-export").addEventListener("click", function () {
      if (!lastValidLeads.length) return;
      var csv = ["name,phone,email,city"].concat(lastValidLeads.map(function (r) {
        return [r.name, r.phone, r.email, r.city].map(csvEscape).join(",");
      })).join("\n");
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "cleaned-leads.csv";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 500);
      $("lead-feedback").textContent = "Cleaned CSV downloaded (" + lastValidLeads.length + " rows).";
    });
  }

  /* =====================================================
     SECONDARY - WORKFLOW ILLUSTRATION (compact, as before)
  ===================================================== */
  var totals = { runs: 0, tasks: 0, messages: 0, hours: 0 };
  var displayed = { runs: 0, tasks: 0, messages: 0, hours: 0 };
  var statEls = { runs: $("stat-runs"), tasks: $("stat-tasks"), messages: $("stat-messages"), hours: $("stat-hours") };
  function fmtCounter(key, v) { return key === "hours" ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : String(Math.round(v)); }
  function animateCounter(key) {
    var el = statEls[key]; if (!el) return;
    var from = displayed[key], to = totals[key], start = null;
    function frame(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / 700, 1), eased = 1 - Math.pow(1 - p, 3), cur = from + (to - from) * eased;
      displayed[key] = cur; el.textContent = fmtCounter(key, cur);
      if (p < 1) requestAnimationFrame(frame); else { displayed[key] = to; el.textContent = fmtCounter(key, to); }
    }
    requestAnimationFrame(frame);
  }
  function nowTime() { return new Date().toLocaleTimeString("en-GB", { hour12: false }); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function appendLog(logEl, text, cls) {
    var ph = logEl.querySelector(".log-placeholder"); if (ph) ph.remove();
    var line = document.createElement("p"); if (cls) line.className = cls;
    var t = document.createElement("span"); t.className = "log-time"; t.textContent = "[" + nowTime() + "] ";
    line.appendChild(t); line.appendChild(document.createTextNode(text));
    logEl.appendChild(line); logEl.scrollTop = logEl.scrollHeight;
  }
  var WORKFLOWS = {
    order: { messageSteps: 1, summary: "Order #1042 fully processed - invoice sent, customer notified, sheet updated.", steps: [
      { start: "Trigger fired: new order #1042 - Rs 4,250", done: "Order #1042 received from online store ✓" },
      { start: "Generating invoice INV-2026-1042…", done: "Invoice INV-2026-1042 created (PDF) ✓" },
      { start: "Sending WhatsApp confirmation to customer…", done: "WhatsApp message delivered ✓" },
      { start: "Updating Google Sheet 'Orders'…", done: "Row 128 appended to sheet 'Orders' ✓" } ] },
    lead: { messageSteps: 1, summary: "Lead Ahmed R. saved to CRM, welcomed on WhatsApp, follow-up scheduled.", steps: [
      { start: "Trigger fired: new form submission received", done: "New lead captured: Ahmed R. (website form) ✓" },
      { start: "Creating CRM contact for Ahmed R.…", done: "CRM contact created - ID CRM-2841 ✓" },
      { start: "Sending welcome WhatsApp message…", done: "Welcome WhatsApp message delivered ✓" },
      { start: "Scheduling follow-up task…", done: "Follow-up scheduled (tomorrow, 10:00 AM) ✓" } ] },
    appointment: { messageSteps: 3, summary: "Appointment confirmed, both reminders sent, feedback requested.", steps: [
      { start: "Trigger fired: new booking received", done: "Appointment booked (tomorrow, 3:00 PM) ✓" },
      { start: "Preparing 24-hour reminder…", done: "Reminder sent - 24 hours before ✓", before: "⏩ Simulating time jump: +23 hours" },
      { start: "Preparing 1-hour reminder…", done: "Reminder sent - 1 hour before ✓", before: "⏩ Simulating time jump: +23 hours" },
      { start: "Visit completed - sending feedback request…", done: "Feedback request sent after the visit ✓", before: "⏩ Simulating time jump: +2 hours (after the visit)" } ] }
  };
  document.querySelectorAll("[data-workflow]").forEach(function (card) {
    var wf = WORKFLOWS[card.getAttribute("data-workflow")]; if (!wf) return;
    var button = card.querySelector("[data-run]"), logEl = card.querySelector("[data-log]"),
        successEl = card.querySelector("[data-success]"),
        stepEls = Array.prototype.slice.call(card.querySelectorAll("[data-step]")),
        progressWrap = card.querySelector("[data-progress]"), progressFill = card.querySelector("[data-progress-fill]"),
        running = false;
    function setProgress(n) { var pct = Math.round(n / wf.steps.length * 100); progressFill.style.width = pct + "%"; if (progressWrap) progressWrap.setAttribute("aria-valuenow", String(pct)); }
    button.addEventListener("click", async function () {
      if (running) return; running = true;
      var startedAt = Date.now();
      button.disabled = true; button.textContent = "Running…";
      successEl.hidden = true; logEl.innerHTML = "";
      stepEls.forEach(function (s) { s.classList.remove("is-running", "is-done"); });
      setProgress(0); appendLog(logEl, "▶ Workflow started - simulation running…");
      var completed = 0;
      for (var i = 0; i < wf.steps.length; i++) {
        var step = wf.steps[i], stepEl = stepEls[i];
        if (step.before) { appendLog(logEl, step.before, "log-skip"); await wait(450); }
        if (stepEl) stepEl.classList.add("is-running");
        appendLog(logEl, step.start);
        await wait(800 + Math.floor(Math.random() * 301));
        if (stepEl) { stepEl.classList.remove("is-running"); stepEl.classList.add("is-done"); }
        appendLog(logEl, step.done, "log-ok"); completed++; setProgress(completed);
      }
      var secs = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      appendLog(logEl, "✅ " + wf.summary, "log-ok");
      successEl.textContent = "✓ Completed in " + secs + "s - " + wf.steps.length + " tasks automated, " + wf.messageSteps + (wf.messageSteps === 1 ? " message" : " messages") + " sent, 0.5 hrs saved";
      successEl.hidden = false;
      totals.runs++; totals.tasks += wf.steps.length; totals.messages += wf.messageSteps; totals.hours += 0.5;
      ["runs", "tasks", "messages", "hours"].forEach(animateCounter);
      button.disabled = false; button.textContent = "↻ Run again"; running = false;
    });
  });
})();

/* Shainat design refresh - scroll reveal for .rv (appended only; no existing logic changed) */
(function () {
  function initRv() {
    try {
      var els = document.querySelectorAll(".rv");
      if (!els || !els.length) return;
      if (!("IntersectionObserver" in window)) {
        els.forEach(function (el) { el.classList.add("in"); });
        return;
      }
      var rvObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { entry.target.classList.add("in"); rvObserver.unobserve(entry.target); }
        });
      }, { threshold: 0.12 });
      els.forEach(function (el) { rvObserver.observe(el); });
    } catch (e) { /* reveal is decorative only */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initRv);
  else initRv();
})();
