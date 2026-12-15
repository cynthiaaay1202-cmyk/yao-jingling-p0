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
    },
    {
      name: '尼麦角林片',
      aliases: ['尼麦角林片', '思尔明', 'Nicergoline Tablets'],
      brand: '思尔明',
      holder: '晖致制药（大连）有限公司',
      revised: '2025-05-30',
      url: 'https://viatris.cn/-/media/project/viatris-sites/product-document/03nicergoline.pdf',
      usage: '口服，勿咀嚼，按医嘱服用。',
      warnings: ['近期心肌梗死、急性出血或直立性低血压者禁用。', '肾功能受损者请由医师评估用量。'],
      entries: [['H20054470', 10, '10 mg']]
    },
    {
      name: '硝酸甘油舌下片',
      aliases: ['硝酸甘油舌下片', '耐较咛', 'Nitrostat', 'Nitroglycerin Sublingual Tablets'],
      brand: '耐较咛',
      holder: 'Viatris Specialty LLC',
      revised: '2026-01-01',
      url: 'https://viatris.cn/-/media/project/viatris-sites/product-document/04nitrostat.pdf',
      usage: '按医嘱在舌下或口腔颊黏膜处含化。',
      warnings: ['胸痛持续或加重，请立即寻求医疗救助。', '与西地那非、他达拉非等药物合用有严重低血压风险，禁用。'],
      entries: [['HJ20171217', 0.6, '0.6 mg']]
    },
    {
      name: '普瑞巴林胶囊',
      aliases: ['普瑞巴林胶囊', '乐瑞卡', 'Lyrica', 'Pregabalin Capsules'],
      brand: '乐瑞卡',
      holder: 'Upjohn EESV',
      revised: '2026-01-01',
      url: 'https://viatris.cn/-/media/project/viatris-sites/product-document/06pregabalin.pdf',
      usage: '按医嘱口服，可随餐或单独服用。停药请按医嘱逐步减量。',
      warnings: ['可能出现头晕、嗜睡。', '肾功能减退者请由医师评估用量。'],
      entries: [['HJ20150620', 75, '75 mg'], ['HJ20150623', 150, '150 mg']]
    },
    {
      name: '甲磺酸多沙唑嗪缓释片',
      aliases: ['甲磺酸多沙唑嗪缓释片', '可多华', 'Cardura XL', 'Doxazosin Mesylate Extended Release Tablets'],
      brand: '可多华',
      holder: 'Viatris Pharma GmbH',
      revised: '2026-01-01',
      url: 'https://viatris.cn/-/media/project/viatris-sites/product-document/07cardura.pdf',
      usage: '按医嘱用足量水整片吞服，勿咀嚼、掰开或碾碎。',
      warnings: ['有胃肠道或食道梗阻病史者禁用。', '可能出现头晕，详情请查阅说明书。'],
      entries: [['HJ20170175', 4, '4 mg']]
    },
    {
      name: '盐酸舍曲林片',
      aliases: ['盐酸舍曲林片', '左洛复', 'Zoloft', 'Sertraline Hydrochloride Tablets'],
      brand: '左洛复',
      holder: '晖致制药（大连）有限公司',
      revised: '2026-03-01',
      url: 'https://viatris.cn/-/media/project/viatris-sites/product-document/10zoloft.pdf',
      usage: '按医嘱口服，可随餐或单独服用。',
      warnings: ['禁止与单胺氧化酶抑制剂或匹莫齐特合用。', '不要自行突然停药，请由医师指导。'],
      entries: [['H10980141', 50, '50 mg'], ['H20204012', 100, '100 mg']]
    },
    {
      name: '盐酸文拉法辛缓释胶囊',
      aliases: ['盐酸文拉法辛缓释胶囊', '怡诺思', 'Efexor XR', 'Venlafaxine Hydrochloride Sustained-Release Capsules'],
      brand: '怡诺思',
      holder: 'Upjohn US 2 LLC',
      revised: '2026-01-01',
      url: 'https://viatris.cn/-/media/project/viatris-sites/product-document/11efexor.pdf',
      usage: '按医嘱在相对固定的时间随餐口服，通常整粒吞服。',
      warnings: ['勿突然停药，请由医师指导逐步减量。', '肝肾功能不全者请由医师评估用量。'],
      entries: [['HJ20160382', 75, '75 mg'], ['HJ20160385', 150, '150 mg']]
    },
    {
      name: '盐酸齐拉西酮胶囊',
      aliases: ['盐酸齐拉西酮胶囊', '卓乐定', 'Zeldox', 'Ziprasidone Hydrochloride Capsules'],
      brand: '卓乐定',
      holder: 'Viatris Pharma GmbH',
      revised: '2026-08-22',
      url: 'https://viatris.cn/-/media/project/viatris-sites/product-document/12zeldoxs.pdf',
      usage: '按医嘱随餐口服，整粒吞服；勿打开、压碎或咀嚼。',
      warnings: ['有 QT 间期延长病史者禁用。', '说明书警示：老年痴呆相关精神病患者使用此类药物有死亡风险增加。'],
      entries: [['HJ20160410', 20, '20 mg'], ['HJ20160411', 40, '40 mg']]
    },
    {
      name: '水飞蓟素胶囊',
      aliases: ['水飞蓟素胶囊', '利加隆', 'Legalon', 'Silymarin Capsules'],
      brand: '利加隆',
      holder: 'Viatris Healthcare GmbH',
      revised: '2026-03-26',
      url: 'https://viatris.cn/-/media/project/viatris-sites/product-document/16legalon.pdf',
      usage: '按医嘱在饭前用适量液体吞服，勿咀嚼。',
      warnings: ['对本品成分、奶蓟果或其他菊科植物过敏者禁用。', '如出现皮肤或眼白发黄，请咨询医师。'],
      entries: [['HJ20181067', 140, '140 mg']]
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
    const nameLines = lines.filter((line) =>
      /^[\u3400-\u9fff]{2,26}(?:片|胶囊|颗粒|注射液|口服液|滴眼液|软膏|糖浆|散|丸)$/.test(line));
    const front = approvals.length === 0 && names.length === 1 && exactNames.length === 1 &&
      strengths.size === 1 && nameLines.every((line) =>
        names[0].aliases.some((alias) => compactName(alias) === line))
      ? records.find((record) => record.name === names[0].name && strengths.has(record.mg))
      : null;
    return {
      match, front, approvals, strengths: [...strengths.values()],
      name: names.length ? names.map((item) => item.name).join('、') : nameLines[0],
      names, nameLines, strengthValues: [...strengths.keys()], raw
    };
  }

  function matchOtherSide(front, side) {
    if (!front || side.approvals.length !== 1) return null;
    const record = records.find((item) => item.approval === side.approvals[0]);
    if (!record || record.name !== front.name || record.mg !== front.mg) return null;
    const labeled = /国\s*药\s*准\s*字\s*[:：]?\s*((?:H\s*J|S\s*J|Z\s*J|[HSZJ])(?:[ \t]*\d){8})(?![A-Z0-9])/i
      .exec(side.raw);
    if (!labeled || labeled[1].replace(/\s+/g, '').toUpperCase() !== record.approval ||
        side.names.some((product) => product.name !== record.name) ||
        side.nameLines.some((line) => !record.aliases.some((alias) => compactName(alias) === line)) ||
        side.strengthValues.some((mg) => mg !== record.mg)) return null;
    return record;
  }

  return { inspect, matchOtherSide };
})();
