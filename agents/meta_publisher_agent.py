import json
import os
import time
from datetime import datetime, timezone
import requests
from agents.config import (
    META_IG_ACCOUNT_ID,
    META_PAGE_ID,
    META_PAGE_TOKEN,
    META_THREADS_TOKEN,
    META_THREADS_USER_ID,
    POSTS_FILE,
)


def _load_posts() -> list[dict]:
    if not os.path.exists(POSTS_FILE):
        return []
    try:
        with open(POSTS_FILE, "r", encoding="utf-8") as f:
            return json.load(f).get("posts", [])
    except Exception:
        return []


def _save_posts(posts: list[dict]) -> None:
    os.makedirs(os.path.dirname(POSTS_FILE), exist_ok=True)
    with open(POSTS_FILE, "w", encoding="utf-8") as f:
        json.dump({"posts": posts[-100:]}, f, indent=2, ensure_ascii=False)


def _publish_facebook_page(poster_path: str, caption: str) -> dict | None:
    if not (META_PAGE_ID and META_PAGE_TOKEN):
        print("[MetaPublisher] Facebook Page skipped (META_PAGE_ID / META_PAGE_TOKEN not set).")
        return None
    with open(poster_path, "rb") as img:
        r = requests.post(
            f"https://graph.facebook.com/v21.0/{META_PAGE_ID}/photos",
            data={"caption": caption, "access_token": META_PAGE_TOKEN},
            files={"source": img},
            timeout=30,
        )
    if not r.ok:
        print(f"[MetaPublisher] Facebook publish error ({r.status_code}): {r.text[:250]}")
        return None
    data = r.json()
    post_id = data.get("post_id") or data.get("id")
    print(f"[MetaPublisher] Facebook Page LIVE: post_id={post_id}")
    return {"platform": "facebook_page", "id": post_id, "url": f"https://www.facebook.com/{post_id}"}


def _publish_instagram(image_url: str, caption: str) -> dict | None:
    if not (META_IG_ACCOUNT_ID and META_PAGE_TOKEN and image_url.startswith("https://")):
        print("[MetaPublisher] Instagram skipped (requires META_IG_ACCOUNT_ID, META_PAGE_TOKEN, and HTTPS image URL).")
        return None
    c_resp = requests.post(
        f"https://graph.facebook.com/v21.0/{META_IG_ACCOUNT_ID}/media",
        data={"image_url": image_url, "caption": caption, "access_token": META_PAGE_TOKEN},
        timeout=25,
    )
    if not c_resp.ok:
        print(f"[MetaPublisher] IG container error: {c_resp.text[:220]}")
        return None
    creation_id = c_resp.json().get("id")
    time.sleep(4)
    p_resp = requests.post(
        f"https://graph.facebook.com/v21.0/{META_IG_ACCOUNT_ID}/media_publish",
        data={"creation_id": creation_id, "access_token": META_PAGE_TOKEN},
        timeout=25,
    )
    if not p_resp.ok:
        print(f"[MetaPublisher] IG publish error: {p_resp.text[:220]}")
        return None
    media_id = p_resp.json().get("id")
    print(f"[MetaPublisher] Instagram Business LIVE: media_id={media_id}")
    return {"platform": "instagram", "id": media_id, "url": f"https://www.instagram.com/"}


def _publish_threads(image_url: str, text: str) -> dict | None:
    if not (META_THREADS_USER_ID and META_THREADS_TOKEN):
        print("[MetaPublisher] Threads skipped (META_THREADS_USER_ID / META_THREADS_TOKEN not set).")
        return None
    payload = {"media_type": "IMAGE" if image_url.startswith("https://") else "TEXT", "text": text[:490], "access_token": META_THREADS_TOKEN}
    if payload["media_type"] == "IMAGE":
        payload["image_url"] = image_url
    c_resp = requests.post(f"https://graph.threads.net/v1.0/{META_THREADS_USER_ID}/threads", data=payload, timeout=25)
    if not c_resp.ok:
        print(f"[MetaPublisher] Threads container error: {c_resp.text[:220]}")
        return None
    creation_id = c_resp.json().get("id")
    time.sleep(3)
    p_resp = requests.post(
        f"https://graph.threads.net/v1.0/{META_THREADS_USER_ID}/threads_publish",
        data={"creation_id": creation_id, "access_token": META_THREADS_TOKEN},
        timeout=25,
    )
    if not p_resp.ok:
        print(f"[MetaPublisher] Threads publish error: {p_resp.text[:220]}")
        return None
    tid = p_resp.json().get("id")
    print(f"[MetaPublisher] Threads LIVE: post_id={tid}")
    return {"platform": "threads", "id": tid, "url": "https://www.threads.net/"}


def run_meta_publisher_agent(creative: dict, cfg: dict, dry_run: bool = False) -> list[dict]:
    """Publish creative poster & captions across configured Meta platforms."""
    pub_cfg = cfg.get("publish_to", {})
    published = []

    if dry_run:
        print(f"[MetaPublisher] DryRun — would publish '{creative['product_name']}' to FB/IG/Threads.")
        return [
            {"platform": "facebook_page", "id": f"dry_fb_{creative['product_id']}", "status": "dry_run", "product_id": creative["product_id"]},
            {"platform": "instagram", "id": f"dry_ig_{creative['product_id']}", "status": "dry_run", "product_id": creative["product_id"]},
            {"platform": "threads", "id": f"dry_th_{creative['product_id']}", "status": "dry_run", "product_id": creative["product_id"]},
        ]

    if pub_cfg.get("facebook_page", True):
        res = _publish_facebook_page(creative["poster_path"], creative["facebook_caption"])
        if res:
            res.update({"product_id": creative["product_id"], "published_at": datetime.now(timezone.utc).isoformat()})
            published.append(res)

    if pub_cfg.get("instagram_business", True):
        res = _publish_instagram(creative.get("public_image_url", ""), creative["instagram_caption"])
        if res:
            res.update({"product_id": creative["product_id"], "published_at": datetime.now(timezone.utc).isoformat()})
            published.append(res)

    if pub_cfg.get("threads", True):
        res = _publish_threads(creative.get("public_image_url", ""), creative["threads_post"])
        if res:
            res.update({"product_id": creative["product_id"], "published_at": datetime.now(timezone.utc).isoformat()})
            published.append(res)

    if published:
        existing = _load_posts()
        existing.extend(published)
        _save_posts(existing)
    return published
