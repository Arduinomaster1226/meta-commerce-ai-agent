import base64
import io
import os
import textwrap
import requests
from PIL import Image, ImageDraw, ImageFont
from agents.ai_client import ask_json
from agents.config import CREATIVES_DIR, IMGBB_API_KEY


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def _hex_to_rgb(hx: str, default: tuple[int, int, int]) -> tuple[int, int, int]:
    try:
        hx = hx.strip().lstrip("#")
        return tuple(int(hx[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]
    except Exception:
        return default


def _render_product_poster(product: dict, blueprint: dict, cfg: dict, out_path: str) -> str:
    """Create a 1080x1080 studio marketing poster preserving the authentic product image."""
    w, h = 1080, 1080
    bg_rgb = _hex_to_rgb(cfg.get("brand_primary_color", "#0F172A"), (15, 23, 42))
    acc_rgb = _hex_to_rgb(cfg.get("brand_accent_color", "#F97316"), (249, 115, 22))

    canvas = Image.new("RGB", (w, h), bg_rgb)
    draw = ImageDraw.Draw(canvas)

    # Subtle modern diagonal accent panel
    for y in range(h):
        ratio = y / h
        r = int(bg_rgb[0] * (1 - ratio * 0.35) + acc_rgb[0] * ratio * 0.15)
        g = int(bg_rgb[1] * (1 - ratio * 0.35) + acc_rgb[1] * ratio * 0.15)
        b = int(bg_rgb[2] * (1 - ratio * 0.35) + acc_rgb[2] * ratio * 0.15)
        draw.line([(0, y), (w, y)], fill=(max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b))))

    # Brand badge at top-left
    f_badge = _load_font(28, bold=True)
    f_title = _load_font(48, bold=True)
    f_sub = _load_font(28, bold=False)
    f_price = _load_font(54, bold=True)
    f_cta = _load_font(32, bold=True)

    brand_text = cfg.get("store_name", "BRAND STUDIO").upper()[:26]
    draw.rounded_rectangle([(60, 48), (480, 108)], radius=24, fill=acc_rgb)
    draw.text((86, 62), brand_text, font=f_badge, fill=(255, 255, 255))

    # Central white product showcase frame
    card_box = (90, 145, 990, 725)
    draw.rounded_rectangle(card_box, radius=32, fill=(248, 250, 252), outline=(226, 232, 240), width=4)

    img_loaded = False
    img_url = (product.get("image_url") or "").strip()
    if img_url:
        try:
            resp = requests.get(img_url, timeout=15)
            if resp.ok:
                pimg = Image.open(io.BytesIO(resp.content)).convert("RGBA")
                pimg.thumbnail((820, 520), Image.Resampling.LANCZOS)
                px = 540 - pimg.width // 2
                py = 435 - pimg.height // 2
                canvas.paste(pimg, (px, py), pimg if pimg.mode == "RGBA" else None)
                img_loaded = True
        except Exception as e:
            print(f"[CreativeStudio] Could not fetch product image ({e}); using clean product card.")

    if not img_loaded:
        draw.text((340, 405), "AUTHENTIC PRODUCT SHOWCASE", font=f_badge, fill=(100, 116, 139))

    # Discount ribbon if on sale
    reg = str(product.get("regular_price") or "").strip()
    price = str(product.get("price") or "").strip()
    cur = cfg.get("currency", "BDT")
    if reg and price and reg != price:
        draw.rounded_rectangle([(740, 165), (965, 228)], radius=18, fill=(225, 29, 72))
        draw.text((766, 180), "SPECIAL OFFER", font=_load_font(24, bold=True), fill=(255, 255, 255))

    # Product title & winning hook below showcase card
    y_cursor = 752
    for line in textwrap.wrap(product["name"], width=34)[:2]:
        draw.text((64, y_cursor), line, font=f_title, fill=(255, 255, 255))
        y_cursor += 56

    hook = str(blueprint.get("winning_hook") or cfg.get("brand_tagline", "Cash on Delivery Available")).strip()
    if len(hook) > 54:
        hook = hook[:51].rsplit(" ", 1)[0] + "..."
    draw.text((64, y_cursor + 6), hook, font=f_sub, fill=(203, 213, 225))

    # Price + CTA bar at bottom
    price_label = f"{price} {cur}" if price else "Check Inbox"
    draw.text((64, 945), price_label, font=f_price, fill=(250, 204, 21))
    if reg and reg != price:
        draw.text((64, 1012), f"Regular: {reg} {cur}", font=_load_font(24), fill=(148, 163, 184))

    draw.rounded_rectangle([(620, 945), (1016, 1022)], radius=24, fill=acc_rgb)
    draw.text((656, 966), "ORDER VIA INBOX  >", font=f_cta, fill=(255, 255, 255))

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    canvas.save(out_path, format="PNG", optimize=True)
    return out_path


def _upload_imgbb(image_path: str) -> str | None:
    if not IMGBB_API_KEY:
        return None
    try:
        with open(image_path, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("ascii")
        r = requests.post(
            "https://api.imgbb.com/1/upload",
            data={"key": IMGBB_API_KEY, "image": b64},
            timeout=25,
        )
        if r.ok:
            return r.json()["data"]["url"]
    except Exception as e:
        print(f"[CreativeStudio] ImgBB upload warning: {e}")
    return None


def run_creative_studio_agent(product: dict, blueprint: dict, cfg: dict) -> dict:
    """Generate branded product poster + tailored FB, IG, Threads & Group Share copy."""
    os.makedirs(CREATIVES_DIR, exist_ok=True)
    poster_path = os.path.join(CREATIVES_DIR, f"product_{product['id']}_banner.png")
    _render_product_poster(product, blueprint, cfg, poster_path)

    hosted_url = _upload_imgbb(poster_path)
    if not hosted_url and os.environ.get("GITHUB_REPOSITORY"):
        repo = os.environ["GITHUB_REPOSITORY"]
        hosted_url = f"https://raw.githubusercontent.com/{repo}/main/state/creatives/product_{product['id']}_banner.png"
    if not hosted_url:
        hosted_url = product.get("image_url") or ""

    cur = cfg.get("currency", "BDT")
    prompt = (
        f"Write high-converting e-commerce social media posts in {cfg.get('target_language', 'bilingual')} "
        f"(natural Bangla + English mix if bilingual) for store '{cfg.get('store_name')}'.\n"
        f"Product: {product['name']} | Price: {product.get('price')} {cur} | Delivery: {cfg.get('delivery_policy')}\n"
        f"Research Hook: {blueprint.get('winning_hook')}\nBuying Triggers: {blueprint.get('buying_triggers')}\n\n"
        "Create 4 distinct platform-ready copies with clear Inbox/DM order CTAs:\n"
        "1. facebook_caption (engaging bullets + price + Inbox CTA + hashtags)\n"
        "2. instagram_caption (aesthetic lifestyle hook + bullets + 10 hashtags)\n"
        "3. threads_post (conversational short hook under 420 chars)\n"
        "4. group_share_pack (helpful non-spammy community post + recommended groups)\n"
        'Return strict JSON: {"facebook_caption": str, "instagram_caption": str, "threads_post": str, "group_share_pack": str}'
    )
    copy_data = ask_json(prompt) or {
        "facebook_caption": (
            f"🔥 {product['name']} — এখন স্পেশাল অফারে!\n\n"
            f"✨ {product.get('short_description', '')}\n"
            f"💰 অফার মূল্য: মাত্র {product.get('price')} {cur}\n"
            f"🚚 {cfg.get('delivery_policy')}\n\n"
            f"📩 অর্ডার করতে এখনই ইনবক্স (Message) করুন অথবা কমেন্টে 'Order' লিখুন!\n"
            f"#OnlineShopping #Deals #Ecommerce #CashOnDelivery"
        ),
        "instagram_caption": (
            f"{blueprint.get('winning_hook', product['name'])} ✨\n"
            f"Price: {product.get('price')} {cur} | DM us to order!\n"
            f"#ShopNow #TrendingDeals #QualityProducts #OnlineStore"
        ),
        "threads_post": (
            f"Looking for {product['name']} without overpriced middlemen? "
            f"Grab yours today for {product.get('price')} {cur} with Cash on Delivery! Drop a comment or DM us."
        ),
        "group_share_pack": (
            f"আপনাদের জন্য সেরা প্রাইসে {product['name']} নিয়ে এলাম! মাত্র {product.get('price')} {cur}, "
            f"সারা দেশে ক্যাশ অন ডেলিভারি। বিস্তারিত জানতে ইনবক্স করুন।"
        ),
    }

    creative = {
        "product_id": product["id"],
        "product_name": product["name"],
        "poster_path": poster_path,
        "public_image_url": hosted_url,
        "recommended_groups": blueprint.get("recommended_group_niches", []),
        **copy_data,
    }
    print(f"[CreativeStudio] Created poster -> {poster_path}")
    return creative
