(function(){
  const f = document.getElementById('Result Validation_iframe');
  const d = f ? f.contentDocument : document;
  if (!d) return 'ERROR: Result Validation iframe not found.';

  const REF = {
    'Birth':  { Hb:[14.0,22.0], MCV:[100,120], MCH:[31,37], MCHC:[30,36],   WBC:[10,26], Neut:[4,14],    Lymph:[3,8],    Plt:[100,450] },
    'Day-3':  { Hb:[15.0,21.0], MCV:[92,118],  MCH:[31,37], MCHC:[29,37],   WBC:[7,23],  Neut:[3,5],     Lymph:[2,8],    Plt:[210,500] },
    'Day-7':  { Hb:[13.5,21.5], MCV:[88,126],  MCH:[31,37], MCHC:[28,38],   WBC:[6,22],  Neut:[3,6],     Lymph:[3,9],    Plt:[160,500] },
    'Day-14': { Hb:[12.5,20.5], MCV:[86,124],  MCH:[31,37], MCHC:[28,38],   WBC:[6,22],  Neut:[3,7],     Lymph:[3,9],    Plt:[170,500] },
    '1mo':    { Hb:[11.5,16.5], MCV:[92,116],  MCH:[30,36], MCHC:[29,37],   WBC:[5,19],  Neut:[3,9],     Lymph:[3,16],   Plt:[200,500] },
    '2mo':    { Hb:[9.4,13.0],  MCV:[87,103],  MCH:[27,33], MCHC:[28,35.5], WBC:[5,15],  Neut:[1,5],     Lymph:[4,10],   Plt:[310,650] },
    '3-6mo':  { Hb:[11.2,14.2], MCV:[68,84],   MCH:[24,30], MCHC:[30,36],   WBC:[6,18],  Neut:[1,6],     Lymph:[4,12],   Plt:[200,550] },
    '1yr':    { Hb:[11.1,14.1], MCV:[72,84],   MCH:[25,29], MCHC:[32,36],   WBC:[6,16],  Neut:[1.5,8],   Lymph:[3.5,11], Plt:[200,550] },
    '2-6yr':  { Hb:[11.0,14.0], MCV:[75,87],   MCH:[24,30], MCHC:[31,37],   WBC:[5,15],  Neut:[1.5,8],   Lymph:[2,8],    Plt:[200,490] },
    '6-12yr': { Hb:[11.5,15.5], MCV:[77,95],   MCH:[25,33], MCHC:[31,37],   WBC:[5,13],  Neut:[2,8],     Lymph:[1,5],    Plt:[170,490] },
    'Adult':  { Hb:[12.0,17.0], MCV:[80,100],  MCH:[27,34], MCHC:[32,36],   WBC:[4,11],  Neut:[1.8,7.5], Lymph:[1,4],    Plt:[150,450] }
  };

  const remarksList = Array.from(d.querySelectorAll('textarea[name="finalRemarksValue"]'));
  if (!remarksList.length) return 'ERROR: No remarks textareas found.';

  const DISCLAIMER = '\n\n---\nDisclaimer: Automated draft comments may contain errors. Always verify all values and remarks before validating. Neither the developer nor this app is liable for inaccuracies.';

  const allInputs = Array.from(d.querySelectorAll('input[name*="#template#"]'));
  const ageCells = Array.from(d.querySelectorAll('td.tdfont')).filter(
    td => td.textContent.trim().toLowerCase() === 'age/gender'
  );
  const nameCells = Array.from(d.querySelectorAll('td.tdfont')).filter(
    td => td.textContent.trim().toLowerCase() === 'patient name'
  );

  const getNearestValueBefore = (cells, target) => {
    let best = null;
    for (const td of cells) {
      if (td.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) {
        best = td;
      }
    }
    return best && best.nextElementSibling ? best.nextElementSibling.textContent.trim() : '';
  };

  const parseNum = (el) => {
    if (!el) return null;
    const s = (el.value || '').trim().replace(/,/g, '');
    if (!s || /^-+\.?-*$/.test(s)) return null;
    const n = parseFloat(s);
    return (isNaN(n) || n === 0) ? null : n;
  };

  const getAgeGroup = (ageRaw) => {
    const am = ageRaw.match(/^(\d+\.?\d*)\s*(years?|yrs?|y|months?|mnths?|mths?|mons?|mos?|mo|m|weeks?|wks?|wk|w|days?|d)\b/i);
    if (!am) return { group: 'Adult', hasAge: false };
    const num = parseFloat(am[1]);
    const u = am[2].toLowerCase()[0];
    const days = u === 'd' ? num : u === 'w' ? num * 7 : u === 'm' ? num * 30.44 : num * 365.25;
    let group = 'Adult';
    if (days <= 1) group = 'Birth';
    else if (days <= 4) group = 'Day-3';
    else if (days <= 10) group = 'Day-7';
    else if (days <= 21) group = 'Day-14';
    else if (days <= 45) group = '1mo';
    else if (days <= 75) group = '2mo';
    else if (days <= 183) group = '3-6mo';
    else if (days <= 548) group = '1yr';
    else if (days / 365.25 <= 6) group = '2-6yr';
    else if (days / 365.25 <= 12) group = '6-12yr';
    return { group, hasAge: true };
  };

  const cmp = (v, lo, hi) => v === null ? 'na' : (v < lo ? 'low' : (v > hi ? 'high' : 'normal'));

  const summary = [];
  let filledCount = 0;

  remarksList.forEach((remarks, idx) => {
    const idParts = (remarks.id || '').split('#');
    const crNo = idParts[0] || '';
    const reqPrefix = idParts[1] || '';
    const sampleId = idParts[2] || ('Case ' + (idx + 1));

    // Scope parameter inputs strictly to this patient's requisition prefix
    const patientInputs = reqPrefix
      ? allInputs.filter(inp => inp.name.startsWith(reqPrefix))
      : allInputs;

    const getNum = (code) => {
      const el = patientInputs.find(inp => inp.name.endsWith('#template#' + code));
      return parseNum(el);
    };

    const ageRaw = getNearestValueBefore(ageCells, remarks);
    const ptName = getNearestValueBefore(nameCells, remarks) || crNo || sampleId;
    const { group: refGroup, hasAge } = getAgeGroup(ageRaw);
    const R = REF[refGroup];

    const wbcRaw = getNum('100591059');
    const wbc = wbcRaw === null ? null : (wbcRaw < 500 ? wbcRaw : wbcRaw / 1000);
    const pltRaw = getNum('100601060');
    const plt = pltRaw === null ? null : (pltRaw < 2000 ? pltRaw : pltRaw / 1000);

    const hb = getNum('100571057');
    const hct = getNum('105311540');
    const mcv = getNum('100621062');
    const mch = getNum('100631063');
    const neutPct = getNum('102551382');
    const lymphPct = getNum('102551254');
    const eosPct = getNum('102551247');
    const monoPct = getNum('102551248');

    const neutAbs = (neutPct !== null && wbc !== null) ? (neutPct / 100) * wbc : null;
    const lymphAbs = (lymphPct !== null && wbc !== null) ? (lymphPct / 100) * wbc : null;
    const eosAbs = (eosPct !== null && wbc !== null) ? (eosPct / 100) * wbc : null;

    const lines = [];
    if (!hasAge) lines.push('AGE NOT AVAILABLE.');

    if (mcv === null && mch === null) {
      lines.push('RBC: INDICES NOT AVAILABLE.');
    } else {
      const type = mcv === null ? null : (cmp(mcv, R.MCV[0], R.MCV[1]) === 'low' ? 'MICROCYTIC' : (cmp(mcv, R.MCV[0], R.MCV[1]) === 'high' ? 'MACROCYTIC' : 'NORMOCYTIC'));
      const chroma = mch === null ? null : (cmp(mch, R.MCH[0], R.MCH[1]) === 'low' ? 'HYPOCHROMIC' : 'NORMOCHROMIC');
      if (!type || !chroma) {
        const part = type || chroma || '';
        lines.push('RBC: ' + (part ? part + ' RBCS. (INDEX INCOMPLETE)' : 'INDICES NOT AVAILABLE.'));
      } else {
        lines.push('RBC: ' + type + ' ' + chroma + ' RBCS.');
      }
    }

    if (wbc === null) {
      lines.push('WBC: COUNT NOT AVAILABLE.');
    } else {
      const ws = cmp(wbc, R.WBC[0], R.WBC[1]);
      const neutH = neutAbs !== null && neutAbs > R.Neut[1];
      const lymphH = lymphAbs !== null && lymphAbs > R.Lymph[1];
      const neutL = neutAbs !== null && neutAbs < R.Neut[0];
      const lymphL = lymphAbs !== null && lymphAbs < R.Lymph[0];
      if (ws === 'low') lines.push('WBC: Leucopenia.');
      else if (ws === 'high') {
        if (neutH) lines.push('WBC: Neutrophilic Leucocytosis.');
        else if (lymphH) lines.push('WBC: Leucocytosis with Lymphocytosis.');
        else lines.push('WBC: Leucocytosis.');
      } else {
        if (neutH) lines.push('WBC: Within normal limits with relative neutrophilia.');
        else if (lymphH) lines.push('WBC: Within normal limits with relative lymphocytosis.');
        else if (neutL) lines.push('WBC: Within normal limits with relative neutropenia.');
        else if (lymphL) lines.push('WBC: Within normal limits with relative lymphopenia.');
        else lines.push('WBC: Within normal limits.');
      }
    }

    if (plt === null) lines.push('PLT: COUNT NOT AVAILABLE.');
    else if (refGroup === 'Adult') {
      if (plt > 450) lines.push('PLT: Thrombocytosis.');
      else if (plt >= 150) lines.push('PLT: Adequate.');
      else if (plt >= 100) lines.push('PLT: Mild Thrombocytopenia.');
      else if (plt >= 50) lines.push('PLT: Moderate Thrombocytopenia.');
      else lines.push('PLT: Severe Thrombocytopenia.');
    } else {
      const ps = cmp(plt, R.Plt[0], R.Plt[1]);
      if (ps === 'low') lines.push('PLT: Thrombocytopenia.');
      else if (ps === 'high') lines.push('PLT: Thrombocytosis.');
      else lines.push('PLT: Adequate.');
    }

    lines.push('ADV: FOLLOW UP WITH CBP / CLINICAL CORRELATION ADVISED.');

    const isNeo = ['Birth', 'Day-3', 'Day-7'].includes(refGroup);
    const alerts = [];
    if (hb !== null && hb < 6) alerts.push('Hb<' + 6);
    if (!isNeo && hb !== null && hb > 20) alerts.push('Hb>20');
    if (wbc !== null && wbc * 1000 < 2000) alerts.push('WBC<2k');
    if (wbc !== null && wbc * 1000 > 30000) alerts.push('WBC>30k');
    if (plt !== null && plt * 1000 < 40000) alerts.push('PLT<40k');
    if (plt !== null && plt * 1000 > 1000000) alerts.push('PLT>1M');
    if (neutAbs !== null && neutAbs * 1000 < 500) alerts.push('ANC<500');
    if (eosAbs !== null && eosAbs * 1000 > 1500) alerts.push('AEC>1500');
    if (hct !== null && hct < 18) alerts.push('HCT<18');
    if (!isNeo && hct !== null && hct > 60) alerts.push('HCT>60');
    if (wbc !== null && wbc > 25 && lymphAbs !== null && lymphAbs > R.Lymph[1]) alerts.push('WBC>25k+Lymph');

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

    if (alerts.length > 0) {
      remarks.style.backgroundColor = '#ffe5e5';
      remarks.style.outline = '2px solid #da3633';
      let line = `• ${sampleId} (${ptName}, ${refGroup}) [SKIPPED — SMEAR: ${alerts.join(', ')}]`;
      if (miss.length) line += ` [MISSING: ${miss.join(', ')}]`;
      summary.push(line);
      return;
    }

    remarks.style.backgroundColor = '';
    remarks.style.outline = '';
    const text = lines.join('\n');
    remarks.value = text;
    remarks.dispatchEvent(new Event('input', { bubbles: true }));
    remarks.dispatchEvent(new Event('change', { bubbles: true }));
    filledCount++;

    let line = `• ${sampleId} (${ptName}, ${refGroup})`;
    if (miss.length) line += ` [MISSING: ${miss.join(', ')}]`;
    summary.push(line);
  });

  return `Filled ${filledCount} / ${remarksList.length} cases:\n\n` + summary.join('\n') + DISCLAIMER;
})();
