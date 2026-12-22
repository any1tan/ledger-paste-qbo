const aliases = {
  date:['date','transaction date','posted date','posting date','posted'],
  memo:['description','memo','payee','details','transaction description','narrative'],
  amount:['amount','net amount','transaction amount'],
  debit:['debit','debits','withdrawal','withdrawals','money out'],
  credit:['credit','credits','deposit','deposits','money in'],
  balance:['balance','running balance','ending balance']
};
export const sample = 'Date,Description,Debit,Credit,Balance\n2026-10-05,Opening deposit,,1250.00,1250.00\n2026-10-06,"North Pier, studio rent",315.50,,934.50\n2026-10-07,Stationery supply,42.18,,892.32\n2026-10-08,Client invoice 104,,480.00,1372.32';
export function cents(input) {
  let value = String(input ?? '').trim();
  if (!value) throw new Error('Missing money amount.');
  const brackets = value.startsWith('(') && value.endsWith(')');
  if (brackets) value = value.slice(1,-1).trim();
  const match = /^([+-]?)\$?((?:\d+|\d{1,3}(?:,\d{3})+))(?:\.(\d{1,2}))?(?:\s*(CR|DR))?$/i.exec(value);
  if (!match || (brackets && (match[1] || match[4])) || (match[1] && match[4])) throw new Error('Invalid USD amount: ' + value);
  const amount = Number(match[2].replaceAll(',',''))*100 + Number((match[3] || '').padEnd(2,'0'));
  if (!Number.isSafeInteger(amount) || amount > 99999999999999) throw new Error('Amount exceeds the supported range.');
  return (brackets || match[1] === '-' || match[4]?.toUpperCase() === 'DR' ? -1 : 1) * amount;
}
export function decimal(value) {
  const n = Math.abs(value);
  return (value < 0 ? '-' : '') + Math.floor(n/100) + '.' + String(n%100).padStart(2,'0');
}
export function dateISO(input) {
  const raw = input.trim();
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  const iso = us ? us[3]+'-'+us[1].padStart(2,'0')+'-'+us[2].padStart(2,'0') : raw;
  const value = new Date(iso+'T00:00:00Z');
  if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(+value) || value.toISOString().slice(0,10) !== iso) throw new Error('Use YYYY-MM-DD or MM/DD/YYYY.');
  return iso;
}
export function splitTable(text) {
  if (text.length > 1000000) throw new Error('Paste up to 1 MB at a time.');
  text = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
  const header = text.split('\n',1)[0];
  const delimiter = ['\t',',',';','|'].find(c => header.includes(c));
  if (!delimiter) return text.split('\n').filter(line=>line.trim()).map(line => line.trim().split(/ {2,}/));
  const rows = [];
  let row = [], cell = '', quoted = false, closed = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === undefined) throw new Error('Unclosed quoted field.');
      if (c === '"' && text[i+1] === '"') { cell += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else cell += c;
    } else if (c === delimiter || c === '\n' || c === undefined) {
      row.push(cell.trim()); cell = ''; closed = false;
      if (c !== delimiter) { if (row.some(Boolean)) rows.push(row); row = []; }
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (closed && c === ' ') continue;
    else if (closed || c === '"') throw new Error('Unexpected quote or text after a closing quote.');
    else cell += c;
  }
  return rows;
}
export function reconcile(text, order='auto', opening='') {
  const [header,...body] = splitTable(text);
  if (!body.length || body.length > 5000) throw new Error('Include column headers and 1–5,000 transactions.');
  const columns = {};
  header.forEach((h,i) => {
    const key = Object.keys(aliases).find(key => aliases[key].includes(h.toLowerCase()));
    if (key && key in columns) throw new Error('Repeated column: '+h);
    if (key) columns[key] = i;
  });
  if (!('memo' in columns && 'date' in columns) || !['amount','credit','debit'].some(key=>key in columns))
    throw new Error('Include Date, Description and either Amount or Debit / Credit.');
  const rows = body.map((cells,i) => {
    const line = i+2, get = key => cells[columns[key]] || '';
    try {
      if (cells.length !== header.length || !get('memo')) throw new Error('Check the column count and description.');
      const splitPresent = Boolean(get('credit') || get('debit'));
      const credit = cents(get('credit') || '0'), debit = Math.abs(cents(get('debit') || '0'));
      if (credit && debit) throw new Error('Both debit and credit contain a value.');
      if (!get('amount') && !splitPresent) throw new Error('Missing transaction amount.');
      const amount = get('amount') ? cents(get('amount')) : credit-debit;
      if (get('amount') && splitPresent && amount !== credit-debit) throw new Error('Amount disagrees with debit / credit.');
      return {line,date:dateISO(get('date')),memo:get('memo'),amount,balance:get('balance') ? cents(get('balance')) : null};
    } catch (error) { throw new Error('Row '+line+' · '+error.message); }
  });
  const firstDate = rows[0].date, lastDate = rows.at(-1).date;
  if (order === 'newest' || (order === 'auto' && firstDate > lastDate)) rows.reverse();
  if (rows.some((r,i)=> i && r.date < rows[i-1].date)) throw new Error('Dates are out of sequence. Check the statement order.');
  const duplicates = [], gaps = [], seen = new Map();
  let running = String(opening).trim() ? cents(opening) : null, checked = 0;
  for (const row of rows) {
    const identity = JSON.stringify([row.date,row.memo.toLowerCase().replace(/\s+/g,' '),row.amount]);
    if (seen.has(identity)) duplicates.push({line:row.line, first:seen.get(identity)});
    else seen.set(identity,row.line);
    if (running !== null) {
      running += row.amount;
      if (!Number.isSafeInteger(running)) throw new Error('Running balance exceeds the supported range.');
      if (row.balance !== null) {
        checked++;
        if (row.balance !== running) gaps.push({line:row.line,expected:running,actual:row.balance});
      }
    }
    if (row.balance !== null) running = row.balance;
  }
  return {rows,duplicates,gaps,checked,closing:running};
}
const quoted = value => '"' + String(value).replace(/"/g,'""') + '"';
function sheetText(text) { return /^[\s]*[=+@-]/.test(text) ? "'"+text : text; }
export function csv(result) {
  return '\uFEFFDate,Description,Amount,Balance\r\n' + result.rows.map(r =>
    [r.date,quoted(sheetText(r.memo)),decimal(r.amount),r.balance === null ? '' : decimal(r.balance)].join(',')
  ).join('\r\n')+'\r\n';
}
const singleLine = value => value.replace(/[\u0000-\u001f\u007f]+/g,' ').trim();
function accountLabel(name) {
  if (!name?.trim() || name.length > 159 || /[\u0000-\u001f"\u007f]/.test(name)) throw new Error('Enter an existing account name without quotes or control characters.');
  return name.trim();
}
export function iif(result, bank, offset) {
  bank = accountLabel(bank); offset = accountLabel(offset);
  if (bank.toLowerCase() === offset.toLowerCase()) throw new Error('Select two different posting accounts.');
  const lines = ['!TRNS\tTRNSTYPE\tDATE\tACCNT\tAMOUNT\tMEMO','!SPL\tTRNSTYPE\tDATE\tACCNT\tAMOUNT\tMEMO','!ENDTRNS'];
  for (const r of result.rows) {
    const [y,m,d] = r.date.split('-'), stamp = m+'/'+d+'/'+y;
    const memo = sheetText(singleLine(r.memo)).replaceAll('"',"'").slice(0,4095);
    lines.push(['TRNS','GENERAL JOURNAL',stamp,bank,decimal(r.amount),memo].join('\t'),
      ['SPL','GENERAL JOURNAL',stamp,offset,decimal(-r.amount),memo].join('\t'),'ENDTRNS');
  }
  const output = lines.join('\r\n')+'\r\n';
  if (/[^\x00-\x7f]/.test(output)) throw new Error('QuickBooks Desktop IIF uses ASCII. Choose CSV or QBO to keep international characters.');
  return output;
}
function sgml(value) {
  return Array.from(singleLine(String(value)), c => {
    if (c === '&') return '&amp;';
    if (c === '<') return '&lt;';
    if (c === '>') return '&gt;';
    return c.codePointAt(0) > 126 ? '&#'+c.codePointAt(0)+';' : c;
  }).join('');
}
async function fitid(identity) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(identity)));
  return Array.from(new Uint8Array(bytes).slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function qbo(result, {fid,bid,org,routing,account}) {
  if (!/^\d{1,12}$/.test(fid) || !/^\d{1,12}$/.test(bid) || !org?.trim() || !/^\d{9}$/.test(routing) || !/^[A-Za-z0-9-]{1,34}$/.test(account))
    throw new Error('Enter the bank’s FID, Intuit BID, organization, nine-digit routing number and checking account ID.');
  if (result.closing === null) throw new Error('Web Connect needs a closing balance. Include balances or enter an opening balance.');
  const last = result.rows.at(-1).date.replaceAll('-',''), first = result.rows[0].date.replaceAll('-','');
  const signon = ['<OFX><SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS>',
    '<DTSERVER>'+last+'120000<LANGUAGE>ENG<FI><ORG>'+sgml(org)+'<FID>'+fid+'</FI><INTU.BID>'+bid+'</SONRS></SIGNONMSGSRSV1>'];
  const transactions = [], counts = new Map();
  for (const row of result.rows) {
    const key = [routing,account,row.date,row.amount,row.memo,row.balance];
    const serial = JSON.stringify(key), ordinal = counts.get(serial) || 0;
    counts.set(serial,ordinal+1);
    transactions.push('<STMTTRN><TRNTYPE>'+(row.amount < 0 ? 'DEBIT' : 'CREDIT')+'<DTPOSTED>'+row.date.replaceAll('-','')+
      '120000<TRNAMT>'+decimal(row.amount)+'<FITID>'+await fitid([...key,ordinal])+'<NAME>'+sgml(row.memo.slice(0,32))+'<MEMO>'+sgml(row.memo.slice(0,255))+'</STMTTRN>');
  }
  const lines = ['OFXHEADER:100','DATA:OFXSGML','VERSION:102','SECURITY:NONE','ENCODING:USASCII','CHARSET:1252','COMPRESSION:NONE','OLDFILEUID:NONE','NEWFILEUID:NONE','',
    ...signon,'<BANKMSGSRSV1><STMTTRNRS><TRNUID>1<STATUS><CODE>0<SEVERITY>INFO</STATUS><STMTRS><CURDEF>USD',
    '<BANKACCTFROM><BANKID>'+routing+'<ACCTID>'+account+'<ACCTTYPE>CHECKING</BANKACCTFROM>',
    '<BANKTRANLIST><DTSTART>'+first+'000000<DTEND>'+last+'235959',...transactions,'</BANKTRANLIST>',
    '<LEDGERBAL><BALAMT>'+decimal(result.closing)+'<DTASOF>'+last+'235959</LEDGERBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>'];
  return lines.join('\r\n')+'\r\n';
}
