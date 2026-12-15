/** 第 3 关手册条目：研究手册（field）与人文手账（human）。
 *
 *  正文来自《双手册文案_六关版》，只保留世界内叙述；P0 修正项的数值已同步。
 *  unlock 由 codex/index.js 求值，未解锁条目不生成页面。
 */
export default {
  field: [
    {
      id: 'field:l3:r301',
      book: 'field', level: 3, chapter: '石与土',
      category: 'soil', title: '坡顶的薄土',
      body: [
        '坡顶三个剖面，土层 8—15 cm，平均 12 cm，下面就是连续的碳酸盐岩，没有成层的土壤结构。石芽间只剩一层薄土，雨后有细流冲刷的痕迹。土薄，是这片山地的底子；底子薄，才经不起后面的事。',
      ],
      source: { type: 'reading', ref: '土层厚度 8—15 cm，平均 12 cm；下伏连续碳酸盐岩，无成层土壤结构。' },
      unlock: { type: 'key', anyOf: ['soil_depth'], minTier: 'ok' },
      order: 10,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r302',
      book: 'field', level: 3, chapter: '石与土',
      category: 'soil', title: '一场暴雨能带走多少土',
      body: [
        '径流小区记了一次 50 mm 的暴雨：产沙 420 g/m²，是土石山区平均值的两倍。坡陡、坡长，雨又集中，水一落地就往下冲。薄土被冲走一层，新的土补不上来——这是石漠化最要命的地方。',
      ],
      source: { type: 'reading', ref: '一次 50 mm 暴雨产沙 420 g/m²，为土石山区平均值的 2 倍。' },
      unlock: { type: 'key', anyOf: ['rain'], minTier: 'ok' },
      order: 20,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r303',
      book: 'field', level: 3, chapter: '石与土',
      category: 'landform', title: '坡度与坡长',
      body: [
        'DEM 解译：坡顶到坡脚平均坡度 22°，坡长 480 m。坡不算极陡，可坡长，水从坡顶走到坡脚，越走越急，越带越多。长坡缓坡，不等于安全坡。',
      ],
      source: { type: 'reading', ref: '坡顶至坡脚平均坡度 22°，坡长 480 m。' },
      unlock: { type: 'key', anyOf: ['slope'], minTier: 'ok' },
      order: 30,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r304',
      book: 'field', level: 3, chapter: '石与土',
      category: 'soil', title: '顺坡三十五年',
      body: [
        '村支书说，这片坡地 1990 年前后开的，三十五年一直顺坡种玉米，从没修过梯田。土埂矮得很，一场雨就冲沟。剖面里耕作层 18 cm、心土 8 cm，下面就是基岩——能种，是因为土被反复翻动；可翻一次，薄一层。',
      ],
      source: { type: 'reading', ref: '1990 年前后开垦，35 年顺坡耕作、未修梯田；坡耕地土层 26 cm（耕作层 18 cm + 心土 8 cm）。' },
      unlock: { type: 'clue', npcId: 'chief', topicId: 'reclaim' },
      order: 40,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r305',
      book: 'field', level: 3, chapter: '石与土',
      category: 'landform', title: '石芽与盐酸',
      body: [
        '石芽区的岩石滴上稀盐酸，剧烈起泡，是纯质石灰岩；溶蚀沟槽深 20—40 cm。高分影像解译的裸岩率 43%，近十年上升 6 个百分点。石头容易溶，土却长得极慢；土一旦被冲走，石头就露出来。',
      ],
      source: { type: 'reading', ref: '稀盐酸滴试剧烈起泡，为纯质石灰岩；溶蚀沟槽深 20—40 cm；裸岩率 43%，近十年上升 6 个百分点。' },
      unlock: { type: 'key', anyOf: ['rock'], minTier: 'ok' },
      order: 50,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r306',
      book: 'field', level: 3, chapter: '石与土',
      category: 'soil', title: '被冲走的土去哪儿了',
      body: [
        '山脚缓坡的土层厚 1.2 m 以上，夹着坡积碎石，长着几株高大的樟树。雨季沟道含沙量 12 kg/m³，一场雨能把坡面的细土带下来。土没有消失，只是从坡顶搬到了山脚；可坡顶的土，再也回不去。',
      ],
      source: { type: 'reading', ref: '山脚土层厚 1.2 m 以上，夹坡积碎石；雨季沟道含沙量 12 kg/m³。' },
      unlock: { type: 'key', anyOf: ['soil_depth', 'rain'], minTier: 'ok' },
      order: 60,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r307',
      book: 'field', level: 3, chapter: '石与土',
      category: 'livelihood', title: '薪柴的账',
      body: [
        '入户调查：每户一年烧柴 2.4 t，全村 186 户。近山 500 m 内的灌木已经砍光，取柴的距离从 1 km 增到 4 km。柴火不记账，可坡面记得：灌木被砍走，根抓不住土，雨一来，土就下山。',
      ],
      source: { type: 'reading', ref: '每户年均烧柴 2.4 t，全村 186 户；近山 500 m 内灌木砍光，取柴距离由 1 km 增到 4 km。' },
      unlock: { type: 'clue', npcId: 'elder', topicId: 'fuel' },
      order: 70,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r308',
      book: 'field', level: 3, chapter: '石与土',
      category: 'vegetation', title: '羊嘴与幼苗',
      body: [
        '草坡上常年放养山羊约 8 只/hm²，幼树和草本被反复啃食。封育区的苗也常被钻进去吃。阿岩一边赶羊一边说，羊爱啃幼树，草一冒头就被啃——他不是不知道，是羊总要吃草。',
      ],
      source: { type: 'reading', ref: '常年放养山羊约 8 只/hm²；幼树与草本被反复啃食，封育区苗木也常被钻入啃食。' },
      unlock: { type: 'key', anyOf: ['livestock'], minTier: 'ok' },
      order: 80,
      art: { icon: '/art/book/human/hb_hum_icon_flower.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r309',
      book: 'field', level: 3, chapter: '石与土',
      category: 'vegetation', title: '封育内外的对照',
      body: [
        '铁丝围栏内外，像两片坡。栏内盖度 78%，枯落物厚 2 cm；栏外盖度 21%，几乎不见枯落物。十年影像里，封育区裸岩率降了 3 个百分点，栏外升了 5 个百分点。同样的坡、同样的雨，只差一个「人」。',
      ],
      source: { type: 'reading', ref: '栏内盖度 78%、枯落物厚 2 cm；栏外盖度 21%、几乎无枯落物；十年裸岩率栏内降 3 个百分点、栏外升 5 个百分点。' },
      unlock: { type: 'all', rules: [{ type: 'key', anyOf: ['soil_depth'], minTier: 'ok' }, { type: 'key', anyOf: ['rock'], minTier: 'ok' }] },
      order: 90,
      art: { icon: '/art/book/human/hb_hum_icon_flower.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l3:r310',
      book: 'field', level: 3, chapter: '石与土',
      category: 'landform', title: '石漠化的两层账',
      body: [
        '把前面的数摆在一起：坡顶土层 12 cm，一场暴雨产沙 420 g/m²，裸岩率 43%；另一边，顺坡耕作三十五年，每户一年烧柴 2.4 t，坡上常年放羊 8 只/hm²。石头容易溶、土长得慢，是底子；开垦、樵采、放牧，是把底子上的土一层层刮走的手。两层账，缺一层都说不圆。',
      ],
      source: { type: 'reading', ref: '综合 R3-01～R3-09。' },
      unlock: { type: 'stage', stageKey: 'cause' },
      order: 100,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
  ],
  human: [
    {
      id: 'human:l3:h301',
      book: 'human', level: 3, chapter: '火塘与山寨',
      category: 'custom', title: '火塘边的古',
      body: [
        '韦阿公坐在火塘边，说后生，坐。你们看石头，我看的是石头缝里那点土。他小时候坡上有树，石头缝里的土是黑的；后来人多了，砍的砍、种的种，土就留不住了。他说这些时不急，像在唱一段很长的古。',
      ],
      source: { type: 'interview', npcId: 'elder', text: '寨老韦阿公访谈。' },
      unlock: { type: 'clue', npcId: 'elder', topicId: 'forest' },
      order: 10,
      art: { icon: '/art/book/human/hb_hum_icon_papercut.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l3:h302',
      book: 'human', level: 3, chapter: '火塘与山寨',
      category: 'livelihood', title: '顺坡耕作的三十五年',
      body: [
        '龙支书说话稳，政策和方言夹着说。九〇年前后开的那块坡地，三十五年一直顺坡种玉米；梯田修不起，土埂矮得很，一场雨就冲沟。他最怕上面要数字、下面要吃饭——这坡地不种，村里人吃哪样？',
      ],
      source: { type: 'interview', npcId: 'chief', text: '村支书龙支书访谈；村部退耕台账。' },
      unlock: { type: 'clue', npcId: 'chief', topicId: 'livelihood' },
      order: 20,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l3:h303',
      book: 'human', level: 3, chapter: '火塘与山寨',
      category: 'livelihood', title: '柴垛与取柴路',
      body: [
        '以前烧柴，一户一年两吨多，全村一百八十多户。近处砍光了，取柴从一里地走到四里地。柴垛堆在房前屋后，看着是日子，背后是坡上少掉的灌木。阿公说，灌木砍了，根抓不住土，雨一来土就下山了。',
      ],
      source: { type: 'interview', npcId: 'elder', text: '韦阿公访谈；入户薪柴调查。' },
      unlock: { type: 'clue', npcId: 'elder', topicId: 'fuel' },
      order: 30,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l3:h304',
      book: 'human', level: 3, chapter: '火塘与山寨',
      category: 'livelihood', title: '羊道与封育',
      body: [
        '阿岩赶着羊，说别挡路，羊要过去。坡上常年七八只一公顷，草一冒头就被啃；羊爱啃幼树，封育区的苗也钻进去吃。他不愿被说「羊太多」，可也承认，封育区里偷偷啃两口，是没办法。羊要吃饭，坡也要喘气，两边都难。',
      ],
      source: { type: 'interview', npcId: 'goatherd', text: '放羊人阿岩访谈。' },
      unlock: { type: 'clue', npcId: 'goatherd', topicId: 'grazing' },
      order: 40,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
  ],
};
