/** 22 位村民与虎子的声线、首次/重复/收束台词、小游戏三态。
 *
 *  文案来自《NPC 对话重写方案_六关版》，按关卡分组；话题正文仍在 interviewData.js，
 *  这里只补对话状态需要的句子，避免两处维护同一段数字。
 *  P0 修正项（第 5 关换水周期）已同步。
 */
export const NPC_VOICE = {
  desert: {
    herder: {
      voice: { archetype: 'herder', dialect: 'ningxia', verbosity: 2 },
      introFirst: ['来问沙子的？', '我们这儿的人不看沙丘高不高，先看羊还有没有草吃。'],
      introRepeat: ['又来了？羊还是那些羊，草还是那点草。', '你要问哪一段，坐下说。'],
      closing: '坐下喝口水。沙的事，明天再说。',
      topicRepeats: ['数上回不都给你了？你要真想再听，我就一句话：羊比草多。', '我小时候草能没过羊腿；后来井越打越深，草就矮了。旁的，你翻老影像去。'],
    },
    worker: {
      voice: { archetype: 'worker', dialect: 'ningxia', verbosity: 2, tics: ['咋算', '甭'] },
      introFirst: ['铁路不等报告。', '沙子今天清完，明天风一刮又回来，你说这账咋算？'],
      introRepeat: ['又来问沙？台账在墙上，数没变。'],
      closing: '铁路不等报告，我也不等。回见。',
      topicRepeats: ['两万方，三个月回淤。你要再细的，跟工区去量。', '三处取土坑还没复垦，风一灌就成风道。别的，我得上道了。'],
    },
    station: {
      voice: { archetype: 'researcher', dialect: 'ningxia', verbosity: 3, tics: ['当年'] },
      introFirst: ['先坐。', '治沙这事，最怕把话说满。你手上有什么数据？'],
      introRepeat: ['数据带来了？没带就先去测；带了，我们对着看。'],
      closing: '记录别写满，留一页给后来补。',
      topicRepeats: ['四轮。你要写进记录，年份去翻站里的档案，别记我的口述。', '水位我只能给回忆；静水位要下水位计。'],
    },
    elder: {
      voice: { archetype: 'elder', dialect: 'ningxia', verbosity: 3 },
      introFirst: ['坐下，喝口水。', '仪器能测沙，可测不出人心。你们要在这村里做事，先跟各家坐坐。'],
      introRepeat: ['你现在有空来帮忙了吗？', '簧片我搁在窗台上了，不急，你先把水喝完。'],
      closing: '坐吧，听一段再走。',
      topicRepeats: ['调子的事，上回说过了。你要听，等我把它接上。'],
      help: { branchId: 'kouxian', ask: '我这口弦缺了簧片，你要得空，帮我修一修？', prompt: '你现在有空来帮忙了吗？簧片就在窗台上。', busy: '别抢，跟着调子走。慢一点，没人催你。', done: '这段调子，带回去给你奶奶听听。', again: '还想再修一回？' },
    },
    noodle: {
      voice: { archetype: 'craftsman', dialect: 'ningxia', verbosity: 2 },
      introFirst: ['和面不着急。', '一碗面好不好，先看水，再看手。'],
      introRepeat: ['你现在有空来帮忙了吗？', '面盆在案上，水在缸里。'],
      closing: '吃完再走，碗放着。',
      topicRepeats: ['做法上回说过了；手上过一遍，比听十遍强。'],
      help: { branchId: 'noodle', ask: '你要得空，跟我把一碗蒿子面做出来？', prompt: '你现在有空来帮忙了吗？洗了手就来。', busy: '水一点点加。面光了，再醒。', done: '这碗面，能端给老人吃了。', again: '再下一锅？' },
    },
  },
  saline: {
    canal: {
      voice: { archetype: 'worker', dialect: 'hetao', verbosity: 2, tics: ['一方水'] },
      introFirst: ['问水？', '这渠里的水不是白来的，一方一方都记着账。'],
      introRepeat: ['水账上回给你了。你要再问，就一句：按亩收，没人省。'],
      closing: '看完渠，把闸门给我带上。',
      topicRepeats: ['七百八对四百二，账在渠首。', '按亩收，不计量；谁也不省。'],
    },
    farmer: {
      voice: { archetype: 'farmer', dialect: 'hetao', verbosity: 2 },
      introFirst: ['你们又来测土？', '这田白得发亮，种啥都出不好，你们给想想办法。'],
      introRepeat: ['你们上回量的那些，我也看不懂；我就知道这田还在白。'],
      closing: '进屋喝口水？不喝就忙你们的。',
      topicRepeats: ['两年没清，两处填了；挖开看嘛。', '村东低洼先白；埂坡盐霜最厚。'],
    },
    wellman: {
      voice: { archetype: 'worker', dialect: 'hetao', verbosity: 3, tics: ['我早就说过'] },
      introFirst: ['看井？', '这井的水一年比一年难抽，我早就说过。'],
      introRepeat: ['我早就说过，井越打越多，水越抽越浅。'],
      closing: '要看水位就下尺子，别光听我说。',
      topicRepeats: ['井绳短了；表是估的，自己下尺子。', '井越打越多，水越抽越浅。'],
    },
    dough: {
      voice: { archetype: 'craftsman', dialect: 'hetao', verbosity: 2 },
      introFirst: ['捏面不照着画。', '手怎么走，面就怎么长。'],
      introRepeat: ['你现在有空来帮忙了吗？', '面在盆里醒着，坐下先看手。'],
      closing: '下回过节，再来捏一个。',
      topicRepeats: ['先身子，再头，最后点睛。上回说过了。'],
      help: { branchId: 'clay', ask: '坐下，帮我捏一件面塑？', prompt: '你现在有空来帮忙了吗？面在盆里醒着。', busy: '先捏身子，再安头，最后点睛。急不得。', done: '放这儿吧，一进门就看得见。', again: '再捏一个？' },
    },
    sunflower: {
      voice: { archetype: 'farmer', dialect: 'hetao', verbosity: 2 },
      introFirst: ['来看葵花？', '这地种麦不行，种葵花行，不丢人。'],
      introRepeat: ['你现在有空来帮忙了吗？', '葵花熟到低头了。'],
      closing: '装一袋瓜子走，给家里人嗑。',
      topicRepeats: ['左手拢盘，右手贴地斜割；上回说过了。'],
      help: { branchId: 'sunflower', ask: '要得空，下地帮我收一垄葵花？', prompt: '你现在有空来帮忙了吗？下地，跟我比一场。', busy: '左手拢住花盘，镰刀贴地斜着下。', done: '行啊，这手比我稳。', again: '再来一垄？' },
    },
  },
  karst: {
    chief: {
      voice: { archetype: 'official', dialect: 'qiannan', verbosity: 2, tics: ['坐嘛'] },
      introFirst: ['坐嘛。', '你们来问石头，我也想问：这坡地不种，村里人吃哪样？'],
      introRepeat: ['上回说的那些，你都记下了嘛。坡还是那道坡，人还是这些人。'],
      closing: '吃了饭再走嘛。',
      topicRepeats: ['九〇年开的，顺坡三十五年；账在村部。', '树是种了，没人管；封育内外影像一比就晓得。'],
    },
    elder: {
      voice: { archetype: 'elder', dialect: 'qiannan', verbosity: 3, tics: ['后生'] },
      introFirst: ['后生，坐火塘边。', '你们看石头，我看的是石头缝里那点土。'],
      introRepeat: ['后生，火塘边坐。上回的话，你记在本子上了没有？'],
      closing: '山里雨多，路滑，慢些走。',
      topicRepeats: ['一户两吨多，一百八十多户；近山砍光了。', '我小时候坡上有树，石缝土是黑的。'],
    },
    goatherd: {
      voice: { archetype: 'herder', dialect: 'qiannan', verbosity: 1, tics: ['让让'] },
      introFirst: ['别挡路，羊要过去。', '你们问石头？羊又不吃石头。'],
      introRepeat: ['羊还是要过去。上回不说了嘛，草一冒头就啃。'],
      closing: '让让，羊要走。',
      topicRepeats: ['七八只一公顷；草一冒头就啃。', '坡陡雨大，土一冲就下河；挖三个剖面取平均。'],
    },
  },
  river: {
    agri: {
      voice: { archetype: 'researcher', dialect: 'xiangjiang', verbosity: 3, tics: ['数据说话'] },
      introFirst: ['你们测水？', '水里的账，得从田里算起。'],
      introRepeat: ['数据上回给你了。要再问，就一句：肥跟着雨走。'],
      closing: '采完样，把瓶子标签写清楚。',
      topicRepeats: ['二十八公斤，六到八月；退水口总磷最灵。', '追肥撞汛期；第一场大雨最狠。'],
    },
    cadre: {
      voice: { archetype: 'official', dialect: 'xiangjiang', verbosity: 2, tics: ['正在推进'] },
      introFirst: ['欢迎来指导。', '我们镇上的污水治理，一直在推进。'],
      introRepeat: ['上回说的进度，还是那个进度。'],
      closing: '留下来吃个便饭？',
      topicRepeats: ['两万一千人，一千四百吨；厂试运行过三个月。', '管网盖一半，雨污没分流；上游对照干净。'],
    },
    fisher: {
      voice: { archetype: 'elder', dialect: 'xiangjiang', verbosity: 3, tics: ['我看了六十年'] },
      introFirst: ['这条河啊，我看了六十年。', '以前水清得能照见人，现在夏天发绿。'],
      introRepeat: ['河还是这条河。上回说的，你记下了就好。'],
      closing: '坐渡口歇歇，看水。',
      topicRepeats: ['上游建厂后变差；夏天发绿、鱼浮头。', '厂有些年头；底泥里存着旧账。'],
    },
  },
  lake: {
    gate: {
      voice: { archetype: 'worker', dialect: 'chaohu', verbosity: 3, tics: ['账'] },
      introFirst: ['问湖？', '湖的病，一半在岸上，一半在这道闸。'],
      introRepeat: ['闸还是这个闸。上回的账，你记下了？'],
      closing: '闸门别乱动，看看就走。',
      topicRepeats: ['四亿二，九十六天；流量要实测。', '汛期防洪、平时保水位；换水四年左右。'],
    },
    villager: {
      voice: { archetype: 'farmer', dialect: 'chaohu', verbosity: 2 },
      introFirst: ['你们是来查水的？', '湖边这股洗涤剂味，你们闻不到？'],
      introRepeat: ['上回不都说了嘛，管网还没到我家门口。'],
      closing: '进来喝口水？',
      topicRepeats: ['一万二千人，四成五；村口水泥管还在排。', '老村巷窄，新居散；钱只够一半。'],
    },
    fishfarmer: {
      voice: { archetype: 'fisher', dialect: 'chaohu', verbosity: 2, tics: ['鱼也要吃饭'] },
      introFirst: ['看塘？', '我这鱼养得好好的，别一来就说我污染。'],
      introRepeat: ['鱼还要吃饭。上回的数，你记着就行。'],
      closing: '带两条鱼走？',
      topicRepeats: ['一亩一吨一；尾水排湖汊。', '一天三百二十吨；第二天原地又聚。'],
    },
  },
  sea: {
    aqua: {
      voice: { archetype: 'fisher', dialect: 'beibuwan', verbosity: 2 },
      introFirst: ['来查赤潮？', '你们别光盯着筏架，河口也在送货。'],
      introRepeat: ['上回的数都给你了。你要再问，就一句：饵投下去，总有一半留在海里。'],
      closing: '出海小心涌浪。',
      topicRepeats: ['三万多亩，一万四千吨；筏区氨氮三倍。', '关停两次，提前收网；看在线藻密度。'],
    },
    env: {
      voice: { archetype: 'official', dialect: 'beibuwan', verbosity: 2, tics: ['雨季有溢流'] },
      introFirst: ['你们来得好。', '赤潮这事，陆上和海里都有账。'],
      introRepeat: ['处理率还是六成二。雨季一来，还是溢。'],
      closing: '排口那边路不好走，穿双胶鞋。',
      topicRepeats: ['六成二；雨季溢流；排口 COD 四十六。', '老镇区合流；雨一大就混着排。'],
    },
    agri: {
      voice: { archetype: 'farmer', dialect: 'beibuwan', verbosity: 2, tics: ['种地的不容易'] },
      introFirst: ['问河口？', '大河把上游的肥一路送到海里，拦都拦不住。'],
      introRepeat: ['种地的不容易。上回说了，肥一下雨就走。'],
      closing: '落雨前，把沟看一遍。',
      topicRepeats: ['二十四公斤；第一场大雨最狠；河口是总闸门。', '平时四十多，汛期一百八；用测流仪量。'],
    },
  }
};
