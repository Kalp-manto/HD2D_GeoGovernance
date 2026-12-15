/** 第 4 关手册条目：研究手册（field）与人文手账（human）。
 *
 *  正文来自《双手册文案_六关版》，只保留世界内叙述；P0 修正项的数值已同步。
 *  unlock 由 codex/index.js 求值，未解锁条目不生成页面。
 */
export default {
  field: [
    {
      id: 'field:l4:r401',
      book: 'field', level: 4, chapter: '河与账',
      category: 'water', title: '排口的浓度与流量',
      body: [
        '工业园排口的水呈灰白色，有刺鼻气味。采样 COD 68 mg/L、氨氮 6.4 mg/L，分别为河段Ⅲ类限值的 3.4 倍与 6.4 倍；流速仪实测流量 0.32 m³/s，日排放约 2.8 万 m³。浓度高、流量稳，点源最好查，因为它有「口」。',
      ],
      source: { type: 'reading', ref: 'COD 68 mg/L、氨氮 6.4 mg/L，为Ⅲ类限值 3.4 / 6.4 倍；排口流量 0.32 m³/s，日排放约 2.8 万 m³。' },
      unlock: { type: 'key', anyOf: ['point'], minTier: 'ok' },
      order: 10,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l4:r402',
      book: 'field', level: 4, chapter: '河与账',
      category: 'water', title: '底泥里的旧账',
      body: [
        '排口下游的底泥，铜、锌是背景值的 1.9 倍，镉 1.4 倍。水会走，泥不走；多年的排放沉在泥里，挖一管就看得见。何伯说排口下面泥是黑的——他不懂重金属，可他看得懂颜色。',
      ],
      source: { type: 'reading', ref: '铜、锌为背景值 1.9 倍，镉 1.4 倍；何伯说排口下面泥是黑的。' },
      unlock: { type: 'key', anyOf: ['point'], minTier: 'ok' },
      order: 20,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l4:r403',
      book: 'field', level: 4, chapter: '河与账',
      category: 'water', title: '上游对照',
      body: [
        '工业园上游 2 km，河水清得见底，河床有卵石，岸边水草丰茂。断面流量 12.4 m³/s，平均流速 0.6 m/s，枯水期占全年七个月；本底 COD 16 mg/L、总磷 0.06 mg/L，达Ⅱ类。底栖动物 18 种，EPT 类群占 42%。没有对照，就没有「变差」这件事。',
      ],
      source: { type: 'reading', ref: '流量 12.4 m³/s，平均流速 0.6 m/s，枯水期占全年 7 个月；本底 COD 16 mg/L、总磷 0.06 mg/L；底栖动物 18 种，EPT 类群占 42%。' },
      unlock: { type: 'key', anyOf: ['flow'], minTier: 'ok' },
      order: 30,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l4:r404',
      book: 'field', level: 4, chapter: '河与账',
      category: 'water', title: '退水口的总磷',
      body: [
        '稻田退水渠汇入河道，水色偏绿，带土腥味，渠边扔着化肥袋。采样总磷 0.35 mg/L，超Ⅲ类 1.75 倍；氨氮 2.1 mg/L，悬浮物偏高。农技站说，亩均复合肥 28 kg，六到八月集中追肥——雨一来，退水就带着肥进河。',
      ],
      source: { type: 'reading', ref: '总磷 0.35 mg/L（超Ⅲ类 1.75 倍）、氨氮 2.1 mg/L；亩均复合肥 28 kg，6—8 月集中追肥。' },
      unlock: { type: 'key', anyOf: ['nonpoint'], minTier: 'ok' },
      order: 40,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l4:r405',
      book: 'field', level: 4, chapter: '河与账',
      category: 'water', title: '村镇排口',
      body: [
        '村边的 PVC 管直排入河，水面有泡沫，岸边晾着衣物。镇干部说，常住 2.1 万人，生活污水约 1400 t/日；管网建了，污水处理厂只试运行过三个月。采样 COD 52 mg/L、氨氮 8.2 mg/L，阴离子表面活性剂检出——生活污水的特征很清楚。',
      ],
      source: { type: 'reading', ref: '常住 2.1 万人，生活污水约 1400 t/日；污水厂只试运行过 3 个月；排口 COD 52 mg/L、氨氮 8.2 mg/L，阴离子表面活性剂检出。' },
      unlock: { type: 'key', anyOf: ['point'], minTier: 'ok' },
      order: 50,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l4:r406',
      book: 'field', level: 4, chapter: '河与账',
      category: 'water', title: '取水口的底线',
      body: [
        '县城取水口的泵船停在河心，取水头部有格栅，岸边竖着饮用水源保护区标志。采样 COD 44 mg/L（Ⅲ类限值 20）、氨氮 4.1 mg/L，已不适合作为饮用水源。枯水期流量 9.8 m³/s，稀释比不足 1:3，污染物难以自然降解。',
      ],
      source: { type: 'reading', ref: 'COD 44 mg/L（Ⅲ类限值 20）、氨氮 4.1 mg/L；枯水期流量 9.8 m³/s，稀释比不足 1:3。' },
      unlock: { type: 'all', rules: [{ type: 'key', anyOf: ['point'], minTier: 'ok' }, { type: 'key', anyOf: ['flow'], minTier: 'ok' }] },
      order: 60,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l4:r407',
      book: 'field', level: 4, chapter: '河与账',
      category: 'water', title: '河心的低氧',
      body: [
        '河心水面漂着零星水葫芦，水色发绿，透明度不足 30 cm。多参数仪：溶解氧 3.2 mg/L（饱和值 42%），水温 28℃，pH 8.6；叶绿素 a 38 μg/L，总氮 2.6 mg/L。低氧、高温、高 pH，是藻类暴发的典型条件——水华是结果，不是原因。',
      ],
      source: { type: 'reading', ref: '溶解氧 3.2 mg/L（饱和值 42%）、水温 28℃、pH 8.6；叶绿素 a 38 μg/L、总氮 2.6 mg/L。' },
      unlock: { type: 'key', anyOf: ['eco'], minTier: 'ok' },
      order: 70,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l4:r408',
      book: 'field', level: 4, chapter: '河与账',
      category: 'water', title: '湿地兜不住',
      body: [
        '河口人工湿地芦苇长势好，可进水口附近水体仍发绿，底泥发黑。底栖调查只剩 7 种，以耐污的摇蚊幼虫为主；湿地进水 COD 38、出水 31，去除率不足 20%。湿地在拦，但已经接近饱和——单靠它，兜不住上游来水。',
      ],
      source: { type: 'reading', ref: '底栖动物仅 7 种，以耐污摇蚊幼虫为主；进水 COD 38、出水 31，去除率不足 20%；河段水华面积 12%。' },
      unlock: { type: 'key', anyOf: ['eco', 'nonpoint'], minTier: 'ok' },
      order: 80,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
  ],
  human: [
    {
      id: 'human:l4:h401',
      book: 'human', level: 4, chapter: '渡口人家',
      category: 'custom', title: '渡口六十年',
      body: [
        '何伯在河边住了一辈子，说这条河他看了六十年。以前水清得能照见人，现在夏天发绿。先是上游建了厂，后来田里肥也用得多；夏天鱼浮头，早上能闻到味。他说话带叹息，最信自己的眼睛。',
      ],
      source: { type: 'interview', npcId: 'fisher', text: '河边老住户何伯访谈。' },
      unlock: { type: 'clue', npcId: 'fisher', topicId: 'color' },
      order: 10,
      art: { icon: '/art/book/human/hb_hum_icon_papercut.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l4:h402',
      book: 'human', level: 4, chapter: '渡口人家',
      category: 'livelihood', title: '台账上的处理率',
      body: [
        '李主任说话圆，爱说「正在推进」。镇上的污水治理，管网前几年建了，老镇区只覆盖一半；雨污没完全分流，下大雨就溢。污水处理厂只试运行过三个月。他说排口的水你们采一下嘛，氨氮高不高一看就晓得。',
      ],
      source: { type: 'interview', npcId: 'cadre', text: '镇干部李主任访谈；镇上污水台账。' },
      unlock: { type: 'clue', npcId: 'cadre', topicId: 'sewage' },
      order: 20,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l4:h403',
      book: 'human', level: 4, chapter: '渡口人家',
      category: 'livelihood', title: '追肥与汛期',
      body: [
        '周技术员盯着在线监测，一提到施肥就强调「不是越多越好」。亩均复合肥 28 kg，六到八月集中追肥，正好也是汛期；第一场大雨最厉害，沟里全是肥水。他说，水里的账，得从田里算起。',
      ],
      source: { type: 'interview', npcId: 'agri', text: '农技站周技术员访谈。' },
      unlock: { type: 'clue', npcId: 'agri', topicId: 'timing' },
      order: 30,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l4:h404',
      book: 'human', level: 4, chapter: '渡口人家',
      category: 'livelihood', title: '一条河的三本账',
      body: [
        '工业园说处理率已经提了，灌区说化肥是庄稼的命，镇上说我取水口不能停。三个人各有一本账，谁也不算假。可河只有一条：上游排、中游退、下游喝。要判这段河的病，得把三本账摆在一张桌上。',
      ],
      source: { type: 'interview', npcId: 'fisher', text: '三人访谈的合并记录。' },
      unlock: { type: 'stage', stageKey: 'cause' },
      order: 40,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
  ],
};
