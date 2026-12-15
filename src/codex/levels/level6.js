/** 第 6 关手册条目：研究手册（field）与人文手账（human）。
 *
 *  正文来自《双手册文案_六关版》，只保留世界内叙述；P0 修正项的数值已同步。
 *  unlock 由 codex/index.js 求值，未解锁条目不生成页面。
 */
export default {
  field: [
    {
      id: 'field:l6:r601',
      book: 'field', level: 6, chapter: '海与潮',
      category: 'water', title: '河口的浑水舌',
      body: [
        '河水在这里入海，口门外有一道明显的浑水舌，漂着泡沫和草屑。河口采样总氮 1.9 mg/L、总磷 0.12 mg/L，均超海水水质标准数倍；径流量 42 m³/s，汛期可达 180 m³/s。流域亩均复合肥 24 kg，雨季前集中追肥——大河把上游的肥一路送到海里。',
      ],
      source: { type: 'reading', ref: '总氮 1.9 mg/L、总磷 0.12 mg/L；径流量 42 m³/s，汛期 180 m³/s；流域亩均复合肥 24 kg。' },
      unlock: { type: 'key', anyOf: ['land'], minTier: 'ok' },
      order: 10,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l6:r602',
      book: 'field', level: 6, chapter: '海与潮',
      category: 'water', title: '筏区的饲料账',
      body: [
        '成排的筏架铺在海面上，饲料桶堆在浮台上，水色比外侧更浑。养殖协会说，湾内养殖 3.2 万亩，年投饵 1.4 万吨，尾水基本直排；筏区氨氮 0.9 mg/L，是外侧对照区的三倍。投下去的饵，鱼吃不完的那部分，沉到海里成了营养盐。',
      ],
      source: { type: 'reading', ref: '湾内养殖 3.2 万亩，年投饵 1.4 万吨，尾水基本直排；筏区氨氮 0.9 mg/L，为外侧三倍。' },
      unlock: { type: 'key', anyOf: ['aqua'], minTier: 'ok' },
      order: 20,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l6:r603',
      book: 'field', level: 6, chapter: '海与潮',
      category: 'water', title: '赤潮带',
      body: [
        '一大片海水泛着暗红褐色，像漂着一层锈，风一吹就聚成条带。无人机与卫星影像：赤潮带约 26 km²，沿湾口向西南延伸；显微计数藻密度 8.0×10³ 个/L，优势种为夜光藻；表层溶解氧 2.1 mg/L，低于养殖安全线。颜色不是重点，藻种和密度才是。',
      ],
      source: { type: 'reading', ref: '赤潮带约 26 km²，沿湾口向西南延伸；藻密度 8.0×10³ 个/L，优势种为夜光藻；表层溶解氧 2.1 mg/L。' },
      unlock: { type: 'key', anyOf: ['bloom'], minTier: 'ok' },
      order: 30,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l6:r604',
      book: 'field', level: 6, chapter: '海与潮',
      category: 'water', title: '浮标看见的分层',
      body: [
        '黄色浮标随着涌浪起伏，顶上立着太阳能板和通信天线。连续观测：表层比底层高 3.8℃，盐度差 1.6，水体明显分层；连续四天偏南风，风速 4—6 m/s，正好把藻往湾里推；表层藻密度 4.1×10³ 个/L，比三天前翻了近两倍。先看见，才谈得上灭火。',
      ],
      source: { type: 'reading', ref: '表层比底层高 3.8℃、盐度差 1.6；连续 4 天偏南风 4—6 m/s；表层藻密度 4.1×10³ 个/L，三天翻近两倍。' },
      unlock: { type: 'key', anyOf: ['hydro'], minTier: 'ok' },
      order: 40,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l6:r605',
      book: 'field', level: 6, chapter: '海与潮',
      category: 'water', title: '沿岸排口',
      body: [
        '一根混凝土管从岸堤伸进海里，管口附近水面有油膜和泡沫。排口采样 COD 46 mg/L、氨氮 5.2 mg/L，超过排放标准；镇里说，生活污水处理率 62%，雨季部分合流污水溢流。处理率不到七成，剩下的都进了海。',
      ],
      source: { type: 'reading', ref: '排口 COD 46 mg/L、氨氮 5.2 mg/L；生活污水处理率 62%，雨季部分合流污水溢流。' },
      unlock: { type: 'key', anyOf: ['land'], minTier: 'ok' },
      order: 50,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l6:r606',
      book: 'field', level: 6, chapter: '海与潮',
      category: 'water', title: '取水口的藻絮',
      body: [
        '取水泵站贴着岬角，进水格栅上挂着褐色藻絮，值班室门口贴着限水通知。在线监测：取水口藻密度 5.2×10³ 个/L，格栅压差持续升高；去年因赤潮关停 2 次，养殖户提前收网。赤潮不只影响鱼，还会堵住取水管。',
      ],
      source: { type: 'reading', ref: '取水口藻密度 5.2×10³ 个/L，格栅压差持续升高；去年因赤潮关停 2 次，养殖户提前收网。' },
      unlock: { type: 'key', anyOf: ['bloom'], minTier: 'ok' },
      order: 60,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l6:r607',
      book: 'field', level: 6, chapter: '海与潮',
      category: 'water', title: '湾外的对照',
      body: [
        '湾外开阔海域，水色发蓝，能见度明显好于湾内。对照区总磷 0.025 mg/L、总氮 0.3 mg/L，属正常海水背景值；浮游动物 18 种，桡足类占多数；透明度 4.2 m，无明显水色异常。对照区水清，说明湾内变色不是季节性的自然现象。人文手账正文里的数字、面积、水量、非遗项目级别，凡涉及地理或文化核对的，统一见第四节 G 表与第五节 C 表；正文不逐条重复「待复核」，以免打断叙述。',
      ],
      source: { type: 'reading', ref: '总磷 0.025 mg/L、总氮 0.3 mg/L；浮游动物 18 种，桡足类占多数；透明度 4.2 m。' },
      unlock: { type: 'key', anyOf: ['hydro'], minTier: 'ok' },
      order: 70,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
  ],
  human: [
    {
      id: 'human:l6:h601',
      book: 'human', level: 6, chapter: '海上营生',
      category: 'livelihood', title: '筏架上的饲料桶',
      body: [
        '老林是养殖大户，嗓门大，爱算成本；一说到赤潮就皱眉，怕被一刀切。他说，你们别光盯着筏架，河口也在送货；可筏区氨氮是外侧三倍，投下去的饵也跑不掉。鱼要吃饭，海也要喘气。',
      ],
      source: { type: 'interview', npcId: 'aqua', text: '养殖协会老林访谈。' },
      unlock: { type: 'clue', npcId: 'aqua', topicId: 'feed' },
      order: 10,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l6:h602',
      book: 'human', level: 6, chapter: '海上营生',
      category: 'livelihood', title: '排口的油膜',
      body: [
        '小吴在镇环保办，说话谨慎，爱说「雨季有溢流」；最怕被问处理率。他说，生活污水处理率六成二，雨季部分合流污水溢流；排口 COD 四十六、氨氮五点二，超标。你们去排口采水样，比看报表实在。',
      ],
      source: { type: 'interview', npcId: 'env', text: '镇环保办小吴访谈；排口采样。' },
      unlock: { type: 'clue', npcId: 'env', topicId: 'overflow' },
      order: 20,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l6:h603',
      book: 'human', level: 6, chapter: '海上营生',
      category: 'livelihood', title: '河口是总闸门',
      body: [
        '老黄是农技老把式，爽快，爱说「种地的不容易」。流域亩均二十四公斤复合肥，雨季前集中追肥；第一场大雨最狠，肥水全往河口走。他说，大河把上游的肥一路送到海里，拦都拦不住。',
      ],
      source: { type: 'interview', npcId: 'agri', text: '流域农技老黄访谈。' },
      unlock: { type: 'clue', npcId: 'agri', topicId: 'fertilizer' },
      order: 30,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l6:h604',
      book: 'human', level: 6, chapter: '海上营生',
      category: 'custom', title: '限水通知',
      body: [
        '取水泵站门口贴着限水通知，格栅上挂着褐色藻絮。去年赤潮一起，取水口关停两次，养殖户提前收网，鱼一缺氧就浮头，救都来不及。海上的事，最后落在每一家的水龙头和鱼排上。以下内容见于 `docs/关卡剧情与玩法设计_七关版.md`，尚未进入代码。先列条目名与来源，等玩法/关卡实装后再补正文，避免把「规划」写成「已在场」。',
      ],
      source: { type: 'interview', npcId: 'aqua', text: '取水口值班室；养殖协会老林访谈。' },
      unlock: { type: 'clue', npcId: 'aqua', topicId: 'loss' },
      order: 40,
      art: { icon: '/art/book/human/hb_hum_icon_papercut.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
  ],
};
