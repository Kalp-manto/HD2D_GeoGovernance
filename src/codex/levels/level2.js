/** 第 2 关手册条目：研究手册（field）与人文手账（human）。
 *
 *  正文来自《双手册文案_六关版》，只保留世界内叙述；P0 修正项的数值已同步。
 *  unlock 由 codex/index.js 求值，未解锁条目不生成页面。
 */
export default {
  field: [
    {
      id: 'field:l2:r201',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'soil', title: '表土的白',
      body: [
        '田块中心五点混合样，0—20 cm 含盐量 0.62%，是正常田块的三倍；盐分以硫酸盐—氯化物为主。地表一层白霜，脚踩有硬壳，麦苗出得稀。白是结果，盐从哪一层来，还得往下挖。',
      ],
      source: { type: 'reading', ref: '0—20 cm 含盐量 0.62%，为正常田块 3 倍；盐分以硫酸盐—氯化物为主。' },
      unlock: { type: 'key', anyOf: ['salt'], minTier: 'ok' },
      order: 10,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l2:r202',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'soil', title: '土体里的黏土夹层',
      body: [
        '剖面 0—1.4 m 是壤土，1.4 m 以下出现黏土夹层，透水性骤降。上面的水往下走，走到这里就慢了；下面的水带着盐往上走，也在这里被托了一把。盐在表层富集，不全是天旱，是土层里有一层「托底」。',
      ],
      source: { type: 'reading', ref: '0—1.4 m 为壤土，1.4 m 以下出现黏土夹层，透水性骤降。' },
      unlock: { type: 'key', anyOf: ['texture'], minTier: 'ok' },
      order: 20,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l2:r203',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'soil', title: '母质不咸',
      body: [
        '田埂挖到 2 m，见砂层。母质含盐量 0.18%，属低盐母质，本身不足以形成现在这片盐斑。盐不是从娘胎里带来的，是后天随水搬上来的——这一条，把「原生盐渍」和「次生盐碱化」分开了。',
      ],
      source: { type: 'reading', ref: '母质含盐量 0.18%，属低盐母质，不足以形成现在的盐斑。' },
      unlock: { type: 'key', anyOf: ['parent'], minTier: 'ok' },
      order: 30,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l2:r204',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'soil', title: '埂坡的盐结皮',
      body: [
        '田埂高出田面 30 cm，埂坡上的盐霜最厚。结皮 1—2 cm，含盐量 1.35%，掰开土块能看见白色盐晶。蒸发最凶的地方，盐也聚得最凶；田埂像一条被太阳反复舔过的边。',
      ],
      source: { type: 'reading', ref: '结皮厚 1—2 cm，含盐量 1.35%，明显高于田面。' },
      unlock: { type: 'key', anyOf: ['salt'], minTier: 'ok' },
      order: 40,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l2:r205',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'water', title: '排水沟的深浅',
      body: [
        '南北向的土沟，沟深只剩 0.8 m，沟底有水，流得慢，沟壁长满碱蓬。往下游走三公里，沟被农田挤占，断了头。村里人说，两年没清淤，两处被填平种了地；年轻人都出去打工，谁愿意出工清沟？沟不通，盐就没有出路。',
      ],
      source: { type: 'reading', ref: '沟深仅 0.8 m，沟内水位距沟底 0.15 m；下游 3 km 处被农田挤占断头；2 处被填平种地。' },
      unlock: { type: 'key', anyOf: ['drain'], minTier: 'ok' },
      order: 50,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l2:r206',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'water', title: '地下水位的临界',
      body: [
        '机井实测静水位埋深 1.2 m，近十年在 1.0—1.5 m 之间波动，雨季更浅。沟边观测井是 1.1 m。当地把 1.8 m 作为临界深度——水位浅过这条线，毛管水就能把盐带到地表。现在的埋深，离这条线还有一段「危险的距离」。',
      ],
      source: { type: 'reading', ref: '机井静水位 1.2 m，近十年 1.0—1.5 m；沟边观测井 1.1 m；当地临界深度 1.8 m。' },
      unlock: { type: 'key', anyOf: ['gw'], minTier: 'ok' },
      order: 60,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l2:r207',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'water', title: '亩均七百八十方',
      body: [
        '渠首台账：亩均引水 780 m³，比定额 420 m³ 高出近一倍。大水漫灌把地下水位抬起来，这是次生盐碱化最直接的人为原因，也是账本上最清楚的一笔。',
      ],
      source: { type: 'reading', ref: '亩均引水 780 m³，定额 420 m³；仍按亩收费、不计量到户。' },
      unlock: { type: 'clue', npcId: 'canal', topicId: 'quota' },
      order: 70,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l2:r208',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'water', title: '渠道渗漏',
      body: [
        '渠首和渠尾各测一次流量，输水损失约 28%，土渠未衬砌段渗漏最严重。渗下去的水没有白流，它进了地下，把水位往上托。渠系越往下游，水越少，盐越重——一条渠，养了上游，也把盐推给了下游。',
      ],
      source: { type: 'reading', ref: '输水损失约 28%，土渠未衬砌段渗漏最严重。' },
      unlock: { type: 'key', anyOf: ['leak'], minTier: 'ok' },
      order: 80,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l2:r209',
      book: 'field', level: 2, chapter: '白与盐',
      category: 'landform', title: '盐斑在扩大',
      body: [
        '两期影像叠起来，明显盐斑的面积占比从 11% 扩到 23%，扩大区集中在地势低洼处。低洼、排水不畅、水位浅，三个条件叠在一起，盐斑就一年比一年白。田婶说，先是村东低洼地先白，后来中间这块最白——影像和她的记忆对得上。',
      ],
      source: { type: 'reading', ref: '明显盐斑面积占比由 11% 扩大到 23%，扩大区集中在地势低洼处；村东低洼地最先发白。' },
      unlock: { type: 'key', anyOf: ['evap'], minTier: 'ok' },
      order: 90,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
  ],
  human: [
    {
      id: 'human:l2:h201',
      book: 'human', level: 2, chapter: '渠边的日子',
      category: 'craft', title: '面塑小像',
      body: [
        '面塑婆婆捏面不照图纸。先捏身子，再安头，最后点睛；急不得。她说雁是村里常捏的样，翅膀要张开，才像要飞。可这一回她让人自己捏，捏成什么样都算你的。蒸好后，小像摆在胡奶奶家的窗台上，一进门就看得见。',
      ],
      source: { type: 'interview', npcId: 'dough', text: '面塑婆婆访谈；面塑小像（现版本回执名；「面塑雁」是婆婆常捏的样式，不是回执名）。' },
      unlock: { type: 'clue', npcId: 'dough', topicId: 'dough' },
      order: 10,
      art: { icon: '/art/book/human/hb_hum_icon_kouxian.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l2:h202',
      book: 'human', level: 2, chapter: '渠边的日子',
      category: 'livelihood', title: '收葵花的手上分寸',
      body: [
        '左手先拢住花盘，右手镰刀贴地、斜着下，别直着砍。盘低了容易带土，盘高了割不断秆。种植户说，收得快不快，看的是要领，不是蛮力。虎子在另一头，镰刀往肩上一搭：「行啊，这手比我稳。」',
      ],
      source: { type: 'interview', npcId: 'sunflower', text: '葵花种植户访谈；收葵花要领。' },
      unlock: { type: 'clue', npcId: 'sunflower', topicId: 'sunflower' },
      order: 20,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l2:h203',
      book: 'human', level: 2, chapter: '渠边的日子',
      category: 'livelihood', title: '按亩收费的水账',
      body: [
        '王师傅管渠首，开口就是「一方水」。台账上亩均七百八十方，定额四百二；水费按亩收，不计量到户。他说，这么些年，大水漫灌把地下水位抬上来了；可你要让谁家少浇，谁家都不干——水是我花钱引的，凭什么不让我浇？',
      ],
      source: { type: 'interview', npcId: 'canal', text: '渠首管理员王师傅访谈；渠首台账。' },
      unlock: { type: 'clue', npcId: 'canal', topicId: 'fee' },
      order: 30,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l2:h204',
      book: 'human', level: 2, chapter: '渠边的日子',
      category: 'livelihood', title: '排水沟里的工',
      body: [
        '田婶种了一辈子地，说话直。她说排水沟两年没清淤，两处被填平种上了地；年轻人都出去打工，谁愿意出工清沟？沟有多深、里头有没有水，挖开看嘛。她不信「专家」一句话，只信自己田里的白。',
      ],
      source: { type: 'interview', npcId: 'farmer', text: '农户田婶访谈；排水沟现状。' },
      unlock: { type: 'clue', npcId: 'farmer', topicId: 'ditch' },
      order: 40,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l2:h205',
      book: 'human', level: 2, chapter: '渠边的日子',
      category: 'livelihood', title: '三季水怎么分',
      body: [
        '上游多引一勺，下游就少一勺；闸门开大，盐随水走，下游又接到更多咸水。三季水放完，三片田的账摆在一起：上游稳住了，下游还咸，这方案就不算成。配水不是算一道题——你多引的那一勺，总得有人少用。',
      ],
      source: { type: 'reading', ref: '渠系配水记录；王师傅、田婶的口述。' },
      unlock: { type: 'clue', npcId: 'farmer', topicId: 'salt' },
      order: 50,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
  ],
};
