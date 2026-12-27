(function(){
  const f = document.getElementById('Result Validation_iframe');
  const d = f ? f.contentDocument : document;
  if (!d) return 'ERROR: Result Validation iframe not found.';

  const rows = Array.from(d.querySelectorAll('tr[id^="TR1_"]'));
  if (!rows.length) return 'ERROR: Open the Result Validation patient list first (before tapping Modify).';

  const REF_LYMPH_HI = {
    'Birth':8,'Day-3':8,'Day-7':9,'Day-14':9,'1mo':16,'2mo':10,
    '3-6mo':12,'1yr':11,'2-6yr':8,'6-12yr':5,'Adult':4
  };
  const DISCLAIMER = '\n\n---\nDisclaimer: Automated draft comments may contain errors. Always verify all values and remarks before validating. Neither the developer nor this app is liable for inaccuracies.';

  const toNum = (raw) => {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).trim().replace(/,/g, '');
    if (!s || /^-+\.?-*$/.test(s)) return null;
    const n = parseFloat(s);
    return (isNaN(n) || n === 0) ? null : n;
  };

  const getAgeGroup = (ageRaw) => {
    const am = (ageRaw || '').match(/^(\d+\.?\d*)\s*(years?|yrs?|y|months?|mnths?|mths?|mons?|mos?|mo|m|weeks?|wks?|wk|w|days?|d)\b/i);
    if (!am) return 'Adult';
    const num = parseFloat(am[1]), u = am[2].toLowerCase()[0];
    const days = u === 'd' ? num : u === 'w' ? num * 7 : u === 'm' ? num * 30.44 : num * 365.25;
    if (days <= 1) return 'Birth';
    if (days <= 4) return 'Day-3';
    if (days <= 10) return 'Day-7';
    if (days <= 21) return 'Day-14';
    if (days <= 45) return '1mo';
    if (days <= 75) return '2mo';
    if (days <= 183) return '3-6mo';
    if (days <= 548) return '1yr';
    if (days / 365.25 <= 6) return '2-6yr';
    if (days / 365.25 <= 12) return '6-12yr';
    return 'Adult';
  };

  const smearHits = [], missHits = [];
  let cbpCount = 0;

  rows.forEach(tr => {
    const idx = tr.id.replace('TR1_', '');
    const tds = tr.querySelectorAll('td');
    const testName = tds[6] ? tds[6].textContent.trim() : '';
    if (!/complete blood picture|cbp|cbc/i.test(testName)) return;

    const tbl = d.getElementById('headings' + idx);
    if (!tbl) return;
    cbpCount++;

    const map = {};
    tbl.querySelectorAll('tr').forEach(r => {
      const cells = r.querySelectorAll('td,th');
      if (cells.length >= 2) map[cells[0].textContent.trim().toLowerCase()] = cells[1].textContent.trim();
    });
    const getP = (keys) => {
      for (const k of keys) for (const mk of Object.keys(map)) if (mk.includes(k)) return toNum(map[mk]);
      return null;
    };

    const ptName = tds[3] ? tds[3].textContent.trim() : '';
    const ageRaw = tds[4] ? tds[4].textContent.trim() : '';
    const sid = tds[8] ? tds[8].textContent.trim() : ('Row ' + idx);
    const refGroup = getAgeGroup(ageRaw);
    const isNeo = ['Birth', 'Day-3', 'Day-7'].includes(refGroup);

    const wbcRaw = getP(['total wbc count', 'wbc count', 'wbc', 'tlc']);
    const pltRaw = getP(['platelet count', 'platelet', 'plt']);
    const wbc = wbcRaw === null ? null : (wbcRaw < 500 ? wbcRaw : wbcRaw / 1000);
    const plt = pltRaw === null ? null : (pltRaw < 2000 ? pltRaw : pltRaw / 1000);
    const hb = getP(['haemoglobin', 'hemoglobin', 'hb', 'hgb']);
    const hct = getP(['hct', 'haematocrit', 'hematocrit']);
    const mcv = getP(['mcv']), mch = getP(['mch']);
    const neutPct = getP(['neutrophils', 'neutrophil', 'neut']);
    const lymphPct = getP(['lymphocytes', 'lymphocyte', 'lymph']);
    const eosPct = getP(['eosinophills', 'eosinophils', 'eosinophil', 'eos']);
    const monoPct = getP(['monocytes', 'monocyte', 'mono']);

    const neutAbs = (neutPct !== null && wbc !== null) ? (neutPct / 100) * wbc : null;
    const lymphAbs = (lymphPct !== null && wbc !== null) ? (lymphPct / 100) * wbc : null;
    const eosAbs = (eosPct !== null && wbc !== null) ? (eosPct / 100) * wbc : null;

    const alerts = [];
    if (hb !== null && hb < 6) alerts.push('Hb<6');
    if (!isNeo && hb !== null && hb > 20) alerts.push('Hb>20');
    if (wbc !== null && wbc * 1000 < 2000) alerts.push('WBC<2k');
    if (wbc !== null && wbc * 1000 > 30000) alerts.push('WBC>30k');
    if (plt !== null && plt * 1000 < 40000) alerts.push('PLT<40k');
    if (plt !== null && plt * 1000 > 1000000) alerts.push('PLT>1M');
    if (neutAbs !== null && neutAbs * 1000 < 500) alerts.push('ANC<500');
    if (eosAbs !== null && eosAbs * 1000 > 1500) alerts.push('AEC>1500');
    if (hct !== null && hct < 18) alerts.push('HCT<18');
    if (!isNeo && hct !== null && hct > 60) alerts.push('HCT>60');
    if (wbc !== null && wbc > 25 && lymphAbs !== null && lymphAbs > REF_LYMPH_HI[refGroup]) alerts.push('WBC>25k+Lymph');

    const miss = [];
    if (hb === null) miss.push('Hb');
    if (mcv === null) miss.push('MCV');
    if (mch === null) miss.push('MCH');
    if (wbc === null) miss.push('WBC');
    if (plt === null) miss.push('PLT');
    if (wbc !== null) {
      if (neutPct === null) miss.push('Neut%');
      if (lymphPct === null) miss.push('Lymph%');
      if (monoPct === null) miss.push('Mono%');
    }

    const oldBadge = tr.querySelector('.cbp-scan-badge');
    if (oldBadge) oldBadge.remove();

    if (alerts.length > 0) {
      tr.style.backgroundColor = '#ffe5e5';
      tr.style.outline = '2px solid #da3633';
      const b = d.createElement('div');
      b.className = 'cbp-scan-badge';
      b.style.cssText = 'background:#da3633;color:#fff;font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px;margin-top:3px;display:inline-block;';
      b.textContent = 'SMEAR: ' + alerts.join(', ');
      if (tds[6]) tds[6].appendChild(b);
      smearHits.push(`• ${sid} (${ptName}, ${ageRaw}) — ${alerts.join(', ')}`);
    } else if (miss.length > 0) {
      tr.style.backgroundColor = '#fff8e1';
      tr.style.outline = '1px solid #d29922';
      const b = d.createElement('div');
      b.className = 'cbp-scan-badge';
      b.style.cssText = 'background:#d29922;color:#111;font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px;margin-top:3px;display:inline-block;';
      b.textContent = 'MISSING: ' + miss.join(', ');
      if (tds[6]) tds[6].appendChild(b);
      missHits.push(`• ${sid} (${ptName}) — ${miss.join(', ')}`);
    } else {
      tr.style.backgroundColor = '';
      tr.style.outline = '';
    }
  });

  let out = `PRE-MODIFY SMEAR SCREEN (${cbpCount} CBP cases)\n\n`;
  if (smearHits.length) out += `🚨 SMEAR REVIEW (${smearHits.length} — MANUAL ONLY):\n` + smearHits.join('\n') + '\n\n';
  else out += `✅ No smear-review cases detected.\n\n`;
  if (missHits.length) out += `⚠ MISSING / INCOMPLETE (${missHits.length}):\n` + missHits.join('\n');
  return out + DISCLAIMER;
})();
