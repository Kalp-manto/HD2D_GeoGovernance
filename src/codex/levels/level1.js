/** 第 1 关手册条目：研究手册（field）与人文手账（human）。
 *
 *  正文来自《双手册文案_六关版》，只保留世界内叙述；P0 修正项的数值已同步。
 *  unlock 由 codex/index.js 求值，未解锁条目不生成页面。
 */
export default {
  field: [
    {
      id: 'field:l1:r101',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'climate', title: '风从西北来',
      body: [
        '路肩的风比空旷沙面硬。风蚀桥在路肩 2 m 高处连测三天，平均 8.4 m/s，阵风 11.2 m/s，风向 315°。治沙站的老记录里，一年八级以上的大风有 32 天，三月到五月最密。春天草还没返青，风先到了——这是一年里最容易被风把沙带走的窗口。',
      ],
      source: { type: 'reading', ref: '铁路路基 2 m 高处风速 8.4 m/s、阵风 11.2 m/s、主风向 315°；治沙站年均大风 32 天，集中在 3—5 月。' },
      unlock: { type: 'key', anyOf: ['wind'], minTier: 'ok' },
      order: 10,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r102',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'landform', title: '沙丘在走',
      body: [
        '两期影像叠在一起，丘脊线往东南挪了 4.2 m，一年。铁路北侧的积沙带也在往路基方向爬，一年 3.1 m。两个数一大一小，方向却一致：风从西北来，沙往东南去。沙丘不是站着不动的景，它是在走的。',
      ],
      source: { type: 'reading', ref: '沙丘脊线年均位移 4.2 m，方向东南；铁路北侧积沙带年均向路基推进 3.1 m。' },
      unlock: { type: 'key', anyOf: ['drift'], minTier: 'ok' },
      order: 20,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r103',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'soil', title: '一把沙的组成',
      body: [
        '迎风坡表层 0—5 cm，含水率 0.9%，抓一把从指缝里漏得干净。筛分后，0.25—0.10 mm 的细沙占 78%，颗粒磨得圆，分选得齐，坡面也没有生物结皮。这样的沙不是坡上石头风化剩的，是风一趟一趟搬来、在这里堆下的。',
      ],
      source: { type: 'reading', ref: '0—5 cm 含水率 0.9%；0.25—0.10 mm 细沙占 78%；分选好、磨圆度高；无生物结皮。' },
      unlock: { type: 'key', anyOf: ['grain'], minTier: 'ok' },
      order: 30,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r104',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'soil', title: '干沙底下的湿层',
      body: [
        '丘间洼地挖下去，0—1.8 m 是干沙，1.8 m 以下颜色变深，含水率 6.4%。再往上，0.5 m 处 0.7%，1.5 m 处 2.1%——水汽像被压在地下一条线上。湿沙层埋得越深，说明地下水位往下走的空间越大；固沙灌木的根，够不够得着这条线，是另一回事。',
      ],
      source: { type: 'reading', ref: '0—1.8 m 为干沙，1.8 m 以下含水率 6.4%；0.5 m 处 0.7%，1.5 m 处 2.1%。' },
      unlock: { type: 'key', anyOf: ['moisture'], minTier: 'ok' },
      order: 40,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r105',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'vegetation', title: '草场的盖度',
      body: [
        '牧道草场划了五个 1 m 样方，平均盖度 11%，可食牧草生物量 28 g/m²。影像反演把时间拉长：2015 年到 2024 年，盖度从 21% 降到 9%，掉得最快的三年，正好是羊只最多的三年。草矮了，不全是天旱；羊嘴和蹄子也在里面。',
      ],
      source: { type: 'reading', ref: '5 个 1 m 样方平均盖度 11%，可食牧草生物量 28 g/m²；2015—2024 年影像盖度由 21% 降到 9%。' },
      unlock: { type: 'key', anyOf: ['coverage'], minTier: 'ok' },
      order: 50,
      art: { icon: '/art/book/human/hb_hum_icon_flower.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r106',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'landform', title: '沙源有多厚',
      body: [
        '迎风坡剖面 0—6.8 m 全是松散细沙，底部见到老耕作层的残迹——沙是后来盖上去的。治沙站旁边的影像又显示，流动沙丘面积先减后增，近十年扩大了 1.3 km²。一边在治，一边在长；沙源没有真正被按住，一松手就回头。',
      ],
      source: { type: 'reading', ref: '剖面 0—6.8 m 全为松散细沙，底部见老耕作层残迹；1994—2024 年流动沙丘面积近十年扩大 1.3 km²。' },
      unlock: { type: 'key', anyOf: ['sand_source'], minTier: 'ok' },
      order: 60,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r107',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'livelihood', title: '载畜量的账',
      body: [
        '全村四万二千四百只羊，草场五万三千亩。折下来，一公顷十二只；按当地草场的底子，合理载畜量是五只。超了不止一倍。账是牧户自己报的，羊也是自己养的——可草场分到户，谁家不往多了养？这句比数字更难办。',
      ],
      source: { type: 'reading', ref: '全村 4.24 万只羊、草场 5.3 万亩，折合 12 只/hm²；当地合理载畜量 5 只/hm²。' },
      unlock: { type: 'clue', npcId: 'herder', topicId: 'stocking' },
      order: 70,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r108',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'water', title: '机井的水位',
      body: [
        '水位计放下去，静水位停在 18.6 m。2019 年的档案写的是 12.6 m，五年下了六米。泵房地面有一圈环状裂缝，出水管锈得发红。水管员说，2019 年以后新打了七眼井，灌溉面积扩了四成——井越多，水越深，这话不是反着说的。',
      ],
      source: { type: 'reading', ref: '静水位埋深 18.6 m；2019 年档案 12.6 m，五年下降 6 m；新打 7 眼井，灌溉面积扩大 40%。' },
      unlock: { type: 'key', anyOf: ['gw'], minTier: 'ok' },
      order: 80,
      art: { icon: '/art/book/nature/hb_nat_icon_compass.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r109',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'landform', title: '取土坑与风道',
      body: [
        '修路时取土的三处坑，没复垦。坑壁敞着，风一灌就顺着路基走成风道。你别光看路面，路肩底下的沙是一层一层堆的；挖开一铲，底下还夹着枕木屑。治沙的账里，工程留下的口子也要算一笔。',
      ],
      source: { type: 'reading', ref: '沿线 3 处取土场未复垦，路基两侧形成贯通风道；工区记录与现场踏看。' },
      unlock: { type: 'key', anyOf: ['disturb'], minTier: 'ok' },
      order: 90,
      art: { icon: '/art/book/nature/hb_nat_icon_core.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
    {
      id: 'field:l1:r110',
      book: 'field', level: 1, chapter: '风与沙',
      category: 'vegetation', title: '固沙灌木的成活率',
      body: [
        '2016 年栽的花棒、柠条，株行距 2×3 m，标准地里数下来，成活率 46%，平均株高 62 cm，只有同期正常值的一半多。根多集中在 60 cm 以上，够不着更深的湿沙。NDVI 反演的有效盖度 14%，和旁边的流动沙丘差不了多少。钱花了，沙没完全按住，问题多半出在水上。',
      ],
      source: { type: 'reading', ref: '2016 年栽植的花棒、柠条成活率 46%，平均株高 62 cm（同期正常值 110 cm）；NDVI 反演有效盖度 14%。' },
      unlock: { type: 'key', anyOf: ['survival'], minTier: 'ok' },
      order: 100,
      art: { icon: '/art/book/human/hb_hum_icon_flower.png', illu: '/art/book/nature/hb_nat_ill_profile.png' },
    },
  ],
  human: [
    {
      id: 'human:l1:h101',
      book: 'human', level: 1, chapter: '村里的声音',
      category: 'custom', title: '口弦与治沙的夜',
      body: [
        '老村长的口弦缺了一角簧片。他说年轻时治沙，夜里风大，帐篷外头呜呜响，人就靠这把口弦压住心里的慌。簧片断了些年，一直没顾上修。他说这话时，手指在弦上轻轻蹭，像在试一个很久没唱的调子。',
        '补记：簧片装回去那天，他起调，虎子跟着哼。调子不快，也不悲，像是把那些风大的夜，一句一句接回来了。',
      ],
      source: { type: 'interview', npcId: 'elder', text: '老村长访谈；口弦修复。' },
      unlock: { type: 'clue', npcId: 'elder', topicId: 'kouxian' },
      order: 10,
      art: { icon: '/art/book/human/hb_hum_icon_papercut.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l1:h102',
      book: 'human', level: 1, chapter: '村里的声音',
      category: 'craft', title: '一碗蒿子面的分寸',
      body: [
        '蒿子粉要掺得匀，水要一点点加，面才不散；醒面要等，擀面要匀，切面要稳。手艺人说，急一步，面就断。她不肯说「少许」「适量」，只说「看面」，手一按就知道。',
        '一锅水、一把面、一撮蒿籽粉，是从沙地边上凑出来的一顿饭。面端上桌，先给帮过忙的人。',
      ],
      source: { type: 'interview', npcId: 'noodle', text: '面食手艺人访谈；蒿子面做法（面粉、沙蒿籽粉、黄河水、盐）。' },
      unlock: { type: 'clue', npcId: 'noodle', topicId: 'noodle' },
      order: 20,
      art: { icon: '/art/book/human/hb_hum_icon_kouxian.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l1:h103',
      book: 'human', level: 1, chapter: '村里的声音',
      category: 'livelihood', title: '羊只、草场与分户',
      body: [
        '老马说，他小时候草能没过羊腿，冬天还能打草。后来羊一年比一年多，井越打越深，草一年比一年矮。草场分到户，谁家不往多了养？他也知道多了，可眼前的草和账，比远处的道理实在。',
      ],
      source: { type: 'interview', npcId: 'herder', text: '牧户老马访谈。' },
      unlock: { type: 'clue', npcId: 'herder', topicId: 'history' },
      order: 30,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l1:h104',
      book: 'human', level: 1, chapter: '村里的声音',
      category: 'livelihood', title: '铁路清沙的班',
      body: [
        '老周在铁路上巡道，说话短，爱拍桌子。他说沙子今天清完，明天风一刮又回来；台账上一年两万方，清完三个月又回淤。2021 年沙害断道四次，半夜扛着锹上去清。铁路不等报告——这是他常说的一句。',
      ],
      source: { type: 'interview', npcId: 'worker', text: '巡道工老周访谈；铁路工区台账。' },
      unlock: { type: 'clue', npcId: 'worker', topicId: 'clearing' },
      order: 40,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
    {
      id: 'human:l1:h105',
      book: 'human', level: 1, chapter: '村里的声音',
      category: 'livelihood', title: '四轮治沙的账',
      body: [
        '陈工说，1958 年起大的治沙四轮。前两轮缺水、没人管，失败了；第三轮才靠草方格站住脚。可你一放松，沙又回来。他不轻易下结论，先问你测了什么。治沙站院里的气象观测场和三十年档案，比人的记性长。',
      ],
      source: { type: 'interview', npcId: 'station', text: '治沙站陈工访谈；站内档案与气象记录。' },
      unlock: { type: 'clue', npcId: 'station', topicId: 'history' },
      order: 50,
      art: { icon: '/art/book/human/hb_hum_icon_bowl.png', illu: '/art/book/human/hb_hum_ill_courtyard.png' },
    },
  ],
};
