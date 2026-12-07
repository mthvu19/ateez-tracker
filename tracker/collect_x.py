"""X API v2 (tra phi theo so bai doc). Chi doc timeline cua cac tai khoan trong config.
Bo reply. Bo retweet, tru tai khoan co `include_reposts` (repost cua official thuong la fan event,
collab voi brand...): khi do lay noi dung bai GOC (tac gia goc, anh, link toi bai goc)."""
import os

from .common import clip, iso, parse_iso

API = "https://api.x.com/2"


def _auth():
    tok = os.environ.get("X_BEARER_TOKEN", "").strip()
    if not tok:
        raise RuntimeError("Thieu X_BEARER_TOKEN")
    return {"Authorization": f"Bearer {tok}"}


def resolve_users(http, usernames, cache, log=print):
    """User lookup ton phi -> luu id vao state de chi tra 1 lan."""
    missing = [u for u in usernames if u.lower() not in cache]
    if missing:
        r = http.get(f"{API}/users/by", headers=_auth(), timeout=30,
                     params={"usernames": ",".join(missing)})
        r.raise_for_status()
        for u in r.json().get("data", []):
            cache[u["username"].lower()] = u["id"]
        log(f"[x] tra cuu id cho {len(missing)} tai khoan")
    return cache


def parse_timeline(js, acct):
    inc = js.get("includes") or {}
    media = {m["media_key"]: m for m in inc.get("media", [])}
    ref_tweets = {t["id"]: t for t in inc.get("tweets", [])}
    users = {u["id"]: u["username"] for u in inc.get("users", [])}
    out = []
    for t in js.get("data", []) or []:
        author, reposted = acct["username"], False
        if acct.get("search"):
            author = users.get(t.get("author_id"), "i")
        rt = next((r for r in t.get("referenced_tweets") or [] if r.get("type") == "retweeted"), None)
        if rt:
            if not acct.get("include_reposts") or rt["id"] not in ref_tweets:
                continue
            t = ref_tweets[rt["id"]]
            author, reposted = users.get(t.get("author_id"), "i"), True
        text = ((t.get("note_tweet") or {}).get("text")) or t.get("text", "")
        imgs = []
        for k in (t.get("attachments") or {}).get("media_keys", []):
            m = media.get(k) or {}
            u = m.get("url") or m.get("preview_image_url")
            if u:
                imgs.append(u)
        # bo cac link t.co o cuoi (link anh)
        clean = text
        for u in (t.get("entities") or {}).get("urls", []) or []:
            if u.get("media_key") or "/photo/" in (u.get("expanded_url") or "") or "/video/" in (u.get("expanded_url") or ""):
                clean = clean.replace(u.get("url", ""), "")
            elif u.get("url") and u.get("expanded_url"):
                clean = clean.replace(u["url"], u["expanded_url"])
        clean = clean.strip()
        first = clean.split("\n", 1)[0]
        out.append({
            "id": f"x:{t['id']}",
            "source": "x",
            "platform": "X",
            "account": "@" + author + (f" (repost by @{acct['username']})" if reposted else ""),
            "tier": acct.get("tier", "fan"),
            "url": f"https://x.com/{author}/status/{t['id']}",
            "title": clip(first, 140),
            "text": clip(clean, 2000),
            "images": imgs,
            "published": iso(parse_iso(t["created_at"])) if t.get("created_at") else None,
            "category_hint": acct.get("category"),
        })
    return out


def collect(cfg, http, state, log=print, about_group=None):
    xcfg = cfg["x"]
    accts = xcfg["accounts"]
    ids = resolve_users(http, [a["username"] for a in accts], state.setdefault("x_user_ids", {}), log)
    since = state.setdefault("x_since", {})
    out, read = [], 0
    for a in accts:
        uid = ids.get(a["username"].lower())
        if not uid:
            log(f"[x] khong tim thay @{a['username']}")
            continue
        params = {
            "max_results": max(5, xcfg["max_per_account"] if a["username"] in since else xcfg["first_run_max"]),
            "exclude": "replies" if a.get("include_reposts") else "retweets,replies",
            "tweet.fields": "created_at,entities,attachments,note_tweet,referenced_tweets,author_id",
            "expansions": "attachments.media_keys" + (",referenced_tweets.id,referenced_tweets.id.attachments.media_keys,referenced_tweets.id.author_id" if a.get("include_reposts") else ""),
            "user.fields": "username",
            "media.fields": "url,preview_image_url,type",
        }
        rinit = state.setdefault("x_repost_init", {})
        if a.get("include_reposts") and not rinit.get(a["username"]):
            # lan dau bat repost: lay lai 20 bai gan nhat (ke ca repost cu), khong dung since_id
            params["max_results"] = 20
            rinit[a["username"]] = True
        elif since.get(a["username"]):
            params["since_id"] = since[a["username"]]
        try:
            r = http.get(f"{API}/users/{uid}/tweets", headers=_auth(), params=params, timeout=30)
            if r.status_code == 402 or r.status_code == 429:
                log(f"[x] @{a['username']}: HTTP {r.status_code} (het credit / qua gioi han) -> dung")
                break
            r.raise_for_status()
            js = r.json()
        except Exception as e:  # noqa: BLE001
            log(f"[x] loi @{a['username']}: {e}")
            continue
        items = parse_timeline(js, a)
        read += len(items)
        if js.get("meta", {}).get("newest_id"):
            since[a["username"]] = js["meta"]["newest_id"]
        if a.get("only_ateez") and about_group:
            items = [i for i in items if about_group(i["text"])]
        log(f"[x] @{a['username']}: doc {len(js.get('data') or [])} bai, giu {len(items)}")
        out += items
    es = xcfg.get("event_search")
    if es:
        got, n = search_events(es, http, state, log)
        read += n
        out += got
    log(f"[x] tong so bai doc (tinh phi): {read} ~ ${read * 0.005:.2f}")
    state["x_reads_total"] = state.get("x_reads_total", 0) + read
    return out


def search_events(es, http, state, log=print):
    """Tim bai su kien fan (fansign / video call / meet&call) do cac ben ban album dang
    (hellolive, Makestar, Music Plant...), ke ca khi official khong repost.
    Recent search chi tra ve bai khop query -> chi tinh phi bai lien quan."""
    since = state.get("x_event_since")
    params = {
        "query": es["query"],
        "max_results": es.get("max_results", 10) if since else es.get("first_run_max", 50),
        "tweet.fields": "created_at,entities,attachments,note_tweet,author_id",
        "expansions": "attachments.media_keys,author_id",
        "user.fields": "username,verified,verified_type",
        "media.fields": "url,preview_image_url,type",
    }
    if since:
        params["since_id"] = since
    try:
        r = http.get(f"{API}/tweets/search/recent", headers=_auth(), params=params, timeout=30)
        if r.status_code in (402, 429):
            log(f"[x] event search: HTTP {r.status_code} -> bo qua")
            return [], 0
        r.raise_for_status()
        js = r.json()
    except Exception as e:  # noqa: BLE001
        log(f"[x] event search loi: {e}")
        return [], 0
    n = len(js.get("data") or [])
    if js.get("meta", {}).get("newest_id"):
        state["x_event_since"] = js["meta"]["newest_id"]
    users = {u["id"]: u for u in (js.get("includes") or {}).get("users", [])}
    skip = {a.lower() for a in es.get("exclude_authors", [])}
    keep = []
    for t in js.get("data") or []:
        u = users.get(t.get("author_id")) or {}
        if (u.get("username") or "").lower() in skip:
            continue
        allow = {a.lower() for a in es.get("allow_authors", [])}
        if allow and (u.get("username") or "").lower() not in allow:
            continue
        if es.get("verified_only") and not u.get("verified"):
            continue
        keep.append(t)
    items = parse_timeline({"data": keep, "includes": js.get("includes")},
                           {"username": "search", "search": True, "tier": "partner", "category": "event"})
    log(f"[x] event search: doc {n} bai, giu {len(items)}")
    return items, n
