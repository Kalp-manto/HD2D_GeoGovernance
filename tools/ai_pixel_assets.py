"""把 AI 生成的角色/动物原图规范化为项目可用的像素资产。

流程：品红背景分割 -> 去除孤立水印/杂点 -> 边缘去污染 -> 裁剪 ->
      最近邻缩放/调色板收敛 -> 输出场景精灵与对话半身立绘。

用法示例：
  python tools/ai_pixel_assets.py process tools/ai_src/huzi_full.jpg huzi \
      --sprite crew_stand --portrait portrait_huzi --kind humanoid

注意：本脚本只做确定性后处理，不负责生成图片。
"""
from __future__ import annotations

import argparse
import os

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SPRITE_DIR = os.path.join(ROOT, 'public', 'art', 'sprite')
PORTRAIT_DIR = os.path.join(ROOT, 'public', 'art', 'portrait')
FULLBODY_DIR = os.path.join(ROOT, 'public', 'art', 'portrait_full')


def _pink_mask(rgb: np.ndarray) -> np.ndarray:
    """识别高饱和品红/玫红背景；对 JPEG 色差留足范围（向量化 HSV）。"""
    arr = rgb.astype(np.float32) / 255.0
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    mx = arr.max(axis=2)
    mn = arr.min(axis=2)
    d = mx - mn
    h = np.zeros_like(mx)
    nz = d > 1e-6
    is_r = nz & (mx == r)
    is_g = nz & (mx == g) & ~is_r
    is_b = nz & ~is_r & ~is_g
    h[is_r] = ((g[is_r] - b[is_r]) / d[is_r]) % 6.0
    h[is_g] = (b[is_g] - r[is_g]) / d[is_g] + 2.0
    h[is_b] = (r[is_b] - g[is_b]) / d[is_b] + 4.0
    h /= 6.0
    s = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0.0)
    # 背景通常是高亮品红/玫红；亮度下限和通道比例用于排除深红、棕褐衣料。
    return ((h > 0.78) & (h < 0.935) & (s > 0.42) & (mx > 0.42)
            & (b > g * 1.25) & (r > g * 1.8))


def remove_background(im: Image.Image, remove_interior: bool = False) -> Image.Image:
    rgb = np.asarray(im.convert('RGB'))
    pink = _pink_mask(rgb)
    h, w = pink.shape

    if remove_interior:
        # 人物手臂/道具可能围成封闭背景洞；高置信度阈值不会选中肤色和常见衣料。
        bg = pink
    else:
        # 动物耳朵/舌头可能带粉色，只删除与四边连通的背景。
        labels, n = ndimage.label(pink, structure=np.ones((3, 3), dtype=int))
        border_ids = set(labels[0, :]) | set(labels[-1, :]) | set(labels[:, 0]) | set(labels[:, -1])
        border_ids.discard(0)
        bg = np.isin(labels, list(border_ids)) if border_ids else pink

    alpha = np.where(bg, 0, 255).astype(np.uint8)

    # 去掉与主体不相连的小孤岛（平台水印、噪点）；保留最大主体及邻近大件道具
    fg = alpha > 0
    fl, fn = ndimage.label(fg, structure=np.ones((3, 3), dtype=int))
    if fn > 1:
        sizes = ndimage.sum(fg, fl, range(1, fn + 1))
        keep = np.zeros(fn + 1, dtype=bool)
        keep[0] = False
        main = int(np.argmax(sizes)) + 1
        keep[main] = True
        # 道具（手杖等）可能与身体断开，保留面积 >= 主体 3% 的块
        for idx, size in enumerate(sizes, start=1):
            if size >= max(64, sizes[main - 1] * 0.03):
                keep[idx] = True
        alpha = np.where(keep[fl], 255, 0).astype(np.uint8)

    # 用最近的不透明像素颜色填充透明边缘，避免缩放后出现品红描边
    fg = alpha > 0
    if fg.any() and (~fg).any():
        dist, (iy, ix) = ndimage.distance_transform_edt(~fg, return_indices=True)
        filled = rgb.copy()
        filled[~fg] = rgb[iy[~fg], ix[~fg]]
    else:
        filled = rgb

    out = np.dstack([filled, alpha])
    return Image.fromarray(out, 'RGBA')


def crop_alpha(im: Image.Image, pad: int = 4) -> Image.Image:
    bbox = im.getchannel('A').getbbox()
    if not bbox:
        raise RuntimeError('未找到主体（背景可能不是品红）')
    x0, y0, x1, y1 = bbox
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(im.width, x1 + pad)
    y1 = min(im.height, y1 + pad)
    return im.crop((x0, y0, x1, y1))


def quantize(im: Image.Image, colors: int = 28) -> Image.Image:
    """先缩小再收敛色板；alpha 二值化，保持硬边像素轮廓。"""
    alpha = im.getchannel('A')
    a = alpha.point(lambda v: 255 if v >= 110 else 0)
    rgb = Image.new('RGB', im.size, (26, 22, 20))
    rgb.paste(im.convert('RGB'), mask=a)
    q = rgb.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = q.convert('RGBA')
    out.putalpha(a)
    return out


def add_outline(im: Image.Image) -> Image.Image:
    """在已经缩小的像素图外补 1px 深褐描边，贴近现有 sprite 的剪影。"""
    alpha = im.getchannel('A')
    grown = alpha.filter(ImageFilter.MaxFilter(3))
    ink = Image.new('RGBA', im.size, (26, 22, 20, 255))
    ink.putalpha(grown)
    ink.alpha_composite(im)
    return ink


def fit_sprite(im: Image.Image, canvas: tuple[int, int], fill: float = 0.82) -> Image.Image:
    cw, ch = canvas
    bw, bh = im.size
    scale = min((cw * fill) / bw, (ch * fill) / bh)
    nw, nh = max(1, round(bw * scale)), max(1, round(bh * scale))
    small = im.resize((nw, nh), Image.Resampling.BOX)
    small = quantize(small, colors=18)
    small = add_outline(small)
    ow, oh = small.size
    out = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    out.alpha_composite(small, ((cw - ow) // 2, ch - oh - 1))
    return out


def fit_portrait(im: Image.Image, canvas=(128, 160)) -> Image.Image:
    """从全身图取头肩到胸口，统一成 128×160 半身立绘。"""
    bw, bh = im.size
    cw, ch = canvas
    target_ratio = cw / ch
    # 以头帽区域而非整张全身图（可能被长手杖/道具拉偏）确定水平中心。
    head_bbox = im.getchannel('A').crop((0, 0, bw, max(1, int(bh * 0.18)))).getbbox()
    cx = ((head_bbox[0] + head_bbox[2]) // 2) if head_bbox else bw // 2
    # 宽度留足帽檐；宽道具图按头宽收紧，避免立绘中人物过小。
    crop_w = int(bw * 0.82)
    if head_bbox:
        crop_w = min(crop_w, int((head_bbox[2] - head_bbox[0]) * 1.6))
    crop_h = int(crop_w / target_ratio)
    max_h = int(bh * 0.68)
    if crop_h > max_h:
        crop_h = max_h
        crop_w = int(crop_h * target_ratio)
    x0 = max(0, cx - crop_w // 2)
    x1 = min(bw, x0 + crop_w)
    x0 = max(0, x1 - crop_w)
    y0 = 0
    y1 = min(bh, y0 + crop_h)
    portrait = im.crop((x0, y0, x1, y1))
    portrait = portrait.resize((cw, ch), Image.Resampling.BOX)
    return quantize(portrait, colors=32)


def fit_fullbody(im: Image.Image, canvas=(160, 240)) -> Image.Image:
    """完整身体立绘：保留头、躯干、腿脚与道具，供对话层裁切上半身显示。"""
    cw, ch = canvas
    bw, bh = im.size
    scale = min((cw - 8) / bw, (ch - 8) / bh)
    nw, nh = max(1, round(bw * scale)), max(1, round(bh * scale))
    small = im.resize((nw, nh), Image.Resampling.BOX)
    small = quantize(small, colors=36)
    out = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    out.alpha_composite(small, ((cw - nw) // 2, ch - nh - 3))
    return out


def process(src: str, sprite_name: str, portrait_name: str | None,
            kind: str, canvas: tuple[int, int] | None, portrait_only: bool,
            fullbody: bool = False):
    im = Image.open(src)
    cut = crop_alpha(remove_background(im, remove_interior=kind == 'humanoid'), pad=6)
    os.makedirs(SPRITE_DIR, exist_ok=True)
    os.makedirs(PORTRAIT_DIR, exist_ok=True)

    if not portrait_only:
        if canvas is None:
            canvas = (34, 42) if kind == 'humanoid' else (38, 28)
        sp = fit_sprite(cut, canvas)
        sp_path = os.path.join(SPRITE_DIR, sprite_name + '.png')
        sp.save(sp_path)
        print('sprite', sp_path, sp.size)

    if portrait_name:
        pt = fit_portrait(cut)
        pt_path = os.path.join(PORTRAIT_DIR, portrait_name + '.png')
        pt.save(pt_path)
        print('portrait', pt_path, pt.size)
        if fullbody:
            os.makedirs(FULLBODY_DIR, exist_ok=True)
            fb = fit_fullbody(cut)
            fb_path = os.path.join(FULLBODY_DIR, portrait_name + '.png')
            fb.save(fb_path)
            print('fullbody', fb_path, fb.size)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('process')
    p.add_argument('src')
    p.add_argument('sprite')
    p.add_argument('--portrait')
    p.add_argument('--kind', choices=['humanoid', 'animal'], default='humanoid')
    p.add_argument('--canvas', help='WxH，例如 34x42')
    p.add_argument('--portrait-only', action='store_true')
    p.add_argument('--fullbody', action='store_true', help='同时输出完整身体到 public/art/portrait_full')
    args = ap.parse_args()
    canvas = None
    if args.canvas:
        canvas = tuple(int(x) for x in args.canvas.lower().split('x'))
    process(args.src, args.sprite, args.portrait, args.kind, canvas, args.portrait_only, args.fullbody)


if __name__ == '__main__':
    main()
