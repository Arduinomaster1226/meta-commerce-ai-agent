import json
import os
import requests
from agents.ai_client import ask_json
from agents.config import META_PAGE_TOKEN, META_THREADS_TOKEN, POSTS_FILE, REPLIED_FILE


def _load_json(path: str, default):
    if not os.path.exists(path):
        return default
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _save_json(path: str, data) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def _reply_with_ai(comment_text: str, platform: str, cfg: dict) -> tuple[str | None, str]:
    prompt = (
        f"You manage customer engagement on {platform} for e-commerce store '{cfg.get('store_name')}'.\n"
        f"Comment: \"{comment_text}\"\n"
        f"Tone: {cfg.get('target_language', 'bilingual')}. Delivery: {cfg.get('delivery_policy')}.\n"
        "Classify intent ('buying_intent', 'price_question', 'compliment', 'spam') and write a short, natural, polite reply "
        "(1-2 sentences; invite buyers to Messenger/DM for fast order booking). Set reply='' if spam.\n"
        'Return strict JSON: {"intent": str, "reply": str}'
    )
    res = ask_json(prompt)
    if res and isinstance(res, dict):
        if res.get("intent") == "spam" or not res.get("reply"):
            return None, str(res.get("intent", "spam"))
        return str(res["reply"])[:280], str(res.get("intent", "general"))
    return "হ্যালো! আপনার আগ্রহের জন্য ধন্যবাদ — বিস্তারিত দাম ও অর্ডার করতে আমাদের ইনবক্স (Message) করুন!", "general"


def run_engagement_agent(cfg: dict, dry_run: bool = False) -> dict:
    """Monitor reactions & comments on published FB/IG/Threads posts and send humanized AI replies."""
    posts = _load_json(POSTS_FILE, {}).get("posts", [])
    replied = set(_load_json(REPLIED_FILE, []))
    summary = {"posts_checked": 0, "total_reactions": 0, "total_comments": 0, "replies_sent": 0, "intent_breakdown": {}}

    if dry_run or not posts:
        print("[EngagementAgent] DryRun / no live Meta posts yet — engagement metrics ready.")
        return summary

    for post in posts[-12:]:
        plat = post.get("platform")
        pid = post.get("id")
        if not pid or str(pid).startswith("dry_"):
            continue

        if plat == "facebook_page" and META_PAGE_TOKEN:
            summary["posts_checked"] += 1
            r = requests.get(
                f"https://graph.facebook.com/v21.0/{pid}",
                params={"fields": "reactions.summary(true),comments{id,message}", "access_token": META_PAGE_TOKEN},
                timeout=20,
            )
            if r.ok:
                data = r.json()
                summary["total_reactions"] += int((data.get("reactions") or {}).get("summary", {}).get("total_count", 0))
                for c in (data.get("comments") or {}).get("data", []):
                    summary["total_comments"] += 1
                    cid = c.get("id")
                    if cid in replied:
                        continue
                    reply_txt, intent = _reply_with_ai(c.get("message", ""), "Facebook", cfg)
                    summary["intent_breakdown"][intent] = summary["intent_breakdown"].get(intent, 0) + 1
                    if reply_txt:
                        requests.post(f"https://graph.facebook.com/v21.0/{cid}/comments", data={"message": reply_txt, "access_token": META_PAGE_TOKEN}, timeout=15)
                        summary["replies_sent"] += 1
                    replied.add(cid)

        elif plat == "instagram" and META_PAGE_TOKEN:
            summary["posts_checked"] += 1
            r = requests.get(
                f"https://graph.facebook.com/v21.0/{pid}",
                params={"fields": "like_count,comments_count,comments{id,text}", "access_token": META_PAGE_TOKEN},
                timeout=20,
            )
            if r.ok:
                data = r.json()
                summary["total_reactions"] += int(data.get("like_count", 0))
                for c in (data.get("comments") or {}).get("data", []):
                    summary["total_comments"] += 1
                    cid = c.get("id")
                    if cid in replied:
                        continue
                    reply_txt, intent = _reply_with_ai(c.get("text", ""), "Instagram", cfg)
                    summary["intent_breakdown"][intent] = summary["intent_breakdown"].get(intent, 0) + 1
                    if reply_txt:
                        requests.post(f"https://graph.facebook.com/v21.0/{cid}/replies", data={"message": reply_txt, "access_token": META_PAGE_TOKEN}, timeout=15)
                        summary["replies_sent"] += 1
                    replied.add(cid)

        elif plat == "threads" and META_THREADS_TOKEN:
            summary["posts_checked"] += 1
            r = requests.get(
                f"https://graph.threads.net/v1.0/{pid}/replies",
                params={"fields": "id,text", "access_token": META_THREADS_TOKEN},
                timeout=20,
            )
            if r.ok:
                for c in r.json().get("data", []):
                    summary["total_comments"] += 1
                    cid = c.get("id")
                    if cid in replied:
                        continue
                    reply_txt, intent = _reply_with_ai(c.get("text", ""), "Threads", cfg)
                    summary["intent_breakdown"][intent] = summary["intent_breakdown"].get(intent, 0) + 1
                    replied.add(cid)

    _save_json(REPLIED_FILE, sorted(replied))
    print(f"[EngagementAgent] Checked {summary['posts_checked']} posts | Reactions: {summary['total_reactions']} | Replies sent: {summary['replies_sent']}")
    return summary
