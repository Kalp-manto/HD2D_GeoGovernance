/** 手册条目的分类、页面块与解锁规则常量。 */

export const BOOKS = {
  field: {
    id: 'field', name: '研究手册', short: '研究',
    cover: '/art/book/nature/hb_nat_cover.png',
    frame: '/art/book/nature/hb_nat_page_base.png',
    paper: '/art/book/nature/hb_nat_paper_tile.png',
    spine: '/art/book/nature/hb_nat_spine.png',
    mark: '/art/book/nature/hb_nat_tab_field.png',
    flip: '/art/book/nature/hb_nat_turn_sheet.png',
    illu: '/art/book/nature/hb_nat_ill_profile.png',
    tabWork: '/art/book/nature/hb_nat_tab_field.png',
    tabRead: '/art/book/nature/hb_nat_tab_read.png',
  },
  human: {
    id: 'human', name: '人文手账', short: '手账',
    cover: '/art/book/human/hb_hum_cover.png',
    frame: '/art/book/human/hb_hum_page_base.png',
    paper: '/art/book/human/hb_hum_paper_tile.png',
    spine: '/art/book/human/hb_hum_spine.png',
    mark: '/art/book/human/hb_hum_tab_scene.png',
    flip: '/art/book/human/hb_hum_turn_sheet.png',
    illu: '/art/book/human/hb_hum_ill_courtyard.png',
    tabScene: '/art/book/human/hb_hum_tab_scene.png',
    tabLife: '/art/book/human/hb_hum_tab_life.png',
  },
};

export const CATEGORIES = {
  climate: { name: '气候', icon: '/art/book/nature/hb_nat_icon_compass.png' },
  landform: { name: '地貌', icon: '/art/book/nature/hb_nat_icon_core.png' },
  soil: { name: '土壤', icon: '/art/book/nature/hb_nat_icon_core.png' },
  water: { name: '水文', icon: '/art/book/nature/hb_nat_icon_compass.png' },
  vegetation: { name: '植被', icon: '/art/book/human/hb_hum_icon_flower.png' },
  livelihood: { name: '生计', icon: '/art/book/human/hb_hum_icon_bowl.png' },
  custom: { name: '习俗', icon: '/art/book/human/hb_hum_icon_papercut.png' },
  craft: { name: '技艺', icon: '/art/book/human/hb_hum_icon_kouxian.png' },
};

/** 置信档位由低到高，用于 minTier 比较。 */
export const TIER_RANK = { bad: 1, ok: 2, best: 3 };

export const BLOCK = {
  P: 'p', FACTS: 'facts', QUOTE: 'quote', SOURCE: 'source', LIST: 'list',
};

export function pageId(page) {
  return page?.id ?? null;
}
