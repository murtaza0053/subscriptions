// Reads credit-card alert emails straight from Gmail in the browser (read-only scope).
// Nothing leaves the phone: only amount, card last 4, bank and merchant are kept.
// Written without ?. / ?? so the parser can be tested on this machine's old Node.
var GMAIL = {
  CLIENT_ID: '407882813884-l0lktdc75s09vbd0s661hppb0a81q5e1.apps.googleusercontent.com', // Google Cloud → Credentials → OAuth client ID (Web). Public value, safe to commit.
  SCOPE: 'https://www.googleapis.com/auth/gmail.readonly',
  QUERY: '{("credit card" (spent OR debited OR used OR transaction OR txn OR purchase)) (debited (UPI OR VPA OR "a/c" OR account OR acct))} -statement -"payment received"'
};

var BANKS = [['HDFC', /hdfc/i], ['ICICI', /icici/i], ['SBI', /sbi ?card|state bank|\bsbi\b/i], ['Axis', /axis/i], ['Kotak', /kotak/i],
  ['AU', /\bau (?:small finance )?bank|aubank/i], ['IDFC', /idfc/i], ['OneCard', /one ?card/i], ['Amex', /american express|amex/i],
  ['RBL', /\brbl/i], ['Yes', /yes ?bank/i], ['IndusInd', /indusind/i], ['HSBC', /hsbc/i], ['Federal', /federal bank/i],
  ['BOB', /bob ?card|bank of baroda/i], ['Citi', /citi ?bank/i], ['SC', /standard chartered/i]];

// One alert email (subject + snippet) → {amount,last4,bank,merchant} or null when it isn't a spend.
// Card spends keep the card's last 4; UPI / account debits get last4 "a/c 1234" so they list as their own account.
function parseAlert(text, from) {
  var t = String(text || '').replace(/\s+/g, ' ');
  if (/payment (?:of .{0,30})?(?:has been )?received|credited to your|refund|revers|statement|due date|minimum amount due|reward points|declined|failed|otp|one time password/i.test(t)) return null;
  // paying a card bill from the bank is not a new spend: the card alerts already counted it
  if (/\bcred\b|card bill|cc ?payment|billdesk|credit card (?:bill )?payment/i.test(t)) return null;
  // bank marketing mails ("spend Rs.5000, get a voucher", "limit up to ₹5,00,000") are not spends
  if (/offers?@|mailers|bankbazaar|communication|marketing|newsletter|promo/i.test(String(from || ''))) return null;
  var isCard = /credit card|card (?:no|ending)|card xx/i.test(t) && /spent|used for|using your|transaction (?:of|alert)|debited|approved|txn|purchase|charged/i.test(t);
  var isAcct = !isCard && /debited|paid|sent|withdrawn/i.test(t) && /a\/c|acct|account|upi|vpa/i.test(t);
  if (!isCard && !isAcct) return null;
  var am = t.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i) || t.match(/debited (?:by|for)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!am) return null;
  var amount = Number(am[1].replace(/,/g, ''));
  if (!(amount > 0)) return null;
  var c = t.match(/(?:ending(?: in| with)?|card no\.?|card\s*[x*•]+|[x*•]{2,})\s*[x*•]*\s*(\d{4})\b/i);
  var src = String(from || '') + ' ' + t, bank = 'Card';
  for (var i = 0; i < BANKS.length; i++) if (BANKS[i][1].test(src)) { bank = BANKS[i][0]; break; }
  // "Info:" needs its colon, else "inform you that" matched; a shop name stops at the next verb/date word.
  if (isAcct) {
    var ac = t.match(/(?:a\/c|acct|account)\s*(?:no\.?\s*)?[x*•]*\s*(\d{3,6})\b/i);
    var um = t.match(/\bvpa\s+[\w.\-]+@[\w.]+\s+([A-Za-z][A-Za-z0-9 .&'-]{1,30}?)(?=\s+on\b|\.|$)/i) ||
      t.match(/;\s*([^;]{2,40}?)\s+credited/i) || t.match(/\btrf to\s+(.{2,40}?)\s+ref/i) ||
      t.match(/\bto\s+(?!(?:inform|you|your|the|vpa|a\/c|account)\b)([A-Za-z][\w .&'-]{1,40}?)(?=\s+on\b|\s+ref|\s+upi|\.|$)/i) ||
      t.match(/\bvpa\s+([\w.\-]+)@/i);
    return { amount: amount, last4: 'a/c ' + (ac ? ac[1].slice(-4) : '????'), bank: bank, merchant: um ? um[1].trim() : 'UPI payment' };
  }
  var stop = '(?=\\s+(?:on|is|was|has|have|for|dated|via|using|ref|txn|with|from|avl|available)\\b|\\s+at\\s+\\d|\\.\\s|\\.$|,|;|$)';
  var m = t.match(/\binfo\s*[:\-]\s*([^.]{2,40}?)(?:\.|$)/i) ||
    t.match(/merchant(?: name)?\s*:?\s*(.{2,40}?)(?:\s+(?:axis|on|date|transaction|available|amount)\b|\.|$)/i) ||
    t.match(new RegExp('\\b(?:at|towards)\\s+(?!\\d{1,2}:\\d{2})(?!(?:your|you|the|rs|inr)\\b)([A-Za-z0-9][\\w .&\'*@\\/-]{1,40}?)' + stop));
  var merchant = m ? m[1].replace(/\s+/g, ' ').replace(/\s+(?:is|was|has been)\s+(?:approved|successful|declined).*$/i, '').trim() : 'Unknown';
  if (/^(?:rs|inr|₹)/i.test(merchant)) merchant = 'Unknown';
  return { amount: amount, last4: c ? c[1] : '????', bank: bank, merchant: merchant };
}
// Bump when parseAlert changes: the app then clears old spends and re-reads 12 months with the new rules.
var PARSER_V = 7;

// Shopping / food / travel apps whose order or receipt emails count as spends. [name, sender domain]
var SITES = [['Myntra', 'myntra.com'], ['Amazon', 'amazon.in'], ['Flipkart', 'flipkart.com'], ['Swiggy', 'swiggy.in'], ['Zomato', 'zomato.com'],
  ['Ajio', 'ajio.com'], ['Nykaa', 'nykaa.com'], ['Meesho', 'meesho.com'], ['Blinkit', 'blinkit.com'], ['Zepto', 'zeptonow.com'],
  ['BigBasket', 'bigbasket.com'], ['JioMart', 'jiomart.com'], ['Uber', 'uber.com'], ['Ola', 'olacabs.com'], ['Rapido', 'rapido.bike'],
  ['BookMyShow', 'bookmyshow.com'], ['District', 'district.in'], ['MakeMyTrip', 'makemytrip.com'], ['Goibibo', 'goibibo.com'], ['IRCTC', 'irctc.co.in'],
  ['redBus', 'redbus.in'], ['Tata CLiQ', 'tatacliq.com'], ['Lenskart', 'lenskart.com'], ['Croma', 'croma.com'], ['FirstCry', 'firstcry.com'],
  ['Decathlon', 'decathlon.in'], ['PharmEasy', 'pharmeasy.in'], ['Tata 1mg', '1mg.com'], ['EatSure', 'eatsure.com'], ["Domino's", 'dominos.co.in'],
  ['Apple', 'email.apple.com'], ['Google Play', 'googleplay-noreply@google.com']];
GMAIL.ORDER_QUERY = '{' + SITES.map(function (x) { return 'from:' + x[1]; }).join(' ') + '} subject:(order OR receipt OR invoice OR booking OR trip OR ride OR delivered OR placed OR confirmed OR payment) -subject:(refund OR cancelled OR cancellation OR return OR shipped OR dispatched OR "out for delivery")';

// One order / receipt email → {amount,merchant,orderId} or null. Needs a "total"-type label next to the amount,
// so promo mails ("deals from ₹199") from the same senders never count.
// Which app a spend belongs to, from an order mail's name or a card/UPI merchant ("PAYU*MYNTRA", "BUNDL TECHNOLOGIES").
var APP_ALIASES = [['Swiggy Instamart', /instamart/i], ['Swiggy', /swiggy|bundl/i], ['Zomato', /zomato/i], ['Amazon', /amazon|amzn/i], ['Flipkart', /flipkart/i], ['Myntra', /myntra/i],
  ['Apple', /apple\.com|itunes|^apple$/i], ['Google Play', /google ?play/i], ['Uber', /\buber\b/i], ['Ola', /\bola\b|olacabs|ani technologies/i], ['Blinkit', /blinkit|grofers/i], ['Zepto', /zepto|kiranakart/i]];
function appOf(m) {
  for (var i = 0; i < APP_ALIASES.length; i++) if (APP_ALIASES[i][1].test(m)) return APP_ALIASES[i][0];
  for (var j = 0; j < SITES.length; j++) if (merchantKey(m).indexOf(merchantKey(SITES[j][0])) >= 0) return SITES[j][0];
  return null;
}

// Item names from an order mail's lines: a name sits before "Size:", "Qty:", "Quantity" or "x 2" on its line, or on the line above.
// shortcut: generic guess, not per-app; tune per app from real samples ("Copy email samples").
function orderItems(body) {
  var lines = String(body || '').split(/\n+/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean), out = [];
  var bad = /^(?:size|qty|quantity|price|total|sub ?total|mrp|discount|delivery|order|item|items|amount|rs\.?|inr|₹|seller|sold by|color|colour)\b|https?:|@|^\W*$|^[\d\s.,₹:x-]+$/i;
  for (var i = 0; i < lines.length && out.length < 6; i++) {
    var l = lines[i], m = l.match(/^(.{3,90}?)\s+(?:x|×)\s*\d+\b/i), name = '';
    if (m) name = m[1];
    else if (/\b(?:size|qty|quantity)\s*[:\-]?\s*\w/i.test(l)) {
      name = l.replace(/\s*\|?\s*\b(?:size|qty|quantity)\b.*$/i, '').trim();
      if (name.length < 4 && i > 0) name = lines[i - 1];
    }
    name = name.replace(/\s*(?:₹|rs\.?|inr)\s*[\d,.]+.*$/i, '').trim();
    if (name.length >= 4 && name.length <= 90 && /[a-z]{3}/i.test(name) && !bad.test(name) && out.indexOf(name) < 0) out.push(name);
  }
  return out;
}

function parseOrder(subject, body, from) {
  var site = null, f = String(from || '').toLowerCase();
  for (var i = 0; i < SITES.length; i++) if (f.indexOf(SITES[i][1]) >= 0) { site = SITES[i][0]; break; }
  if (!site) return null;
  var t = (String(subject || '') + ' . ' + String(body || '')).replace(/\s+/g, ' ');
  if (/refund|cancell?ed|cancellation|return (?:request|pickup)|has been returned/i.test(subject || '')) return null;
  var money = '\\s*[:\\-]?\\s*(?:\\([^)]{0,30}\\)\\s*)?(?:rs\\.?|inr|₹)\\s*([\\d,]+(?:\\.\\d{1,2})?)';
  var labels = ['grand total', 'order total', 'total paid', 'amount paid', 'you paid', 'paid', 'total amount', 'bill total', 'net amount', 'amount payable', 'total payable', 'order value', 'you pay', 'final amount', 'to pay', 'total'];
  var am = null;
  for (var j = 0; j < labels.length && !am; j++) am = t.match(new RegExp('\\b' + labels[j] + money, 'i'));
  if (!am) return null;
  var amount = Number(am[1].replace(/,/g, ''));
  if (!(amount > 0)) return null;
  var id = t.match(/order\s*(?:id|no\.?|number|#)\s*[:\-]?\s*#?\s*([A-Z0-9][A-Z0-9\-]{5,})/i);
  if (site === 'Swiggy' && /instamart/i.test(t)) site = 'Swiggy Instamart';
  return { amount: amount, merchant: site, orderId: id ? id[1] : '', items: orderItems(body) };
}

// Apple "Your Subscription is Confirmed" mail -> {name, amount, cycle, next (Date), trial}.
function parseAppleSub(subject, body) {
  if (!/subscription (?:is )?confirm/i.test(subject || '')) return null;
  var b = String(body || ''), app = b.match(/App:\s*([^\n]+?)(?:\s+-\s+https?:|\n|$)/i), offer = b.match(/following offer:\s*\n?\s*([^\n]+)/i);
  var pr = b.match(/(?:renewal )?price:\s*(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)\s*\/\s*(year|month|week)/i);
  if (!pr) return null;
  var st = b.slice(pr.index).match(/starting\s+(\d{1,2} [A-Za-z]+ \d{4})/), name = (app ? app[1].split(':')[0] : offer ? offer[1] : 'Apple subscription').trim();
  var amount = Number(pr[1].replace(/,/g, '')), cycle = pr[2].toLowerCase() === 'year' ? 'yearly' : 'monthly';
  // shortcut: the app has no weekly cycle, so a weekly price is shown as ~4.3x per month; add a weekly cycle if it becomes common
  if (pr[2].toLowerCase() === 'week') amount = Math.round(amount * 52 / 12);
  return { name: name, amount: amount, cycle: cycle, next: st ? new Date(st[1]) : null, trial: /free trial|free for/i.test(b) };
}

// Spend category from the shop name. Order matters: Instamart is groceries before Swiggy is food.
var CATS = [
  ['Groceries', /instamart|blinkit|zepto|bigbasket|big basket|dmart|jiomart|grofers|reliance fresh|reliance smart|spencer|nature.?s basket|more retail|milkbasket|country delight/i],
  ['Food', /swiggy|zomato|eatsure|domino|pizza|mcdonald|kfc|burger|starbucks|cafe|coffee|restaurant|dining|food|bakery|biryani|chai|haldiram|dunkin|subway|faasos|box8|sweets|dhaba|kitchen|barbeque|bbq/i],
  ['Clothes', /myntra|ajio|max fashion|zara|\bh ?& ?m\b|westside|pantaloon|lifestyle|trends|uniqlo|levi|puma|nike|adidas|bewakoof|snitch|fabindia|manyavar|tata ?cliq|souled store|biba|w for woman|allen solly|van heusen|peter england|raymond|shoppers stop|vishal mega/i],
  ['Entertainment', /netflix|prime video|amazon prime|hotstar|spotify|youtube|apple|google play|bookmyshow|pvr|inox|sony ?liv|zee5|jio ?cinema|claude|anthropic|openai|chatgpt|steam|playstation|xbox/i],
  ['Shopping', /amazon|flipkart|meesho|nykaa|croma|reliance digital|vijay sales|tata neu|ikea|decathlon|snapdeal|pepperfry|lenskart|boat|firstcry|purplle/i],
  ['Travel & fuel', /uber|\bola\b|rapido|irctc|makemytrip|goibibo|indigo|air ?india|akasa|vistara|redbus|fuel|petrol|hpcl|bpcl|iocl|indian ?oil|\bshell\b|fastag|metro|cleartrip|ixigo|yatra|parking/i],
  ['Bills & recharge', /airtel|\bjio\b|vodafone|\bvi\b|bsnl|electric|bescom|mseb|msedcl|tata power|adani|torrent power|\bgas\b|broadband|fibernet|recharge|\bbill/i],
  ['Health', /pharm|apollo|medplus|1mg|netmeds|hospital|clinic|diagnostic|\blab|health|medical|chemist|cult\.?fit|gym/i],
  ['Jewellery', /jewel|tanishq|kalyan|malabar|caratlane|bluestone|senco/i]];
function categoryOf(m) { var s = (appOf(m) || "") + " " + m; for (var i = 0; i < CATS.length; i++) if (CATS[i][1].test(s)) return CATS[i][0]; return "Other"; }

// Spends that repeat like a subscription: same shop, same amount (±10%), monthly or yearly.
function detectSubs(txns, now) {
  var DAY = 864e5, g = {};
  txns.forEach(function (t) { if (now - t.date < 400 * DAY && t.merchant !== 'Unknown') (g[merchantKey(t.merchant)] = g[merchantKey(t.merchant)] || []).push(t); });
  var out = [];
  Object.keys(g).forEach(function (k) {
    var ts = g[k].sort(function (a, b) { return b.date - a.date; }), last = ts[0];
    if (last.amount > 15000) return; // big one-off buys (jewellery, electronics) are never subscriptions
    var same = ts.filter(function (t) { return Math.abs(t.amount - last.amount) <= last.amount * 0.1; });
    var months = {}; same.forEach(function (t) { var d = new Date(t.date); months[d.getFullYear() * 12 + d.getMonth()] = 1; });
    var ms = Object.keys(months).map(Number).sort(function (a, b) { return b - a; });
    var monthly = now - last.date < 45 * DAY && ms.length >= 2 && ms[0] - ms[1] === 1 && (ms.length >= 3 || last.amount <= 2000);
    var yearly = !monthly && same.some(function (t) { var gap = (last.date - t.date) / DAY; return gap > 350 && gap < 380; });
    if (monthly || yearly) out.push({ key: k, last: last, cycle: monthly ? 'monthly' : 'yearly' });
  });
  return out;
}

// Groups the same shop across small spelling changes ("NETFLIX.COM", "Netflix Ent").
function merchantKey(m) { return String(m).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 10) || 'UNKNOWN'; }

function gmailLogin() {
  var state = Math.random().toString(36).slice(2);
  try { localStorage.setItem('gmail-state', state); } catch (e) {}
  var p = { client_id: GMAIL.CLIENT_ID, redirect_uri: location.origin + location.pathname, response_type: 'token', scope: GMAIL.SCOPE, include_granted_scopes: 'true', state: state };
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(p);
}

// Called on load: picks up the token Google put in the #hash after sign-in. Returns it, or a still-valid saved one.
function gmailToken() {
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get('access_token') || h.get('error')) {
    history.replaceState(null, '', location.pathname);
    if (h.get('access_token') && h.get('state') === localStorage.getItem('gmail-state')) {
      localStorage.setItem('gmail-token', JSON.stringify({ t: h.get('access_token'), exp: Date.now() + (Number(h.get('expires_in')) || 3600) * 1000 - 60000 }));
      return { token: h.get('access_token'), fresh: true };
    }
    return { error: h.get('error') || 'state' };
  }
  try { var s = JSON.parse(localStorage.getItem('gmail-token') || 'null'); if (s && s.exp > Date.now()) return { token: s.t }; } catch (e) {}
  return {};
}

// Lists matching messages after a date (YYYY/MM/DD) and parses each. onProgress(done,total).
// Gmail gives bodies as base64url; turns a message payload into plain text (text/plain preferred, else stripped HTML).
function bodyText(payload) {
  var plain = '', html = '';
  (function walk(p) {
    if (!p) return;
    var d = p.body && p.body.data;
    if (d) {
      var bin = atob(d.replace(/-/g, '+').replace(/_/g, '/')), bytes = new Uint8Array(bin.length);
      for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
      var txt = new TextDecoder().decode(bytes);
      if (p.mimeType === 'text/plain' && !plain) plain = txt; else if (p.mimeType === 'text/html' && !html) html = txt;
    }
    (p.parts || []).forEach(walk);
  })(payload);
  // DOMParser never runs scripts or loads images, so mail HTML is safe to read as text here
  // block tags become line breaks so orderItems can read the mail line by line
  // <style>/<head> text is CSS, not mail text: it used to fill the 8000-char cut before the price
  html = html.replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(?:br|\/p|\/div|\/tr|\/td|\/li|\/h\d)\b[^>]*>/gi, '\n');
  return (plain || new DOMParser().parseFromString(html, 'text/html').documentElement.textContent || '').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').slice(0, 8000);
}

// Lists bank alerts and app order mails after a date (YYYY/MM/DD) and parses each. onProgress(done,total).
async function gmailSync(token, after, known, onProgress, before) {
  var get = async function (u) {
    var r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + u, { headers: { Authorization: 'Bearer ' + token } });
    if (r.status === 401) { localStorage.removeItem('gmail-token'); var e = new Error('Gmail sign-in expired'); e.code = 'auth'; throw e; }
    if (!r.ok) throw new Error('Gmail answered ' + r.status);
    return r.json();
  };
  var jobs = [], capped = false;
  for (var kind of ['alert', 'order']) {
    var q = encodeURIComponent((kind === 'alert' ? GMAIL.QUERY : GMAIL.ORDER_QUERY) + ' after:' + after + (before ? ' before:' + before : '')), page = '', n = 0;
    do {
      var d = await get('messages?maxResults=500&q=' + q + (page ? '&pageToken=' + page : ''));
      (d.messages || []).forEach(function (m) { if (!known.has(m.id)) { jobs.push({ id: m.id, kind: kind }); n++; } });
      page = d.nextPageToken;
    } while (page && n < 2000); // caps one run at 2000 new mails of each kind; already-read ids are skipped, so the next run goes further back
    if (page) capped = true;
  }
  var out = [], samples = [], bodies = {}, i = 0, done = 0, failed = null, orderIds = {}, stats = {}, subsFound = [];
  var dec = function (s) { return new DOMParser().parseFromString(s || '', 'text/html').documentElement.textContent; };
  var sample = function (p, from, text) {
    if (samples.length < 50 && (!p || p.merchant === 'Unknown' || samples.length < 15))
      samples.push((p ? 'OK ' + p.bank + ' ' + p.amount + ' ' + p.merchant : 'SKIPPED') + ' | ' + String(from || '').replace(/^.*</, '').replace(/>.*$/, '') + ' | ' + text.slice(0, 300));
  };
  var worker = async function () {
    while (i < jobs.length && !failed) {
      var job = jobs[i++];
      try {
        if (job.kind === 'alert') {
          var m = await get('messages/' + job.id + '?format=metadata&metadataHeaders=From&metadataHeaders=Subject');
          var h = {}; ((m.payload && m.payload.headers) || []).forEach(function (x) { h[x.name.toLowerCase()] = x.value; });
          // shortcut: bank alerts are read from the ~200-char snippet only; fetch the full body if a bank's format gets missed
          var text = (h.subject || '') + '. ' + dec(m.snippet), p = parseAlert(text, h.from);
          if (p) { p.id = job.id; p.date = Number(m.internalDate); out.push(p); }
          sample(p, h.from, text);
        } else {
          var mo = await get('messages/' + job.id + '?format=full');
          var ho = {}; ((mo.payload && mo.payload.headers) || []).forEach(function (x) { ho[x.name.toLowerCase()] = x.value; });
          var body = bodyText(mo.payload), as = parseAppleSub(ho.subject, body);
          if (as && /apple\.com/i.test(ho.from || '')) { as.date = Number(mo.internalDate); subsFound.push(as); onProgress(++done, jobs.length); continue; }
          var o = parseOrder(ho.subject, body, ho.from), f = String(ho.from || '').toLowerCase();
          var site = (SITES.filter(function (x) { return f.indexOf(x[1]) >= 0; })[0] || ['Other'])[0], st = stats[site] = stats[site] || [0, 0];
          st[0]++; if (o) st[1]++;
          // one unread order mail per app too, so a format the parser misses can be fixed
          if (!o && !bodies['x' + site]) bodies['x' + site] = '=== ' + site + ' mail NOT read\n' + ((ho.subject || '') + '\n' + body).slice(0, 1800).replace(/\d{6,}/g, function (d) { return '…' + d.slice(-2); });
          // one full order mail per app goes into the samples, so its format can be tuned; long digit runs (phone, pin) are masked
          if (o && !bodies[o.merchant]) bodies[o.merchant] = '=== ' + o.merchant + ' order mail · found ₹' + o.amount + ' · items: ' + (o.items.join(' / ') || 'none') + '\n' + ((ho.subject || '') + '\n' + body).slice(0, 1800).replace(/\d{6,}/g, function (d) { return '…' + d.slice(-2); });
          var ok = o && !(o.orderId && orderIds[o.merchant + o.orderId]); // "placed" and "delivered" mails of one order count once
          if (ok) {
            if (o.orderId) orderIds[o.merchant + o.orderId] = 1;
            out.push({ id: job.id, date: Number(mo.internalDate), amount: o.amount, merchant: o.merchant, bank: 'Online', last4: 'orders', orderId: o.orderId, items: o.items.map(function (x) { return x.slice(0, 80); }) });
          }
          sample(ok ? { bank: 'Order', amount: o.amount, merchant: o.merchant } : null, ho.from, (ho.subject || '') + ' . ' + dec(mo.snippet));
        }
      } catch (e) { if (e.code === 'auth') failed = e; }
      onProgress(++done, jobs.length);
    }
  };
  await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(worker));
  if (failed) throw failed;
  return { txns: out, checked: jobs.length, samples: samples.concat(Object.keys(bodies).map(function (k) { return bodies[k]; })), capped: capped, stats: stats, subs: subsFound };
}

if (typeof module !== 'undefined') module.exports = { parseAlert: parseAlert, parseOrder: parseOrder, merchantKey: merchantKey, detectSubs: detectSubs, parseAppleSub: parseAppleSub, categoryOf: categoryOf, appOf: appOf };
