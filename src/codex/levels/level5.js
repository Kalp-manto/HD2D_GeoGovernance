/** 第 5 关手册条目：研究手册（field）与人文手账（human）。
 *
 *  正文来自《双手册文案_六关版》，只保留世界内叙述；P0 修正项的数值已同步。
 *  unlock 由 codex/index.js 求值，未解锁条目不生成页面。
 */
export default {
  field: [
    {
      id: 'field:l5:r501',
      book: 'field', level: 5, chapter: '湖与藻',
      category: 'water', title: '湖心的叶绿素',
      body: [
        '船一停，桨叶带起一股绿浆；水面像刷了层漆，透明度不到三十厘米。多参数仪：溶解氧 4.1 mg/L、叶绿素 a 62 μg/L、透明度 0.28 m；水样总磷 0.16 mg/L（Ⅳ类限值 0.1）、总氮 2.4 mg/L。营养盐超标，藻才有「肥料」。',
      ],
      source: { type: 'reading', ref: '溶解氧 4.1 mg/L、叶绿素 a 62 μg/L、透明度 0.28 m；总磷 0.16 mg/L、总氮 2.4 mg/L。' },
      unlock: { type: 'key', anyOf: ['bloom'], minTier: 'ok' },
      order: 10,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l5:r502',
      book: 'field', level: 5, chapter: '湖与藻',
      category: 'water', title: '西岸的藻膜',
      body: [
        '西南风一起，湖湾里堆起厚厚的绿色藻膜，太阳一晒就泛白、发臭。影像解译：西岸湖湾水华面积占 18%，边界与盛行风下风向一致；显微计数蓝藻 2.1×10⁸ 个/L，微囊藻占七成。打捞队旺季一天捞 320 吨藻水，第二天原地又聚起来。',
      ],
      source: { type: 'reading', ref: '水华面积占 18%，边界与盛行风下风向一致；蓝藻 2.1×10⁸ 个/L，微囊藻占七成；打捞船旺季日处理 320 t。' },
      unlock: { type: 'key', anyOf: ['bloom'], minTier: 'ok' },
      order: 20,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l5:r503',
      book: 'field', level: 5, chapter: '湖与藻',
      category: 'water', title: '入湖河口',
      body: [
        '河水带着细沙和泡沫进湖，河口外的水色明显更浑，渠边堆着化肥袋。河口采样总磷 0.21 mg/L（超Ⅲ类 4 倍）、氨氮 3.4 mg/L；流量 18 m³/s，汛期可翻到 60 m³/s。上游三个乡镇亩均复合肥 26 kg，六到八月集中追肥——约 40 条河流往湖里送水，也送肥料。',
      ],
      source: { type: 'reading', ref: '总磷 0.21 mg/L（超Ⅲ类 4 倍）、氨氮 3.4 mg/L；入湖流量 18 m³/s，汛期 60 m³/s；上游亩均复合肥 26 kg。' },
      unlock: { type: 'key', anyOf: ['external'], minTier: 'ok' },
      order: 30,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l5:r504',
      book: 'field', level: 5, chapter: '湖与藻',
      category: 'water', title: '出湖闸',
      body: [
        '闸门半开，水从闸底挤出去，闸前漂着一层浮萍，闸后是通江的河道。闸管所台账：去年出湖 4.2 亿 m³，闸门累计开启 96 天；闸门开启期平均出湖流量约 50 m³/s，不开闸时基本无出流。按现有出湖能力，全湖蓄水约 17 亿 m³，全湖水换一遍约需 4.0 年。',
      ],
      source: { type: 'reading', ref: '年出湖 4.2 亿 m³，闸门累计开启 96 天；开闸期出湖流量约 50 m³/s；换水周期约 4.0 年（蓄水 17 亿 m³）。' },
      unlock: { type: 'key', anyOf: ['flow'], minTier: 'ok' },
      order: 40,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l5:r505',
      book: 'field', level: 5, chapter: '湖与藻',
      category: 'water', title: '环湖村的污水',
      body: [
        '村口一根水泥管伸到湖边，管口的水带着洗涤剂味，旁边晾着拖把。镇干部说，常住 1.2 万人，污水收集率 45%，管网只覆盖老村一半；新盖的房子还直排。排口采样 COD 58 mg/L、氨氮 7.6 mg/L，生活污水的特征很明显。',
      ],
      source: { type: 'reading', ref: '常住 1.2 万人，污水收集率 45%，管网只覆盖老村一半；排口 COD 58 mg/L、氨氮 7.6 mg/L。' },
      unlock: { type: 'key', anyOf: ['external'], minTier: 'ok' },
      order: 50,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l5:r506',
      book: 'field', level: 5, chapter: '湖与藻',
      category: 'water', title: '鱼塘尾水',
      body: [
        '塘边堆着饲料袋，增氧机停转后，塘水泛着绿沫，排水口直通湖汊。养殖户说，一亩塘一年下 1.1 吨饲料，换水时尾水直排；塘尾水总磷 0.42 mg/L，是湖水浓度的两倍多。鱼吃不完的饵，最后都成了水里的肥。',
      ],
      source: { type: 'reading', ref: '一亩塘一年下 1.1 t 饲料，尾水直排湖汊；塘尾水总磷 0.42 mg/L，为湖水两倍多。' },
      unlock: { type: 'key', anyOf: ['external'], minTier: 'ok' },
      order: 60,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l5:r507',
      book: 'field', level: 5, chapter: '湖与藻',
      category: 'water', title: '湖底的旧账',
      body: [
        '采泥器提上来一管黑泥，气味冲鼻，表面冒着细密气泡。柱状样表层 20 cm 底泥总磷 1.62 g/kg，静态释放通量 12 mg/(m²·d)；底层溶解氧只有 1.2 mg/L，泥水界面缺氧。缺氧时底泥放磷更快，形成恶性循环——光截污不够，还得把这份旧账搬走。',
      ],
      source: { type: 'reading', ref: '表层 20 cm 底泥总磷 1.62 g/kg，静态释放通量 12 mg/(m²·d)；底层溶解氧 1.2 mg/L。' },
      unlock: { type: 'key', anyOf: ['internal'], minTier: 'ok' },
      order: 70,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
  ],
  human: [
    {
      id: 'human:l5:h501',
      book: 'human', level: 5, chapter: '湖边的生计',
      category: 'livelihood', title: '闸门开了九十六天',
      body: [
        '老陈管闸，开口就是「账」。去年出湖四亿二千万方，闸门累计开了九十六天；汛期要防洪，平时要保水位，闸不敢常开。他说，进得多、出得少，水就在湖里闷着；换水一遍要四年左右，藻都住下了。',
      ],
      source: { type: 'interview', npcId: 'gate', text: '闸管所老陈访谈；出湖台账。' },
      unlock: { type: 'clue', npcId: 'gate', topicId: 'outflow' },
      order: 10,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l5:h502',
      book: 'human', level: 5, chapter: '湖边的生计',
      category: 'livelihood', title: '村口的水泥管',
      body: [
        '王婶住在湖边，快人快语，一边洗拖把一边说话。她说湖边这股洗涤剂味，你们闻不到？常住一万二千人，污水收集率四成五；管网只盖了老村一半，新盖的房子还直排。村口那根水泥管，采个样就晓得。',
      ],
      source: { type: 'interview', npcId: 'villager', text: '环湖村民王婶访谈。' },
      unlock: { type: 'clue', npcId: 'villager', topicId: 'sewage' },
      order: 20,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l5:h503',
      book: 'human', level: 5, chapter: '湖边的生计',
      category: 'livelihood', title: '塘边的饲料袋',
      body: [
        '老孙养鱼，精明，怕被问责；说到投饵就笑，说鱼也要吃饭。一亩塘一年一吨一饲料，换水时尾水就排湖汊；鱼吃不完的饵，最后都成了水里的肥。他说，你们采塘尾水，总磷比湖水高两倍多。',
      ],
      source: { type: 'interview', npcId: 'fishfarmer', text: '养殖户老孙访谈；塘尾水样。' },
      unlock: { type: 'clue', npcId: 'fishfarmer', topicId: 'feed' },
      order: 30,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l5:h504',
      book: 'human', level: 5, chapter: '湖边的生计',
      category: 'custom', title: '环湖人的两难',
      body: [
        '老陈要保水位，王婶要管网接到门口，老孙要不投饵鱼吃什么。三个人说的都是湖，可说的是湖的不同一面。湖鲜宴还没摆上桌，转产的话已经先摆上了：不让人下湖，人靠什么过日子？这是湖的病，也是湖边人的病。',
      ],
      source: { type: 'interview', npcId: 'villager', text: '三人访谈的合并记录。' },
      unlock: { type: 'stage', stageKey: 'cause' },
      order: 40,
      art: { icon: '/art/book/human/hb_hum_icon_papercut.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
  ],
};
