// Reads credit-card alert emails straight from Gmail in the browser (read-only scope).
// Nothing leaves the phone: only amount, card last 4, bank and merchant are kept.
// Written without ?. / ?? so the parser can be tested on this machine's old Node.
var GMAIL = {
  CLIENT_ID: '407882813884-l0lktdc75s09vbd0s661hppb0a81q5e1.apps.googleusercontent.com', // Google Cloud → Credentials → OAuth client ID (Web). Public value, safe to commit.
  SCOPE: 'https://www.googleapis.com/auth/gmail.readonly',
  QUERY: '"credit card" (spent OR debited OR used OR transaction OR txn OR purchase) -statement -"payment received" -"payment of"'
};

var BANKS = [['HDFC', /hdfc/i], ['ICICI', /icici/i], ['SBI', /sbi ?card|state bank/i], ['Axis', /axis/i], ['Kotak', /kotak/i],
  ['AU', /\bau (?:small finance )?bank|aubank/i], ['IDFC', /idfc/i], ['OneCard', /one ?card/i], ['Amex', /american express|amex/i],
  ['RBL', /\brbl/i], ['Yes', /yes ?bank/i], ['IndusInd', /indusind/i], ['HSBC', /hsbc/i], ['Federal', /federal bank/i],
  ['BOB', /bob ?card|bank of baroda/i], ['Citi', /citi ?bank/i], ['SC', /standard chartered/i]];

// One alert email (subject + snippet) → {amount,last4,bank,merchant} or null when it isn't a card spend.
function parseAlert(text, from) {
  var t = String(text || '').replace(/\s+/g, ' ');
  if (!/credit card|card (?:no|ending)|card xx/i.test(t)) return null;
  if (/payment (?:of .{0,30})?(?:has been )?received|credited to your|refund|revers|statement|due date|minimum amount due|reward points|declined|otp|one time password/i.test(t)) return null;
  var am = t.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!am) return null;
  var amount = Number(am[1].replace(/,/g, ''));
  if (!(amount > 0)) return null;
  var c = t.match(/(?:ending(?: in| with)?|card no\.?|card\s*[x*•]+|[x*•]{2,})\s*[x*•]*\s*(\d{4})\b/i);
  var src = String(from || '') + ' ' + t, bank = 'Card';
  for (var i = 0; i < BANKS.length; i++) if (BANKS[i][1].test(src)) { bank = BANKS[i][0]; break; }
  var m = t.match(/\binfo:?\s*([^.]{2,40}?)(?:\.|$)/i) ||
    t.match(/merchant name:?\s*(.{2,40}?)(?:\s+(?:axis|on|date|transaction|available)\b|\.|$)/i) ||
    t.match(/\b(?:at|towards)\s+(?!\d{1,2}:\d{2})([A-Za-z0-9][\w .&'*@\/-]{1,40}?)(?=\s+on\b|\s+dated\b|\s+at\s+\d|\.\s|\.$|,|$)/);
  var merchant = m ? m[1].replace(/\s+/g, ' ').trim() : 'Unknown';
  return { amount: amount, last4: c ? c[1] : '????', bank: bank, merchant: merchant };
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
async function gmailSync(token, after, known, onProgress) {
  var get = async function (u) {
    var r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + u, { headers: { Authorization: 'Bearer ' + token } });
    if (r.status === 401) { localStorage.removeItem('gmail-token'); var e = new Error('Gmail sign-in expired'); e.code = 'auth'; throw e; }
    if (!r.ok) throw new Error('Gmail answered ' + r.status);
    return r.json();
  };
  var q = encodeURIComponent(GMAIL.QUERY + ' after:' + after), ids = [], page = '';
  do {
    var d = await get('messages?maxResults=500&q=' + q + (page ? '&pageToken=' + page : ''));
    (d.messages || []).forEach(function (m) { if (!known.has(m.id)) ids.push(m.id); });
    page = d.nextPageToken;
  } while (page && ids.length < 3000); // shortcut: caps one sync at 3000 new emails; later syncs pick up the rest
  var out = [], i = 0, done = 0, failed = null;
  var dec = function (s) { return new DOMParser().parseFromString(s || '', 'text/html').documentElement.textContent; };
  var worker = async function () {
    while (i < ids.length && !failed) {
      var id = ids[i++];
      try {
        var m = await get('messages/' + id + '?format=metadata&metadataHeaders=From&metadataHeaders=Subject');
        var h = {}; ((m.payload && m.payload.headers) || []).forEach(function (x) { h[x.name.toLowerCase()] = x.value; });
        // shortcut: reads only the ~200-char snippet; enough for bank alerts, fetch full body if a bank's format gets missed
        var p = parseAlert((h.subject || '') + '. ' + dec(m.snippet), h.from);
        if (p) { p.id = id; p.date = Number(m.internalDate); out.push(p); }
      } catch (e) { if (e.code === 'auth') failed = e; }
      onProgress(++done, ids.length);
    }
  };
  await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(worker));
  if (failed) throw failed;
  return { txns: out, checked: ids.length };
}

if (typeof module !== 'undefined') module.exports = { parseAlert: parseAlert, merchantKey: merchantKey };
