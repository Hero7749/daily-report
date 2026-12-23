// 報告頁面的小幫手：表格包裝、手機卡片化、漲紅跌綠自動上色
(function () {
  var body = document.querySelector('.report-body') || document.querySelector('.latest-excerpt');
  function ready() { document.documentElement.className = ''; }
  if (!body) { ready(); return; }

  // 帶正負號的數字，例如 +1.23%、-0.5%、−12 bp、▲3.2%、+120 億
  var SIGNED = /^[▲▼△▽]?\s*([+\-−–])\s*\d[\d,]*(\.\d+)?\s*(%|％|bp|bps|點|億|萬|張|元)?/i;
  var ARROW = /^([▲△]|[▼▽])\s*\d/;
  var NUMERIC = /^[▲▼△▽+\-−–$＄]?\s*\d[\d,]*(\.\d+)?\s*(%|％|bp|bps|點|億|萬|張|元|x|倍)?$/i;
  var PCT = /(\d+(\.\d+)?)\s*[%％]/;

  function classify(td, head) {
    var t = td.textContent.trim();
    if (!t || t === '-' || t === '—') return;
    if (NUMERIC.test(t)) td.classList.add('num');

    if (head === '分數') return; // 天氣分數不是漲跌
    if (/理由|主因|原因|重點|條件|說明|備註/.test(head || '')) return; // 敘述欄不上色
    var dir = 0;
    var m = t.match(SIGNED) || t.match(/^(?:盤前|盤中|盤後|夜盤)\s*([+\-−])\s*\d/);
    if (m) dir = (m[1] === '+') ? 1 : -1;
    else {
      var a = t.match(ARROW);
      if (a) dir = /[▲△]/.test(a[1]) ? 1 : -1;
    }
    if (!dir || !/[1-9]/.test((t.match(/\d[\d,.]*/) || [''])[0])) return; // 0 不標漲跌色

    td.classList.add(dir > 0 ? 'pos' : 'neg');
    var p = t.match(PCT);
    if (p && parseFloat(p[1]) >= 5) td.classList.add('big');
  }

  // ── 週曆 ───────────────────────────────────────────────
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  var SESSIONS = [
    { re: /盤前/, key: 'pre', label: '盤前', icon: '🌅' },
    { re: /盤中/, key: 'mid', label: '盤中', icon: '☀️' },
    { re: /盤後/, key: 'post', label: '盤後', icon: '🌙' },
    { re: /全天|未定|📌/, key: 'all', label: '全天或時間未定', icon: '📌' }
  ];
  var TICKER = /^([A-Z][A-Z0-9.]{0,5}(?:\s*[、,／\/]\s*[A-Z][A-Z0-9.]{0,5})*)(?=\s|$|（)\s*(.*)$/;
  var TIME = /(\d{1,2}:\d{2}(?:\+1)?)/;

  // 「📈 AMD 財報（會議 06:00+1）」→ [{icon, ticker, name, note, time, est}]
  function parseItem(raw) {
    var t = raw.replace(/\s+/g, ' ').trim();
    if (!t || t === '—' || t === '-') return [];
    var m = t.match(/^((?:[^\w\s\u3400-\u9fff（(]|\uFE0F|\u200D)+)\s*/);
    var icon = m ? m[1].trim() : '';
    var rest = m ? t.slice(m[0].length) : t;
    var tw = /🇹🇼/.test(icon);
    if (tw) icon = icon.replace(/🇹🇼/g, '').trim() || '🇹🇼';
    var est = /預估/.test(rest);
    var tm = rest.match(TIME);
    var time = tm ? tm[1] : '';
    var call = time && /會議/.test(rest);
    var clean = rest.replace(/（[^）]*）/g, function (x) {
      return /預估|會議|\d{1,2}:\d{2}/.test(x) ? '' : x;
    }).replace(TIME, '').replace(/\s+/g, ' ').trim();

    var tk = /🏛|💰|⚖️|🗳/.test(icon) ? null : clean.match(TICKER);
    if (tk) {
      var note = tk[2].trim();
      return tk[1].split(/\s*[、,／\/]\s*/).map(function (sym) {
        return { icon: icon, ticker: sym, name: note, time: time, call: call, est: est, tw: tw };
      });
    }
    return [{ icon: icon, ticker: '', name: clean, time: time, call: call, est: est, tw: tw }];
  }

  // ── 公司 icon ──────────────────────────────────────────
  // 圖庫沒有或過時的代號改用文字；公司名稱對應圖庫代號；高股息 ETF 用發行投信
  var NO_LOGO = { OKLO: 1, SSPC: 1 };
  var NAME_LOGO = { '台積電': 'TSM', '鴻海': '2317.TW', '聯發科': '2454.TW', '廣達': '2382.TW', '華邦電': '2344.TW', '南亞科': '2408.TW', '緯創': '3231.TW', '台達電': '2308.TW', '聯電': 'UMC', 'SK 海力士': 'SKHY', 'Anthropic': 'ANT' };
  var ISSUER = { '00929': '復', '00919': '群', '00946': '群', '00962': '台' };
  var BY_NAME = new RegExp('^\\s*(' + Object.keys(NAME_LOGO).join('|') + ')');
  function logo(sym) {
    var s = el('span', 'logo');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('data-t', ISSUER[sym] || sym.replace(/\..*$/, '').slice(0, 2));
    if (NO_LOGO[sym] || /^00\d/.test(sym)) return s;
    var img = new Image();
    img.alt = '';
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      if (img.naturalWidth < 2) return;
      var k = tone(img);
      if (k) s.classList.add(k);
      s.classList.add('ok');
      s.appendChild(img);
    };
    img.src = 'https://financialmodelingprep.com/image-stock/' + encodeURIComponent(sym) + '.png';
    return s;
  }
  // 自帶底色的 logo 填滿；去背的白色 logo（AMZN、NOK…）放淺底會看不見，改放深底
  var tones = {};
  function tone(img) {
    if (img.src in tones) return tones[img.src];
    var n = 32, c = document.createElement('canvas'), light = 0, solid = 0;
    c.width = c.height = n;
    try {
      var x = c.getContext('2d');
      x.drawImage(img, 0, 0, n, n);
      var p = x.getImageData(0, 0, n, n).data;
      for (var i = 0; i < p.length; i += 4) {
        if (p[i + 3] < 100) continue;
        solid++;
        if (.2126 * p[i] + .7152 * p[i + 1] + .0722 * p[i + 2] > 205) light++;
      }
    } catch (e) { return ''; }
    return (tones[img.src] = solid > n * n * .93 ? 'full' : light > solid * .7 ? 'on-dark' : '');
  }
  // 總經、休市等不是個股的事件：單色線條圖示
  var GLYPH = {
    macro: 'M3 8l7-4 7 4zM5 9v5M8.3 9v5M11.7 9v5M15 9v5M3 16h14',
    day: 'M4 5h12v11H4zM4 8.5h12M7.5 3v3M12.5 3v3',
    cash: 'M10 3.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM10 6.5v7M12 8.2c-.8-1-3.8-1-3.8.6 0 1.7 3.8.8 3.8 2.5 0 1.6-3.2 1.5-4 .4'
  };
  function glyph(kind) {
    var s = el('span', 'logo glyph');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 20 20"><path d="' + GLYPH[kind] + '"/></svg>';
    return s;
  }
  // 產業標籤：同一類固定同色；舊報告的舊分類名稱也對應到現在的 12 類
  var TAGS = [
    [/ETF|基金/, 'etf'], [/量子/, 'quant'], [/太空/, 'space'], [/資安|軟體|SaaS|AI 平台/, 'soft'],
    [/金融科技|加密/, 'fin'], [/記憶體|^儲存|／儲存/, 'mem'], [/能源|核能|AI 電力/, 'power'],
    [/算力|Neocloud|伺服器|電力/, 'cloud'], [/光通訊|光學|光材料|網通|通訊設備/, 'opt'], [/代工|設備|測試/, 'fab'],
    [/科技巨頭|雲端|終端|電動車|串流/, 'big'], [/晶片|IC|處理器|EDA|IP|類比/, 'chip']
  ];
  function addTags(table, heads) {
    heads.forEach(function (h, i) {
      if (h !== '產業') return;
      table.querySelectorAll('tbody tr').forEach(function (tr) {
        var td = tr.children[i], t = td && td.textContent.trim();
        if (!t || /^[—\-]$/.test(t)) return;
        var hit = TAGS.filter(function (x) { return x[0].test(t); })[0];
        td.textContent = '';
        td.appendChild(el('span', 'tag' + (hit ? ' tag-' + hit[1] : ''), t));
      });
    });
  }

  // 點股票：美股在頁面上開 K 線視窗；台股（TradingView 不開放嵌入）開新分頁到 Yahoo 股市
  var TW_CODE = { 'TSM': '2330', 'UMC': '2303' };
  function symLink(sym, text, tw) {
    var code = tw ? TW_CODE[sym] || sym.replace('.TW', '') : /^00\d/.test(sym) ? sym : '';
    var a = el('a', 'sym', text);
    a.insertBefore(logo(sym), a.firstChild);
    a.target = '_blank';
    a.rel = 'noopener';
    if (code) { a.href = 'https://tw.stock.yahoo.com/quote/' + code + '.TW/technical-analysis'; a.title = '在 Yahoo 股市看走勢（開新分頁）'; return a; }
    a.href = 'https://www.tradingview.com/symbols/' + encodeURIComponent(sym) + '/';
    a.title = '看 ' + sym + ' 走勢圖';
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || !window.HTMLDialogElement) return;
      e.preventDefault();
      openChart(sym);
    });
    return a;
  }
  var dlg = null;
  function openChart(sym) {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'quote-dlg';
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
      dlg.addEventListener('close', function () { dlg.textContent = ''; document.documentElement.classList.remove('locked'); });
      document.body.appendChild(dlg);
    }
    var css = getComputedStyle(document.documentElement), v = function (n) { return css.getPropertyValue(n).trim(); };
    var up = v('--c-up'), down = v('--c-down'), o = { 'paneProperties.backgroundType': 'solid', 'paneProperties.background': v('--paper') };
    ['', 'border', 'wick'].forEach(function (p) {
      o['mainSeriesProperties.candleStyle.' + (p ? p + 'Up' : 'up') + 'Color'] = up;
      o['mainSeriesProperties.candleStyle.' + (p ? p + 'Down' : 'down') + 'Color'] = down;
    });
    var head = el('header', 'qd-head'), ttl = el('h2', null, sym), x = el('button', 'qd-close', '關閉');
    ttl.insertBefore(logo(sym), ttl.firstChild);
    x.type = 'button';
    x.addEventListener('click', function () { dlg.close(); });
    head.appendChild(ttl);
    head.appendChild(x);
    var f = document.createElement('iframe');
    f.title = sym + ' 走勢圖（TradingView）';
    f.src = 'https://s.tradingview.com/widgetembed/?' + new URLSearchParams({
      symbol: sym, interval: 'D', theme: 'dark', style: '1', locale: 'zh_TW', timezone: 'Asia/Taipei', hidesidetoolbar: '1', withdateranges: '1',
      saveimage: '0', symboledit: '0', overrides: JSON.stringify(o), studies_overrides: JSON.stringify({ 'volume.volume.color.0': down, 'volume.volume.color.1': up })
    });
    var foot = el('p', 'qd-links', '其他平台');
    [['富途牛牛', 'https://www.futunn.com/stock/' + sym.replace('.', '-') + '-US'], ['Yahoo 股市', 'https://tw.stock.yahoo.com/quote/' + sym],
      ['TradingView', 'https://www.tradingview.com/symbols/' + sym + '/']].forEach(function (l) {
      var a = el('a', null, l[0]);
      a.href = l[1];
      a.target = '_blank';
      a.rel = 'noopener';
      foot.appendChild(a);
    });
    dlg.textContent = '';
    dlg.setAttribute('aria-label', sym + ' 走勢圖');
    dlg.appendChild(head);
    dlg.appendChild(f);
    dlg.appendChild(foot);
    document.documentElement.classList.add('locked');
    dlg.showModal();
  }

  // 表格裡每一檔股票前面放 icon
  var STOCK_COL = /^(代號|公司|標的|核心個股|ETF$|台股／高股息|項目|事件|最強|最弱|最佳|最差|週[漲跌]幅前)/;
  var SYMS = /^(\s*)((?:[A-Z][A-Z0-9.]{0,5}|00\d{3}[A-Z]?)(?:\s*[、；／\/]\s*(?:[A-Z][A-Z0-9.]{0,5}|00\d{3}[A-Z]?))*)(?=\s|$|（|\(|；)/;
  var NOT_STOCK = /^(VIX|KOSPI|BTC|ETH|SOL|WTI|NQ|ES|YM|CPI|PPI|PCE|GDP|ADP|ISM|FOMC|LPR|EPS|AI|IC|SEC|FCC|ADR|ETF|PMI|JOLTS|SOX|HBM\d*|MSCI|FTSE|CES|GTC|OPEC|EIA|ECB|BOJ|FED|USDC|PC|US|UK|EU|Q\d|H\d|FY\d*|FQ\d)$/;
  var stockTables = [];
  function addLogos(table, heads) {
    var rows = table.querySelectorAll('tbody tr');
    heads.forEach(function (h, i) {
      if (!STOCK_COL.test(h)) return;
      var none = [], hit = 0;
      rows.forEach(function (tr) {
        var td = tr.children[i];
        if (!td || !td.textContent.trim()) return;
        var n = document.createTreeWalker(td, NodeFilter.SHOW_TEXT).nextNode();
        while (n && !n.nodeValue.trim()) n = n.nextSibling;
        if (!n || n.nodeType !== 3) return;
        var tw = n.nodeValue.match(BY_NAME), m = n.nodeValue.match(SYMS), box = el('span', 'tk');
        if (tw) {
          var code = NAME_LOGO[tw[1]], isTw = !/^(SKHY|ANT)$/.test(code) && !/ADR/.test(n.nodeValue);
          var label = n.nodeValue.trim().match(isTw ? /^\S+(?:\s\d{4})?/ : /^.*?(?=（|\s\(|$)/)[0];
          box.appendChild(symLink(code, label, isTw));
          n.nodeValue = n.nodeValue.replace(/^\s+/, '').slice(label.length);
        }
        else if (m && !m[2].split(/\s*[、；／\/]\s*/).some(function (s) { return NOT_STOCK.test(s); })) {
          m[2].split(/(\s*[、；／\/]\s*)/).forEach(function (s, k) {
            box.appendChild(k % 2 === 0 ? symLink(s, s) : document.createTextNode(s));
          });
          n.nodeValue = n.nodeValue.slice(m[0].length);
        } else { none.push(td); return; }
        hit++;
        n.parentNode.insertBefore(box, n);
        box.appendChild(n);
      });
      if (hit >= none.length) none.forEach(function (td) { td.insertBefore(el('span', 'logo blank'), td.firstChild); });
    });
  }

  function renderItem(it) {
    var li = el('li', 'wc-item' + (it.est ? ' est' : ''));
    li.appendChild(el('span', 'wc-time', it.time || ''));
    var main = el('span', 'wc-main');
    var held = !it.ticker && (/💰|⚖️/.test(it.icon) || /^00\d{3}/.test(it.name)) && (it.name || '').match(SYMS);
    var twn = (it.name || '').match(BY_NAME);
    if (it.ticker && !NOT_STOCK.test(it.ticker)) { /* icon 在連結裡 */ }
    else if (twn) main.appendChild(logo(NAME_LOGO[twn[1]]));
    else if (held && !NOT_STOCK.test(held[2])) main.appendChild(logo(held[2]));
    else main.appendChild(glyph(/💰/.test(it.icon) ? 'cash' : /休市|收盤|假期/.test(it.name) ? 'day' : 'macro'));
    if (it.ticker) {
      var a = NOT_STOCK.test(it.ticker) ? el('span', 'wc-sym', it.ticker) : symLink(it.ticker === 'SK' ? 'SKHY' : it.ticker, it.ticker);
      a.classList.add('wc-sym');
      main.appendChild(a);
    }
    var text = (it.tw && !/^(台|臺)/.test(it.name) ? '台灣 ' : '') + (it.name || '') + (it.call ? '會議' : '');
    if (text) main.appendChild(document.createTextNode((it.ticker ? ' ' : '') + text));
    if (it.est) main.appendChild(el('span', 'wc-est', '預估'));
    li.appendChild(main);
    return li;
  }

  function buildCalendar(table) {
    var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    var days = heads.slice(1).map(function (h) {
      var d = h.match(/(\d{1,2}\/\d{1,2})/);
      var w = h.match(/[（(]([一二三四五六日])[）)]/);
      return { date: d ? d[1] : h, wd: w ? w[1] : '', today: /📍|今天/.test(h), sessions: {} };
    });
    var count = 0;
    table.querySelectorAll('tbody tr').forEach(function (tr) {
      var cells = tr.children;
      var label = cells[0] ? cells[0].textContent : '';
      var ses = SESSIONS.filter(function (s) { return s.re.test(label); })[0] || SESSIONS[3];
      for (var i = 1; i < cells.length && i - 1 < days.length; i++) {
        var parts = cells[i].innerHTML.split(/<br\s*\/?>/i).map(function (h) {
          var tmp = document.createElement('div');
          tmp.innerHTML = h;
          return tmp.textContent;
        });
        var items = [];
        parts.forEach(function (p) { items = items.concat(parseItem(p)); });
        if (items.length) {
          days[i - 1].sessions[ses.key] = (days[i - 1].sessions[ses.key] || []).concat(items);
          count += items.length;
        }
      }
    });
    if (!count) return null;

    var root = el('div', 'wcal');
    root.style.setProperty('--cols', days.length);
    days.forEach(function (d) {
      var col = el('section', 'wc-day' + (d.today ? ' today' : ''));
      var hd = el('header', 'wc-head');
      hd.appendChild(el('span', 'wc-wd', d.wd ? '週' + d.wd : ''));
      hd.appendChild(el('span', 'wc-date', d.date));
      if (d.today) hd.appendChild(el('span', 'wc-today', '今天'));
      col.appendChild(hd);
      var any = false;
      SESSIONS.forEach(function (s) {
        var items = d.sessions[s.key];
        if (!items || !items.length) return;
        any = true;
        var box = el('div', 'wc-ses wc-' + s.key);
        var sh = el('h3', null, s.label);
        sh.setAttribute('data-icon', s.icon);
        box.appendChild(sh);
        var ul = el('ul');
        items.forEach(function (it) { ul.appendChild(renderItem(it)); });
        box.appendChild(ul);
        col.appendChild(box);
      });
      if (!any) col.appendChild(el('p', 'wc-empty', '無重大事件'));
      root.appendChild(col);
    });
    return root;
  }

  // 週曆表格（首欄「時段」、其餘欄為日期）→ 轉成財報週曆卡片
  body.querySelectorAll('table').forEach(function (table) {
    var th = table.querySelectorAll('thead th');
    var dateHeads = Array.prototype.slice.call(th, 1).filter(function (h) { return /\d{1,2}\/\d{1,2}/.test(h.textContent); }).length;
    var sesRows = Array.prototype.filter.call(table.querySelectorAll('tbody tr'), function (tr) {
      return tr.children[0] && /盤前|盤中|盤後|全天/.test(tr.children[0].textContent);
    }).length;
    if (th.length >= 2 && dateHeads >= 1 && dateHeads === th.length - 1 && (/時段/.test(th[0].textContent) || sesRows >= 2)) {
      var cal = buildCalendar(table);
      if (cal) table.parentNode.replaceChild(cal, table);
    }
  });

  // ── 趨勢圖：首欄表頭以「📉」開頭的表格 → 每欄一張小圖（共用日期軸）──────────
  // 欄名含「買賣超」畫成紅綠柱狀（台股慣例：紅＝正、綠＝負），其餘畫折線；原表格收進「查看數據表」。
  var SVGNS = 'http://www.w3.org/2000/svg';

  function sv(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }
  function parseVal(t) {
    t = (t || '').replace(/[,\s]/g, '').replace(/[−–]/g, '-');
    var m = t.match(/^[+\-]?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }
  function decimalsOf(texts) {
    var d = 0;
    texts.forEach(function (t) { var m = (t || '').match(/\.(\d+)/); if (m) d = Math.max(d, Math.min(2, m[1].length)); });
    return d;
  }
  function fmtN(v, d, sign) {
    var s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (v < 0 ? '-' : (sign && v > 0 ? '+' : '')) + s;
  }
  // 刻度：在資料範圍（上下各留 8%）內取 2–4 個整數刻度，不把軸硬撐到整數邊界
  function niceTicks(lo, hi, parts) {
    var raw = (hi - lo) / (parts || 3), p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), n = raw / p;
    var step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
    var out = [];
    for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
    return { ticks: out, step: step };
  }
  function textW(s) {
    var w = 0;
    for (var i = 0; i < s.length; i++) w += /[㐀-鿿]/.test(s.charAt(i)) ? 12 : 7.3;
    return w;
  }
  function barPath(x, yTop, w, h, r, up) {
    r = Math.min(r, h, w / 2);
    if (up) {
      return 'M' + f1(x) + ' ' + f1(yTop + h) + 'V' + f1(yTop + r) + 'Q' + f1(x) + ' ' + f1(yTop) + ' ' + f1(x + r) + ' ' + f1(yTop) +
        'H' + f1(x + w - r) + 'Q' + f1(x + w) + ' ' + f1(yTop) + ' ' + f1(x + w) + ' ' + f1(yTop + r) + 'V' + f1(yTop + h) + 'Z';
    }
    var yb = yTop + h;
    return 'M' + f1(x) + ' ' + f1(yTop) + 'V' + f1(yb - r) + 'Q' + f1(x) + ' ' + f1(yb) + ' ' + f1(x + r) + ' ' + f1(yb) +
      'H' + f1(x + w - r) + 'Q' + f1(x + w) + ' ' + f1(yb) + ' ' + f1(x + w) + ' ' + f1(yb - r) + 'V' + f1(yTop) + 'Z';
  }
  function lastIndex(vals) {
    for (var i = vals.length - 1; i >= 0; i--) if (vals[i] != null) return i;
    return -1;
  }

  // 週線／月線：讀籌碼歷史檔（assets/data/tw-chips.csv），只取到該篇報告當天，再按週／月彙整
  var WINS = { d: null, w: [[4, '4 週'], [52, '52 週']], m: [[3, '3 個月'], [12, '12 個月']] };
  var KEEP = { w: 104, m: 1000 };
  function histUrl() {
    var sc = document.querySelector('script[src*="assets/app.js"]');
    return sc ? sc.src.replace(/app\.js(\?.*)?$/, 'data/tw-chips.csv') : null;
  }
  function reportDate() {
    var t = document.querySelector('.report-meta time');
    return t ? (t.getAttribute('datetime') || '').slice(0, 10) : '';
  }
  function aggregate(rows, names, series, key) {
    var groups = [], idx = {};
    rows.forEach(function (r) {
      var d = r[0], k;
      if (key === 'm') k = d.slice(0, 7);
      else {
        var dt = new Date(d + 'T00:00:00Z'), back = (dt.getUTCDay() + 6) % 7;
        k = new Date(dt.getTime() - back * 864e5).toISOString().slice(0, 10);
      }
      if (!(k in idx)) { idx[k] = groups.length; groups.push({ last: d, rows: [] }); }
      var g = groups[idx[k]];
      g.last = d;
      g.rows.push(r);
    });
    groups = groups.slice(-KEEP[key]);
    var vals = series.map(function (s) {
      var col = names.indexOf(s.name);
      return groups.map(function (g) {
        if (col < 0) return null;
        var xs = g.rows.map(function (r) { return r[col]; }).filter(function (v) { return v != null; });
        if (!xs.length) return null;
        return s.bar ? xs.reduce(function (a, b) { return a + b; }, 0) : xs[xs.length - 1];
      });
    });
    var axis = groups.map(function (g) { return key === 'm' ? g.last.slice(0, 7).replace('-', '/') : g.last.replace(/-/g, '/'); });
    var tips = groups.map(function (g) { return key === 'm' ? g.last.slice(0, 7).replace('-', '/') + ' 月' : g.last.replace(/-/g, '/') + ' 當週'; });
    return { key: key, axis: axis, tips: tips, vals: vals };
  }

  function buildTrend(table) {
    var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    var trs = Array.prototype.slice.call(table.querySelectorAll('tbody tr'));
    var dates = trs.map(function (tr) {
      var t = tr.children[0] ? tr.children[0].textContent.trim() : '';
      var m = t.match(/(\d{1,2})[\/\-](\d{1,2})$/);
      return m ? ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) : t;
    });
    var series = [], dvals = [];
    heads.forEach(function (name, c) {
      if (c === 0) return;
      var texts = trs.map(function (tr) { return tr.children[c] ? tr.children[c].textContent.trim() : ''; });
      var vals = texts.map(parseVal);
      if (vals.filter(function (v) { return v != null; }).length < 2) return;
      var um = name.match(/[（(]([^）)]+)[）)]\s*$/);
      series.push({ name: name, short: name.replace(/\s*[（(][^）)]*[）)]\s*$/, ''), unit: um ? um[1] : '',
        d: decimalsOf(texts), bar: /買賣超/.test(name) });
      dvals.push(vals);
    });
    if (!series.length || dates.length < 2) return null;
    // 歷史檔才有的數列：先佔位，讀到檔案再補（舊報告也適用）
    var EXTRA = '台指期全市場未平倉量（口）';
    if (!series.some(function (s) { return s.name === EXTRA; }) && window.fetch && histUrl()) {
      series.push({ name: EXTRA, short: '台指期全市場未平倉量', unit: '口', d: 0, bar: false, extra: true });
      dvals.push(dates.map(function () { return null; }));
    }
    // 外資淨空單和全市場未平倉放在一起看
    var rank = function (s) { return /全市場未平倉/.test(s.name) ? 4 : /淨空單/.test(s.name) ? 3 : /融資/.test(s.name) ? 2 : /買賣超/.test(s.name) ? 1 : 0; };
    var order = series.map(function (s, i) { return i; }).sort(function (a, b) { return rank(series[a]) - rank(series[b]) || a - b; });
    series = order.map(function (i) { return series[i]; });
    dvals = order.map(function (i) { return dvals[i]; });
    series.forEach(function (s) {
      s.label = s.name.replace(/^外資台指期淨空單/, '外資台指期未平倉淨空單');
      s.short = s.short.replace(/^外資台指期淨空單/, '外資未平倉淨空單');
    });
    var views = { d: { key: 'd', axis: dates, tips: dates, vals: dvals } };
    var view = views.d;

    var fig = el('figure', 'trend');
    var bar = el('div', 'tr-views');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '週期');
    var btns = {};
    [['d', '日'], ['w', '週'], ['m', '月']].forEach(function (p) {
      var bt = el('button', 'tr-view', p[1]);
      bt.type = 'button';
      bt.setAttribute('aria-pressed', p[0] === 'd' ? 'true' : 'false');
      if (p[0] !== 'd') bt.disabled = true;
      bt.addEventListener('click', function () { setView(p[0], true); });
      btns[p[0]] = bt;
      bar.appendChild(bt);
    });
    var grid = el('div', 'trend-grid');
    var tip = el('div', 'tr-tip');
    tip.hidden = true;
    tip.setAttribute('aria-hidden', 'true');
    fig.appendChild(bar);
    fig.appendChild(grid);
    fig.appendChild(tip);
    var cur = null;

    var charts = series.map(function (s, k) {
      var box = el('section', 'tr-chart');
      box.tabIndex = 0;
      var head = el('header', 'tr-head');
      head.appendChild(el('span', 'tr-name', s.label));
      var lastEl = el('span', 'tr-last');
      head.appendChild(lastEl);
      var deltas = el('div', 'tr-deltas');
      head.appendChild(deltas);
      box.appendChild(head);
      var svg = sv('svg', { 'class': 'tr-svg', role: 'img', focusable: 'false' });
      box.appendChild(svg);
      grid.appendChild(box);
      return { s: s, k: k, box: box, svg: svg, lastEl: lastEl, deltas: deltas, li: -1, geom: null, cross: null, hdot: null, bars: [] };
    });

    function fillHead(c) {
      var s = c.s, vals = view.vals[c.k], li = lastIndex(vals), n = vals.length;
      c.li = li;
      c.lastEl.textContent = li >= 0 ? fmtN(vals[li], s.d, s.bar) : '—';
      if (s.unit) c.lastEl.appendChild(el('small', null, ' ' + s.unit));
      c.deltas.textContent = '';
      function addDelta(label, v) {
        if (v == null || isNaN(v)) return;
        var sp = el('span', 'tr-d' + (v > 0 ? ' pos' : v < 0 ? ' neg' : ''));
        sp.appendChild(el('span', 'k', label + ' '));
        sp.appendChild(document.createTextNode(fmtN(v, s.d, true)));
        c.deltas.appendChild(sp);
      }
      var wins = WINS[view.key] || [[5, '5 日'], [n, n + ' 日']];
      wins.forEach(function (w) {
        if (li < 0) return;
        if (s.bar) {
          if (li - w[0] + 1 < 0) return;
          var t = 0;
          for (var i = li - w[0] + 1; i <= li; i++) t += vals[i] || 0;
          addDelta(w[1] + '合計', t);
        } else {
          var j = li - w[0];
          if (w[0] === n && view.key === 'd') j = vals.findIndex(function (v) { return v != null; });
          if (j >= 0 && j < li && vals[j] != null) addDelta(w[1], vals[li] - vals[j]);
        }
      });
      c.svg.setAttribute('aria-label', s.label + '：' + view.axis[0] + ' 到 ' + view.axis[n - 1] +
        '，最新 ' + c.lastEl.textContent);
    }

    function draw(c) {
      var s = c.s, svg = c.svg, vals = view.vals[c.k], n = vals.length, axis = view.axis;
      var W = Math.max(200, Math.floor(svg.getBoundingClientRect().width || c.box.clientWidth - 24));
      var top = 8, H = Math.round(parseFloat(getComputedStyle(svg).height)) || 120, plotH = H - top - 20, axisY = top + plotH;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('height', H);
      var present = vals.filter(function (v) { return v != null; });
      if (!present.length) { c.geom = null; return; }
      var min = Math.min.apply(null, present), max = Math.max.apply(null, present);
      if (s.bar) { min = Math.min(0, min); max = Math.max(0, max); }
      var pad = (max - min) * 0.08 || Math.abs(max) * 0.05 || 1;
      var lo = s.bar && min === 0 ? 0 : min - pad, hi = s.bar && max === 0 ? 0 : max + pad;
      var nt = niceTicks(lo, hi, plotH > 130 ? 4.5 : 3), ticks = nt.ticks;
      var wan = Math.max(Math.abs(lo), Math.abs(hi)) >= 100000;
      if (!ticks.length) ticks = [Math.round((lo + hi) / 2)];
      var labels = ticks.map(function (t) {
        return wan ? (t === 0 ? '0' : fmtN(t / 10000, nt.step % 10000 ? 1 : 0) + '萬') : fmtN(t, nt.step < 1 ? (nt.step < 0.1 ? 2 : 1) : 0);
      });
      var gutter = Math.ceil(Math.max.apply(null, labels.map(textW))) + 10;
      var plotW = W - gutter, band = plotW / n;
      var x = function (i) { return (i + 0.5) * band; };
      var y = function (v) { return top + (hi - v) / (hi - lo || 1) * plotH; };

      ticks.forEach(function (t, k) {
        var yy = Math.round(y(t)) + 0.5;
        sv('line', { x1: 0, x2: f1(plotW), y1: yy, y2: yy, 'class': t === 0 ? 'tr-grid zero' : 'tr-grid' }, svg);
        sv('text', { x: W - 1, y: yy + 3.5, 'text-anchor': 'end', 'class': 'tr-tick' }, svg).textContent = labels[k];
      });
      var last = Math.min(n - 1, Math.max(2, Math.min(7, Math.floor(plotW / 120)))), marks = [];
      for (var q = 0; q <= last; q++) marks.push(Math.round(q * (n - 1) / last));
      marks.forEach(function (i, k) {
        sv('text', { x: f1(k === 0 ? 0 : k === last ? plotW : x(i)), y: H - 4, 'text-anchor': k === 0 ? 'start' : k === last ? 'end' : 'middle', 'class': 'tr-tick' }, svg).textContent = axis[i];
      });

      c.bars = [];
      if (s.bar) {
        var bw = Math.max(1, Math.min(24, band - 2, band * 0.8)), y0 = y(0);
        vals.forEach(function (v, i) {
          if (v == null) return;
          var yv = y(v), h = Math.max(0.75, Math.abs(yv - y0));
          var p = sv('path', { d: barPath(x(i) - bw / 2, v >= 0 ? y0 - h : y0, bw, h, 4, v >= 0), 'class': 'tr-bar ' + (v >= 0 ? 'pos' : 'neg') }, svg);
          p.setAttribute('data-i', i);
          c.bars.push(p);
        });
      } else {
        var segs = [], seg = [];
        vals.forEach(function (v, i) {
          if (v == null) { if (seg.length) segs.push(seg); seg = []; } else seg.push([x(i), y(v)]);
        });
        if (seg.length) segs.push(seg);
        segs.forEach(function (pts) {
          var d = pts.map(function (p, k) { return (k ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }).join('');
          if (pts.length > 1) sv('path', { d: d + 'L' + f1(pts[pts.length - 1][0]) + ' ' + axisY + 'L' + f1(pts[0][0]) + ' ' + axisY + 'Z', 'class': 'tr-area' }, svg);
          sv('path', { d: d, 'class': 'tr-line' }, svg);
        });
        if (c.li >= 0) sv('circle', { cx: f1(x(c.li)), cy: f1(y(vals[c.li])), r: 4, 'class': 'tr-dot' }, svg);
      }
      c.cross = sv('line', { y1: top, y2: axisY, 'class': 'tr-cross', visibility: 'hidden' }, svg);
      c.hdot = s.bar ? null : sv('circle', { r: 4, 'class': 'tr-dot', visibility: 'hidden' }, svg);
      c.geom = { x: x, y: y, band: band, n: n };
    }

    function setHover(c, i) {
      if (!c.geom) return;
      var on = i != null;
      c.cross.setAttribute('visibility', on ? 'visible' : 'hidden');
      if (on) { c.cross.setAttribute('x1', f1(c.geom.x(i))); c.cross.setAttribute('x2', f1(c.geom.x(i))); }
      if (c.hdot) {
        var v = on ? view.vals[c.k][i] : null;
        c.hdot.setAttribute('visibility', v != null ? 'visible' : 'hidden');
        if (v != null) { c.hdot.setAttribute('cx', f1(c.geom.x(i))); c.hdot.setAttribute('cy', f1(c.geom.y(v))); }
      }
      c.bars.forEach(function (b) { b.classList.toggle('dim', on && +b.getAttribute('data-i') !== i); });
    }

    function show(i, src) {
      if (!src.geom) return;
      cur = i;
      charts.forEach(function (c) { setHover(c, i); });
      tip.textContent = '';
      tip.appendChild(el('div', 'd', view.tips[i]));
      series.forEach(function (s, k) {
        var v = view.vals[k][i], row = el('div', 'r');
        row.appendChild(el('span', 'key' + (s.bar ? ' bar ' + ((v || 0) >= 0 ? 'pos' : 'neg') : '')));
        row.appendChild(el('span', 'v', v == null ? '—' : fmtN(v, s.d, s.bar) + (s.unit ? ' ' + s.unit : '')));
        row.appendChild(el('span', 'n', s.short + (s.bar && view.key !== 'd' ? (view.key === 'w' ? '（週合計）' : '（月合計）') : '')));
        tip.appendChild(row);
      });
      tip.hidden = false;
      var fr = fig.getBoundingClientRect(), sr = src.svg.getBoundingClientRect();
      var gx = sr.left - fr.left + src.geom.x(i), tw = tip.offsetWidth;
      var left = gx + 14 + tw > fr.width ? gx - 14 - tw : gx + 14;
      tip.style.left = Math.max(0, Math.min(left, fr.width - tw)) + 'px';
      tip.style.top = (sr.top - fr.top + 2) + 'px';
    }
    function hide() {
      cur = null;
      charts.forEach(function (c) { setHover(c, null); });
      tip.hidden = true;
    }
    function idx(c, ev) {
      var r = c.svg.getBoundingClientRect();
      return Math.max(0, Math.min(c.geom.n - 1, Math.floor((ev.clientX - r.left) / c.geom.band)));
    }

    charts.forEach(function (c) {
      c.svg.addEventListener('pointermove', function (ev) { if (c.geom) show(idx(c, ev), c); });
      c.svg.addEventListener('pointerdown', function (ev) { if (c.geom) show(idx(c, ev), c); });
      c.svg.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') hide(); });
      c.box.addEventListener('focus', function () { show(cur == null ? c.li : cur, c); });
      c.box.addEventListener('blur', function () { if (!fig.contains(document.activeElement)) hide(); });
      c.box.addEventListener('keydown', function (ev) {
        var i = cur == null ? c.li : cur;
        if (ev.key === 'ArrowLeft') i = Math.max(0, i - 1);
        else if (ev.key === 'ArrowRight') i = Math.min(view.axis.length - 1, i + 1);
        else if (ev.key === 'Escape') { hide(); return; } else return;
        ev.preventDefault();
        show(i, c);
      });
    });
    document.addEventListener('pointerdown', function (ev) { if (!fig.contains(ev.target)) hide(); });

    var det = document.createElement('details');
    det.className = 'trend-data';
    det.appendChild(el('summary', null, '查看數據表'));
    table.parentNode.replaceChild(fig, table);
    det.appendChild(table);
    fig.appendChild(det);
    var note = null;
    if (series.some(function (s) { return s.extra; })) {
      note = el('p', 'trend-note', '未平倉淨空單：外資大台的空單減多單，數字越大代表越偏空。全市場未平倉量：所有人持有的大台未平倉口數，只看規模，不分多空。');
      fig.insertBefore(note, det);
    }
    function dropExtra() {
      for (var i = series.length - 1; i >= 0; i--) {
        if (!series[i].extra) continue;
        charts[i].box.remove();
        series.splice(i, 1); charts.splice(i, 1); views.d.vals.splice(i, 1);
      }
      charts.forEach(function (c, i) { c.k = i; });
      if (note) note.remove();
    }
    // 把歷史檔的數列補進日線圖和數據表
    function fillExtra(rows, names) {
      var k = series.findIndex(function (s) { return s.extra; });
      if (k < 0) return;
      var col = names.indexOf(series[k].name), byDay = {};
      if (col > 0) rows.slice(-400).forEach(function (r) { byDay[r[0].slice(5).replace('-', '/')] = r[col]; });
      var vals = dates.map(function (d) { return byDay[d] == null ? null : byDay[d]; });
      if (vals.filter(function (v) { return v != null; }).length < 2) { dropExtra(); return; }
      views.d.vals[k] = vals;
      var th = el('th', 'num', series[k].name);
      th.scope = 'col';
      table.querySelector('thead tr').appendChild(th);
      trs.forEach(function (tr, i) { tr.appendChild(el('td', 'num short', vals[i] == null ? '—' : fmtN(vals[i], 0))); });
    }

    function render() {
      hide();
      charts.forEach(function (c) { fillHead(c); draw(c); });
    }
    function setView(key, remember) {
      if (!views[key]) return;
      view = views[key];
      Object.keys(btns).forEach(function (k) { btns[k].setAttribute('aria-pressed', k === key ? 'true' : 'false'); });
      render();
      if (remember) { try { localStorage.setItem('trendView', key); } catch (e) { /* 無痕模式 */ } }
    }
    render();
    var raf = 0, lastW = fig.clientWidth;
    function onResize() {
      if (!fig.clientWidth || fig.clientWidth === lastW) return;
      lastW = fig.clientWidth;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { charts.forEach(draw); if (cur != null) charts.forEach(function (c) { setHover(c, cur); }); });
    }
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(fig);
    else window.addEventListener('resize', onResize);

    var url = histUrl();
    if (url && window.fetch) {
      fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (txt) {
        var lines = txt.trim().split(/\r?\n/), names = lines[0].split(','), cut = reportDate();
        var rows = lines.slice(1).map(function (l) {
          var cs = l.split(',');
          return [cs[0]].concat(cs.slice(1).map(function (v) { return v === '' ? null : parseFloat(v); }));
        }).filter(function (r) { return /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && (!cut || r[0] <= cut); });
        if (rows.length < 20) throw new Error('too short');
        fillExtra(rows, names);
        views.w = aggregate(rows, names, series, 'w');
        views.m = aggregate(rows, names, series, 'm');
        btns.w.disabled = btns.m.disabled = false;
        var saved = null;
        try { saved = localStorage.getItem('trendView'); } catch (e) { /* 無痕模式 */ }
        if (saved === 'w' || saved === 'm') setView(saved, false); else render();
      }).catch(function () { btns.w.hidden = btns.m.hidden = true; dropExtra(); render(); });
    } else {
      btns.w.hidden = btns.m.hidden = true;
    }
    return fig;
  }

  body.querySelectorAll('table').forEach(function (table) {
    var th = table.querySelector('thead th');
    if (th && /^📉/.test(th.textContent.trim())) {
      try { buildTrend(table); } catch (e) { /* 畫圖失敗就保留原表格 */ }
    }
  });

  body.querySelectorAll('table').forEach(function (table) {
    var wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);

    var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) {
      return th.textContent.trim();
    });

    table.querySelectorAll('tbody tr').forEach(function (tr) {
      Array.prototype.forEach.call(tr.children, function (td, i) {
        if (heads[i]) td.setAttribute('data-label', heads[i]);
        classify(td, heads[i]);
      });
    });

    alignColumns(table, heads);
    if (table.closest('.trend-data')) return; // 趨勢圖的數據表維持表格，可橫向捲動
    stockTables.push([table, heads]);
    wrap.setAttribute('data-cols', heads.length);

    // 市場總覽 → 多欄行情清單
    if (heads[0] === '指標' && heads.length === 3 && /^漲跌/.test(heads[2])) {
      table.classList.add('board');
      wrap.classList.add('board-wrap');
      table.querySelectorAll('tbody tr').forEach(function (tr) {
        splitNote(tr.children[0]);
        if (tr.children[2] && /^[—\-]?$/.test(tr.children[2].textContent.trim())) tr.children[2].classList.add('nil');
      });
      return;
    }
    if (heads[0] === '項目' && heads.length === 3 && /^漲跌/.test(heads[2])) {
      table.classList.add('figures');
      table.querySelectorAll('tbody tr').forEach(function (tr) { splitNote(tr.children[0]); });
    }
    // 報價類表格（核心個股、雷達、ETF）→ 手機上一檔一列：代號、收盤、漲跌幅，說明放第二行
    var iSym = heads.findIndex(function (h) { return /^(代號|ETF)$/.test(h); });
    var iPct = heads.indexOf('漲跌幅');
    if (iSym >= 0 && iPct >= 0 && heads.length <= 5) {
      table.classList.add('quotes');
      wrap.classList.add('cards');
      table.querySelectorAll('tbody tr').forEach(function (tr) {
        Array.prototype.forEach.call(tr.children, function (td, i) {
          td.classList.add(i === iSym ? 'q-sym' : i === iPct ? 'q-pct' : heads[i] === '收盤' ? 'q-px' : 'q-note');
          if (/^[—\-]?$/.test(td.textContent.trim())) td.classList.add('nil');
        });
      });
      return;
    }
    // 個股觀察、大盤天氣 → 手機上前三欄併成一行標題，其餘逐列說明
    if (/^(代號\|觀點\|參考價|市場\|大盤天氣\|分數)\|/.test(heads.join('|'))) table.classList.add('lead');
    // 每格都很短的純數據表：手機維持精簡表格，電腦版半欄就放得下
    else if (heads.length >= 4 && !table.querySelector('tbody td:not(.short)')) {
      wrap.classList.add('compact');
      return;
    }
    // 其他欄位 4 個以上的表格，在手機上改成卡片
    if (heads.length >= 4) {
      table.classList.add('cardify');
      wrap.classList.add('cards');
    }
  });

  // 數字欄的標題跟著靠右；代號靠左；內容都很短的欄位不斷行
  function alignColumns(table, heads) {
    var rows = Array.prototype.slice.call(table.querySelectorAll('tbody tr'));
    table.querySelectorAll('thead th').forEach(function (th, i) {
      var tds = rows.map(function (r) { return r.children[i]; }).filter(Boolean);
      var filled = tds.filter(function (td) { return !/^[—\-]?$/.test(td.textContent.trim()); });
      var nums = filled.filter(function (td) { return td.classList.contains('num'); });
      var isNum = nums.length > filled.length / 2 && !/^(代號|ETF|標的|排名)$/.test(heads[i]);
      th.classList.toggle('num', isNum);
      tds.forEach(function (td) { if (!isNum) td.classList.remove('num'); else if (filled.indexOf(td) < 0) td.classList.add('num'); });
      if (tds.length && tds.every(function (td) { return td.textContent.trim().length <= 11; })) {
        tds.forEach(function (td) { td.classList.add('short'); });
      }
    });
  }

  // 「KOSPI（12/22 盤中）」→ 名稱＋小字註記
  function splitNote(td) {
    var m = td && !td.children.length && td.textContent.trim().match(/^(.+?)（(.+)）$/);
    if (!m) return;
    td.textContent = m[1];
    td.appendChild(el('small', null, m[2]));
  }

  // 重點清單：「美股連四漲：S&P 500 …」→ 冒號前（沒有冒號就用第一個短句）當小標
  function leads(ul) {
    ul.querySelectorAll('li').forEach(function (li) {
      var n = li.firstChild;
      if (!n || n.nodeType !== 3) return;
      var m = n.nodeValue.replace(PICTO, '').match(/^\s*([^：:，。；（(]{2,30})[：:]\s*([\s\S]+)$/) ||
        n.nodeValue.replace(PICTO, '').match(/^\s*([^：:，；（(]{4,36})[，；]\s*([\s\S]+)$/) ||
        n.nodeValue.replace(PICTO, '').match(/^\s*([^：:，；、（(]{4,36})、\s*([\s\S]+)$/);
      if (!m) return;
      n.nodeValue = m[2];
      li.insertBefore(el('strong', 'lead-in', m[1].trim()), n);
    });
  }

  // 內容裡的 emoji 只在網頁上隱藏（報告原文不動）；有意義的換成文字
  var PICTO = /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF\u23E9-\u23FA\u2196-\u2199\u231A\u231B\uFE0F\u200D]+\s*/gu;
  var WORDS = { '✅': '命中', '❌': '未中', '🇹🇼': '台股', '🇺🇸': '美股' };
  function plainText(root) {
    root.querySelectorAll('td').forEach(function (td) {
      var w = WORDS[td.textContent.trim()];
      if (w) { td.textContent = w; td.classList.add(w === '命中' ? 'hit' : w === '未中' ? 'miss' : 'mkt'); }
    });
    var walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = walk.nextNode())) if (n.nodeValue.search(PICTO) >= 0) n.nodeValue = n.nodeValue.replace(PICTO, '');
  }

  // 標出「今日三重點」清單
  body.querySelectorAll('h2').forEach(function (h) {
    if (/三重點|本週重點|本週總結|最需要留意/.test(h.textContent)) {
      var next = h.nextElementSibling;
      if (next && next.tagName === 'UL') { next.classList.add('highlights'); leads(next); }
    }
  });

  // ── 版面：每個「##」包成一個區塊，電腦版排成兩欄、手機版維持單欄 ──────────
  plainText(body);
  stockTables.forEach(function (x) { addLogos(x[0], x[1]); addTags(x[0], x[1]); });
  if (!body.classList.contains('report-body')) { ready(); return; }
  var WIDE = window.matchMedia('(min-width: 1100px)');
  var secs = [];

  function buildSections() {
    var cur = null;
    Array.prototype.slice.call(body.childNodes).forEach(function (n) {
      if (n.nodeName === 'H2') {
        cur = el('section', 'sec');
        cur.id = 's' + (secs.length + 1);
        body.insertBefore(cur, n);
        secs.push(cur);
      }
      if (cur) cur.appendChild(n);
    });
    secs.forEach(function (s) {
      var title = s.querySelector('h2').textContent;
      if (/來源\s*$/.test(title)) { foldSources(s); return; }
      // 需要整排寬度的區塊：重點、週曆、市場總覽、欄位很多的表格
      var many = Array.prototype.some.call(s.querySelectorAll('.table-wrap[data-cols]'), function (w) {
        return +w.getAttribute('data-cols') >= 6 && !w.classList.contains('compact') && !w.closest('details');
      });
      if (/市場總覽/.test(title)) s.classList.add('market');
      if (many || s.querySelector('.highlights, .wcal, .trend') || /市場總覽/.test(title)) s.classList.add('full');
    });
  }

  // 來源收進可展開的區塊（免責說明留在外面）
  function foldSources(s) {
    var det = el('details', 'sources'), sum = el('summary'), h = s.querySelector('h2');
    s.insertBefore(det, h);
    sum.appendChild(h);
    det.appendChild(sum);
    while (det.nextSibling && det.nextSibling.nodeName !== 'P') det.appendChild(det.nextSibling);
    s.classList.add('full', 'src');
  }

  // 相鄰的半寬區塊組成一排兩欄，每次放進目前較短的那一欄
  // 兩欄高度差很多時，把「今日觀察」提前補進較短的那欄；放不下就還原
  function fillGap(cols, rest) {
    var a = cols[0].offsetHeight, b = cols[1].offsetHeight, short = a < b ? cols[0] : cols[1];
    if (Math.abs(a - b) < 120) return null;
    var s = rest.filter(function (x) { return /^今日觀察/.test(x.querySelector('h2').textContent.trim()); })[0];
    if (!s || s.classList.contains('full')) return null;
    var next = s.nextSibling;
    short.appendChild(s);
    if (short.offsetHeight <= Math.max(a, b) + 24) return s;
    body.insertBefore(s, next);
    return null;
  }

  function layout() {
    var moved = null, pulled = [];
    secs.forEach(function (s) { body.appendChild(s); });
    body.querySelectorAll('.band').forEach(function (b) { b.remove(); });
    body.classList.toggle('wide', WIDE.matches);
    if (!WIDE.matches) return;
    for (var i = 0; i < secs.length;) {
      var run = [];
      while (i < secs.length && !secs[i].classList.contains('full')) { if (secs[i] !== moved && pulled.indexOf(secs[i]) < 0) run.push(secs[i]); i++; }
      // 只剩一個半寬區塊時，把後面的半寬區塊提前來配對（例如 台股＋高股息 ETF）
      if (run.length === 1) {
        var mate = secs.slice(i).filter(function (s) { return !s.classList.contains('full') && s !== moved && pulled.indexOf(s) < 0; })[0];
        if (mate) { pulled.push(mate); run.push(mate); }
      }
      if (run.length > 1) {
        var band = el('div', 'band'), cols = [el('div', 'col'), el('div', 'col')];
        band.appendChild(cols[0]);
        band.appendChild(cols[1]);
        body.insertBefore(band, run[0]);
        run.forEach(function (s) {
          cols[cols[1].offsetHeight < cols[0].offsetHeight ? 1 : 0].appendChild(s);
        });
        moved = moved || fillGap(cols, secs.slice(i));
        band.classList.add('set');
      }
      if (!run.length) i++;
    }
    // 放不下的表格改用緊湊字距，避免左右捲動
    var wraps = Array.prototype.slice.call(body.querySelectorAll('.table-wrap'));
    wraps.forEach(function (w) { w.classList.remove('tight'); });
    wraps.filter(function (w) { return w.scrollWidth > w.clientWidth + 1; }).forEach(function (w) { w.classList.add('tight'); });
  }

  // 區塊快速跳轉列
  var syncToc = function () {};
  function buildToc() {
    var links = secs.filter(function (s) { return !s.classList.contains('src'); });
    if (links.length < 4) return;
    var nav = el('nav', 'toc'), row = el('div', 'toc-row');
    nav.setAttribute('aria-label', '本篇區塊');
    var items = links.map(function (s) {
      var a = el('a', null, s.querySelector('h2').textContent.replace(/（.*$/, '').trim());
      a.href = '#' + s.id;
      return { sec: s, a: a };
    });
    nav.appendChild(row);
    body.parentNode.insertBefore(nav, body);

    // 目前位置：閱讀線落在哪個區塊。兩欄並排時，一個是主要（on）、另一個淡淡標示（near）
    var busy = false, picked = null;
    function spy() {
      busy = false;
      var line = 120, hits = items.filter(function (x) { var r = x.sec.getBoundingClientRect(); return r.top <= line && r.bottom > line; });
      if (!hits.length) {
        var above = items.filter(function (x) { return x.sec.getBoundingClientRect().top <= line; });
        hits = [above.length ? above[above.length - 1] : items[0]];
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) hits = [items[items.length - 1]];
      var main = picked || hits[0];
      items.forEach(function (x) {
        var on = x === main, was = x.a.classList.contains('on');
        x.a.classList.toggle('near', !on && !picked && hits.indexOf(x) >= 0);
        if (on === was) return;
        x.a.classList.toggle('on', on);
        if (!on) { x.a.removeAttribute('aria-current'); return; }
        x.a.setAttribute('aria-current', 'location');
        row.scrollLeft = x.a.offsetLeft - (row.clientWidth - x.a.offsetWidth) / 2;
        row.scrollTop = x.a.offsetTop - (row.clientHeight - x.a.offsetHeight) / 2;
      });
    }
    // 目錄順序跟著畫面走（電腦版兩欄會調整區塊位置）
    syncToc = function () {
      items.sort(function (x, y) { return x.sec.compareDocumentPosition(y.sec) & 4 ? -1 : 1; });
      items.forEach(function (x) { row.appendChild(x.a); });
      spy();
    };
    items.forEach(function (x) { x.a.addEventListener('click', function () { picked = x; spy(); }); });
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (ev) {
      window.addEventListener(ev, function (e) { if (picked && !nav.contains(e.target)) picked = null; }, { passive: true });
    });
    window.addEventListener('scroll', function () { if (!busy) { busy = true; requestAnimationFrame(spy); } }, { passive: true });
    window.addEventListener('resize', spy);
    syncToc();
  }

  // 液態玻璃的反光跟著滑鼠走
  document.addEventListener('pointermove', function (e) {
    var g = e.target.closest && e.target.closest('.toc a, .tr-view, .palettes button');
    if (!g) return;
    var r = g.getBoundingClientRect();
    g.style.setProperty('--gx', (e.clientX - r.left) + 'px');
    g.style.setProperty('--gy', (e.clientY - r.top) + 'px');
  }, { passive: true });

  ready();
  buildSections();
  layout();
  buildToc();
  var relayout = function () { layout(); syncToc(); };
  if (WIDE.addEventListener) WIDE.addEventListener('change', relayout);
  else WIDE.addListener(relayout);
  // 會左右捲動的區塊可用鍵盤操作
  function scrollable() {
    body.querySelectorAll('.wcal, .table-wrap').forEach(function (w) {
      if (w.scrollWidth > w.clientWidth + 1) { w.tabIndex = 0; w.setAttribute('role', 'group'); w.setAttribute('aria-label', '可左右捲動'); }
      else { w.removeAttribute('tabindex'); w.removeAttribute('role'); w.removeAttribute('aria-label'); }
    });
  }
  scrollable();
  window.addEventListener('resize', scrollable);
  // 手機版週曆是左右滑動：先停在今天
  body.querySelectorAll('.wcal').forEach(function (c) {
    var t = c.querySelector('.wc-day.today');
    if (t && c.scrollWidth > c.clientWidth) c.scrollLeft = t.offsetLeft - c.offsetLeft - 18; // 18：左側留白
  });
  if (/^#s\d+$/.test(location.hash)) {
    var target = document.querySelector(location.hash);
    if (target) target.scrollIntoView();
  }
})();
