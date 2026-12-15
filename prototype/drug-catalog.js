/* 来自上市许可持有人发布的正式说明书；每一项按批准文号及规格单独核验。 */
window.DrugCatalog = (() => {
  'use strict';
  const products = [
    {
      name: '苯磺酸氨氯地平片',
      aliases: ['苯磺酸氨氯地平片', '络活喜', 'Norvasc', 'Amlodipine Besylate Tablets'],
      brand: '络活喜',
      holder: '晖致制药（大连）有限公司',
      revised: '2026-01-19',
      url: 'https://www.viatris.cn/-/media/project/viatris-sites/product-document/02norvasc.pdf',
      usage: '口服。用量需根据个人反应和目标血压由医师调整。',
      warnings: ['对氨氯地平或本品任何成分过敏者禁用。', '老年人及肝功能不全者请由医师评估用量。'],
      entries: [['H10950224', 5, '5 mg'], ['H20093660', 10, '10 mg']]
    },
    {
      name: '阿托伐他汀钙片',
      aliases: ['阿托伐他汀钙片', '立普妥', 'Lipitor', 'Atorvastatin Calcium Tablets'],
      brand: '立普妥',
      holder: '晖致制药（大连）有限公司',
      revised: '2026-01-19',
      url: 'https://www.viatris.cn/-/media/project/viatris-sites/product-document/01atorvastatincalciumtablets.pdf',
      usage: '口服。请按医嘱使用，并由医师决定是否调整用量。',
      warnings: ['出现不明原因的肌肉疼痛、触痛或无力，请告知医师。', '合并其他药物时，先请医师或药师核对相互作用。'],
      entries: [['H20051407', 10, '10 mg'], ['H20051408', 20, '20 mg'], ['H20051409', 40, '40 mg']]
    },
    {
      name: '塞来昔布胶囊',
      aliases: ['塞来昔布胶囊', '西乐葆', 'Celebrex', 'Celecoxib Capsules'],
      brand: '西乐葆',
      holder: 'Upjohn US 2 LLC',
      revised: '2025-11-01',
      url: 'https://viatris.com.cn/-/media/project/viatris-sites/product-document/05celecoxibcapsules.pdf',
      usage: '口服。按医嘱采用最低有效剂量和最短疗程。',
      warnings: ['说明书有严重心血管和胃肠道事件警告。', '禁用于冠状动脉旁路搭桥手术相关用药，详见正式说明书。'],
      entries: [['HJ20140106', 200, '0.2 g']]
    }
  ];
  const records = products.flatMap(({ entries, ...details }) =>
    entries.map(([approval, mg, spec]) => ({ ...details, approval, mg, spec, color: '#1f6f6a' })));

  const compactName = (text) => text.normalize('NFKC').toLowerCase().replace(/[\s\-–—]+/g, '');

  function inspect(text) {
    const raw = text.normalize('NFKC').trim().slice(0, 1600);
    const approvals = [...new Set([...raw.toUpperCase().matchAll(
      /(?:国\s*药\s*准\s*字\s*[:：]?\s*|^|[^A-Z0-9])((?:H\s*J|S\s*J|Z\s*J|[HSZJ])(?:[ \t]*\d){8})(?![A-Z0-9])/gm
    )].map((match) => match[1].replace(/\s+/g, '')))];
    const strengths = new Map();
    for (const [, value, letters] of raw.toLowerCase().matchAll(
      /(?:^|[^\d.])(\d(?:[ \t]*\d)*(?:[ \t]*\.[ \t]*\d(?:[ \t]*\d)*)?)[ \t]*(m[ \t]*g|m[ \t]*c[ \t]*g|μ[ \t]*g|u[ \t]*g|g|毫[ \t]*克|微[ \t]*克|克)(?:(?![a-z])|(?=x[ \t]*\d))/g
    )) {
      const unit = letters.replace(/[ \t]+/g, '');
      const quantity = value.replace(/[ \t]+/g, '');
      const scale = /^(g|克)$/.test(unit) ? 1000 : /^(mcg|μg|ug|微克)$/.test(unit) ? 0.001 : 1;
      const mg = Number(quantity) * scale;
      if (mg > 0 && Number.isFinite(mg)) strengths.set(mg, `${quantity} ${unit}`);
    }
    const nameText = compactName(raw);
    const names = products.filter((product) => product.aliases.some((alias) => nameText.includes(compactName(alias))));
    const lines = raw.split(/\n+/).map((line) =>
      compactName(line).replace(/^(?:通用名称|商品名称|药品名称):?/, '').replace(/[®™]/g, ''));
    const exactNames = products.filter((product) =>
      product.aliases.some((alias) => lines.includes(compactName(alias))));
    const candidate = approvals.length === 1 ? records.find((record) => record.approval === approvals[0]) : null;
    const match = candidate && names.length === 1 && names[0].name === candidate.name &&
      exactNames.length === 1 && exactNames[0].name === candidate.name &&
      strengths.size === 1 && strengths.has(candidate.mg) ? candidate : null;
    const nameLine = raw.split(/\n+/).map((line) => line.replace(/\s+/g, '')).find((line) =>
      /^[\u3400-\u9fff]{2,26}(?:片|胶囊|颗粒|注射液|口服液|滴眼液|软膏|糖浆|散|丸)$/.test(line));
    return { match, approvals, strengths: [...strengths.values()], name: names.length ? names.map((item) => item.name).join('、') : nameLine, raw };
  }

  return { inspect };
})();
