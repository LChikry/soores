"""Turn meta.json (real fetched metadata) + hand-picked classification into each service's db/dev-seed/R__dev_seed.sql."""
import json
import random
import re
import subprocess
import sys
import urllib.parse
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).parent
SERVER = Path(sys.argv[1])  # the server/ folder
random.seed(42)
NOW = datetime(2026, 11, 3, 12, 0, tzinfo=timezone.utc)
CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"


def ulid(at: datetime, rnd=random) -> str:
    ms = int(at.timestamp() * 1000)
    value = (ms << 80) | rnd.getrandbits(80)
    return "".join(CROCKFORD[(value >> (5 * i)) & 31] for i in reversed(range(26)))


def normalize(url: str) -> str:  # mirrors UrlNormalizer
    p = urllib.parse.urlsplit(url)
    host = p.hostname.lower().removeprefix("www.")
    path = p.path.rstrip("/")
    query = "&".join(q for q in p.query.split("&") if q and not q.lower().startswith("utm_"))
    return f"{p.scheme}://{host}{path}" + (f"?{query}" if query else "")


def text_array(values) -> str:
    return "'{" + ",".join('"' + v.replace('"', '\\"') + '"' for v in values).replace("'", "''") + "}'"


def jsonb(value) -> str:
    return "NULL" if value is None else sql(json.dumps(value, ensure_ascii=False)) + "::jsonb"


def sql(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, int):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


SUBJECTS = ["Computer Science", "Programming", "Web Development", "Mathematics", "Machine Learning",
            "Physics", "Software Architecture", "Databases", "Finance & Economics", "Learning Skills"]
USERS = [("amina.k", "Amina", "Kabbaj"), ("yassine.b", "Yassine", "Benali"), ("sara.n", "Sara", "Naciri"),
         ("karim.t", "Karim", "Tazi"), ("omar.h", "Omar", "Haddad")]
# Release 2: profile fields, and who is staff or banned (the role and status columns).
PROFILES = {
    "amina.k": ("Data scientist. I collect the best free ML material.", ["https://github.com/amina-k-example"]),
    "yassine.b": ("Maths teacher in Rabat.", ["https://www.linkedin.com/in/yassine-b-example"]),
    "sara.n": ("Front-end developer, accessibility nerd.", ["https://github.com/sara-n-example", "https://sara.example.com"]),
    "karim.t": ("Physics student.", []),
    "omar.h": (None, []),
}
STAFF = [("admin", "Adam", "Alaoui", "ADMINISTRATOR"), ("mod", "Mariam", "Moussaoui", "MODERATOR")]
BANNED = {"omar.h": "Spam links in comments"}
LANG = {"en": "01K0SEED0000000000000000EN", "fr": "01K0SEED0000000000000000FR",
        "ar": "01K0SEED0000000000000000AR", "es": "01K0SEED0000000000000000ES"}
TYPE = {"course": "01K0SEED0000000000000TYPE1", "article": "01K0SEED0000000000000TYPE2",
        "playlist": "01K0SEED0000000000000TYPE3", "podcast": "01K0SEED0000000000000TYPE4",
        "panel talk": "01K0SEED0000000000000TYPE5", "tutorial": "01K0SEED0000000000000TYPE6",
        "exercise": "01K0SEED0000000000000TYPE7"}

# url fragment -> (subject, type, entry, exit, purpose, minutes, provider, subtitles, title override)
C = {
    "rfscVS0vtbw": ("Programming", "course", "NEWCOMER", "BEGINNER", "BREADTH", 266, "freeCodeCamp", "en,es", None),
    "8hly31xKli0": ("Computer Science", "course", "BEGINNER", "INTERMEDIATE", "BREADTH_AND_DEPTH", 300, "freeCodeCamp", "en", None),
    "aircAruvnKk": ("Machine Learning", "tutorial", "NEWCOMER", "BEGINNER", "DEPTH", 19, "3Blue1Brown", "en,fr,ar,es", None),
    "kYB8IZa5AuE": ("Mathematics", "tutorial", "BEGINNER", "INTERMEDIATE", "DEPTH", 11, "3Blue1Brown", "en,fr,es", None),
    "fNk_zzaMoSs": ("Mathematics", "tutorial", "NEWCOMER", "BEGINNER", "DEPTH", 10, "3Blue1Brown", "en,fr,ar,es", None),
    "WUvTyaaNkzM": ("Mathematics", "tutorial", "NEWCOMER", "BEGINNER", "BREADTH", 17, "3Blue1Brown", "en,fr,es", None),
    "zjkBMFhNj_g": ("Machine Learning", "panel talk", "NEWCOMER", "BEGINNER", "BREADTH", 60, None, "en", None),
    "VMj-3S1tku0": ("Machine Learning", "tutorial", "BEGINNER", "INTERMEDIATE", "DEPTH", 145, None, "en", None),
    "kCc8FmEb1nY": ("Machine Learning", "tutorial", "INTERMEDIATE", "COMPETENT", "DEPTH", 116, None, "en", None),
    "PkZNo7MFNFg": ("Web Development", "course", "NEWCOMER", "BEGINNER", "BREADTH", 207, "freeCodeCamp", "en", None),
    "HXV3zeQKqGY": ("Databases", "course", "NEWCOMER", "BEGINNER", "BREADTH", 260, "freeCodeCamp", "en", None),
    "RGOj5yH7evk": ("Programming", "tutorial", "NEWCOMER", "BEGINNER", "BREADTH", 69, "freeCodeCamp", "en", None),
    "SqcY0GlETPk": ("Web Development", "tutorial", "BEGINNER", "INTERMEDIATE", "BREADTH", 80, "Programming with Mosh", "en", None),
    "vLnPwxZdW4Y": ("Programming", "course", "NEWCOMER", "BEGINNER", "BREADTH", 241, "freeCodeCamp", "en", None),
    "tpIctyqH29Q": ("Computer Science", "playlist", "NEWCOMER", "BEGINNER", "BREADTH", 3, "Crash Course", "en,es", None),
    "O5nskjZ_GoI": ("Computer Science", "tutorial", "NEWCOMER", "BEGINNER", "BREADTH", 12, "Crash Course", "en,es", None),
    "HtSuA80QTyo": ("Computer Science", "course", "BEGINNER", "INTERMEDIATE", "DEPTH", 53, "MIT OpenCourseWare", "en", "MIT 6.006 Lecture 1: Algorithmic Thinking, Peak Finding"),
    "ZK3O402wf1c": ("Mathematics", "course", "BEGINNER", "INTERMEDIATE", "BREADTH_AND_DEPTH", 39, "MIT OpenCourseWare", "en", None),
    "cs50.harvard.edu": ("Computer Science", "course", "NEWCOMER", "INTERMEDIATE", "BREADTH_AND_DEPTH", 1500, "Harvard University", "", "CS50x: Introduction to Computer Science"),
    "6-0001": ("Programming", "course", "NEWCOMER", "BEGINNER", "BREADTH_AND_DEPTH", 1440, "MIT OpenCourseWare", "", "Introduction to Computer Science and Programming in Python (MIT 6.0001)"),
    "18-06": ("Mathematics", "course", "BEGINNER", "COMPETENT", "BREADTH_AND_DEPTH", 2100, "MIT OpenCourseWare", "", "Linear Algebra (MIT 18.06, Spring 2010)"),
    "8-01sc": ("Physics", "course", "BEGINNER", "INTERMEDIATE", "BREADTH_AND_DEPTH", 2400, "MIT OpenCourseWare", "", "Classical Mechanics (MIT 8.01SC)"),
    "docs/Learn": ("Web Development", "course", "NEWCOMER", "BEGINNER", "BREADTH_AND_DEPTH", 1200, "Mozilla", "", "Learn web development"),
    "HTTP/Caching": ("Web Development", "article", "BEGINNER", "INTERMEDIATE", "DEPTH", 25, "Mozilla", "", "HTTP caching"),
    "docs.python.org": ("Programming", "tutorial", "NEWCOMER", "BEGINNER", "BREADTH", 300, "Python Software Foundation", "", None),
    "doc.rust-lang.org": ("Programming", "course", "BEGINNER", "COMPETENT", "BREADTH_AND_DEPTH", 1200, "The Rust Project", "", "The Rust Programming Language"),
    "go.dev/tour": ("Programming", "exercise", "BEGINNER", "INTERMEDIATE", "BREADTH", 180, "The Go Project", "", None),
    "react.dev/learn": ("Web Development", "tutorial", "BEGINNER", "INTERMEDIATE", "BREADTH", 45, "Meta Open Source", "", "Quick Start: React"),
    "postgresql.org": ("Databases", "tutorial", "NEWCOMER", "BEGINNER", "BREADTH", 90, "PostgreSQL Global Development Group", "", "PostgreSQL Tutorial"),
    "missing.csail.mit.edu": ("Computer Science", "course", "BEGINNER", "INTERMEDIATE", "BREADTH", 660, "MIT CSAIL", "", None),
    "course.fast.ai": ("Machine Learning", "course", "BEGINNER", "COMPETENT", "BREADTH_AND_DEPTH", 1800, "fast.ai", "", "Practical Deep Learning for Coders"),
    "learn/machine-learning": ("Machine Learning", "course", "BEGINNER", "INTERMEDIATE", "BREADTH", 2000, "Stanford University & DeepLearning.AI", "", None),
    "learning-how-to-learn": ("Learning Skills", "course", "NEWCOMER", "BEGINNER", "BREADTH", 900, "Deep Teaching Solutions", "", None),
    "financial-markets-global": ("Finance & Economics", "course", "NEWCOMER", "BEGINNER", "BREADTH", 1980, "Yale University", "", None),
    "rnn-effectiveness": ("Machine Learning", "article", "INTERMEDIATE", "COMPETENT", "DEPTH", 40, None, "", None),
    "microservices.html": ("Software Architecture", "article", "INTERMEDIATE", "COMPETENT", "DEPTH", 45, None, "", "Microservices: a definition of this new architectural term"),
    "MonolithFirst": ("Software Architecture", "article", "INTERMEDIATE", "COMPETENT", "DEPTH", 8, None, "", "Monolith First"),
    "joelonsoftware": ("Programming", "article", "BEGINNER", "INTERMEDIATE", "DEPTH", 20, None, "", None),
    "jakearchibald": ("Web Development", "article", "INTERMEDIATE", "COMPETENT", "DEPTH", 15, None, "", None),
    "Thermodynamique": ("Physics", "article", "NEWCOMER", "BEGINNER", "BREADTH", 30, "Wikipédia", "", "Thermodynamique"),
    "Alg%C3%A8bre": ("Mathematics", "article", "BEGINNER", "INTERMEDIATE", "BREADTH", 35, "Wikipédia", "", "Algèbre linéaire"),
    "Algèbre": ("Mathematics", "article", "BEGINNER", "INTERMEDIATE", "BREADTH", 35, "Wikipédia", "", "Algèbre linéaire"),
    "خوارزمية": ("Computer Science", "article", "NEWCOMER", "BEGINNER", "BREADTH", 25, "ويكيبيديا", "", "خوارزمية"),
    "تعلم_الآلة": ("Machine Learning", "article", "NEWCOMER", "BEGINNER", "BREADTH", 30, "ويكيبيديا", "", "تعلم الآلة"),
    "جبر_خطي": ("Mathematics", "article", "BEGINNER", "INTERMEDIATE", "BREADTH", 25, "ويكيبيديا", "", "جبر خطي"),
    "Apprentissage_automatique": ("Machine Learning", "article", "NEWCOMER", "BEGINNER", "BREADTH", 40, "Wikipédia", "", "Apprentissage automatique"),
    "canique_newtonienne": ("Physics", "article", "NEWCOMER", "BEGINNER", "BREADTH", 30, "Wikipédia", "", "Mécanique newtonienne"),
    "3blue1brown.com": ("Mathematics", "playlist", "NEWCOMER", "INTERMEDIATE", "BREADTH_AND_DEPTH", 200, "3Blue1Brown", "", "Essence of Linear Algebra"),
    "seeing-theory": ("Mathematics", "tutorial", "NEWCOMER", "BEGINNER", "BREADTH", 120, "Brown University", "", "Seeing Theory: a visual introduction to probability and statistics"),
    "feynmanlectures": ("Physics", "course", "BEGINNER", "COMPETENT", "BREADTH_AND_DEPTH", 3000, "Caltech", "", "The Feynman Lectures on Physics, Volume I"),
    "learn-css-in-this-free": ("Web Development", "course", "NEWCOMER", "BEGINNER", "BREADTH", 360, "freeCodeCamp", "", None),
    "web.dev/learn/css": ("Web Development", "course", "BEGINNER", "INTERMEDIATE", "BREADTH_AND_DEPTH", 600, "Google", "", "Learn CSS"),
    "typescriptlang.org": ("Web Development", "article", "BEGINNER", "INTERMEDIATE", "BREADTH_AND_DEPTH", 240, "Microsoft", "", "The TypeScript Handbook"),
    "spring.io/guides": ("Web Development", "tutorial", "BEGINNER", "INTERMEDIATE", "DEPTH", 15, "Broadcom", "", "Building a RESTful Web Service with Spring Boot"),
}
PREREQS = [("VMj-3S1tku0", "aircAruvnKk"), ("kCc8FmEb1nY", "VMj-3S1tku0"), ("kYB8IZa5AuE", "fNk_zzaMoSs"),
           ("18-06", "fNk_zzaMoSs"), ("SqcY0GlETPk", "PkZNo7MFNFg"), ("react.dev/learn", "PkZNo7MFNFg"),
           ("rnn-effectiveness", "aircAruvnKk"), ("course.fast.ai", "rfscVS0vtbw"), ("MonolithFirst", "microservices.html")]

meta = [m for m in json.loads((HERE / "meta.json").read_text()) if m["ok"]]


def classify(url):
    for key, value in C.items():
        if key in url:
            return key, value
    raise SystemExit(f"unclassified: {url}")


def clean(title):
    return re.sub(r"\s+[|\-—–]\s+(MDN|Wikipédia|ويكيبيديا|web\.dev|MIT OpenCourseWare.*)$", "", title).strip()


password = "soores-dev-password"
raw = subprocess.run(["htpasswd", "-nbBC", "10", "", password], capture_output=True, text=True, check=True).stdout
pw_hash = "{bcrypt}" + raw.strip().lstrip(":")

lines = [
    "-- Development data only: loaded when the `dev` profile adds classpath:db/dev-seed to spring.flyway.locations.",
    "-- Never runs in tests or in production. Generated by server/scripts/dev-seed (see its README.md): edit the script, not this file.",
    "-- Titles, links and thumbnails are real (fetched from each page); levels, durations and contributors are made up.",
    f"-- Every user's password is: {password}",
    "-- Staff: admin@soores.test is an ADMINISTRATOR, mod@soores.test a MODERATOR. omar.h@soores.test is banned.",
    "-- Each service gets the rows of the tables it owns. SQL publishes no events, so in dev each service announces what",
    "-- it owns once at startup (soores.replay-on-startup, and content's index rebuild) and the others' copies fill up.",
    "-- Repeatable migration: Flyway reruns it when this file changes, and ON CONFLICT keeps it idempotent.",
    "",
]
start = NOW - timedelta(days=70)
subject_ids = {}
for i, name in enumerate(SUBJECTS):
    at = start + timedelta(minutes=i)
    subject_ids[name] = ulid(at)
# The base subjects are inserted by V1__catalog.sql (Release 2) with these same ids.

user_ids = {}
rows = []
for i, (username, first, last) in enumerate(USERS):
    at = start + timedelta(hours=i)
    user_ids[username] = ulid(at)
    bio, links = PROFILES[username]
    avatar = f"https://api.dicebear.com/9.x/initials/svg?seed={first}%20{last}"
    status, ban = ("BANNED", BANNED[username]) if username in BANNED else ("ACTIVE", None)
    rows.append(f"    ({sql(user_ids[username])}, {sql(username)}, {sql(first)}, NULL, {sql(last)}, {sql(username + '@soores.test')}, "
                f"{sql(pw_hash)}, 'USER', {sql(bio)}, {sql(avatar)}, {text_array(links)}, {sql(status)}, "
                f"{sql(at.isoformat() if ban else None)}, {sql(ban)}, {sql(at.isoformat())}, {sql(at.isoformat())})")
# Staff get their own random stream, so adding them doesn't change any other id.
staff_random = random.Random(2)
for i, (username, first, last, role) in enumerate(STAFF):
    at = start + timedelta(hours=10 + i)
    user_ids[username] = ulid(at, staff_random)
    rows.append(f"    ({sql(user_ids[username])}, {sql(username)}, {sql(first)}, NULL, {sql(last)}, {sql(username + '@soores.test')}, "
                f"{sql(pw_hash)}, {sql(role)}, NULL, NULL, '{{}}', 'ACTIVE', NULL, NULL, {sql(at.isoformat())}, {sql(at.isoformat())})")
lines.append("INSERT INTO users (user_id, username, first_name, middle_name, last_name, email, password_hash, role, bio, avatar_url,\n"
             "                   links, status, banned_at, ban_reason, created_at, updated_at) VALUES")
lines.append(",\n".join(rows) + "\nON CONFLICT DO NOTHING;\n")

hosts, providers = {}, {}
resources = []
times = sorted(NOW - timedelta(minutes=random.randint(30, 60 * 24 * 60)) for _ in meta)
for m, at in zip(meta, times):
    key, (subject, rtype, entry, exit_, purpose, minutes, provider, subs, title) = classify(m["url"])
    norm = normalize(m["url"])
    host = urllib.parse.urlsplit(norm).hostname
    hosts.setdefault(host, ulid(start))
    if provider:
        providers.setdefault(provider, ulid(start))
    lang = m.get("lang") or "en"
    if "fr.wikipedia" in norm:
        lang = "fr"
    if "ar.wikipedia" in norm:
        lang = "ar"
    desc = m.get("description")
    if desc and len(desc) > 600:
        desc = desc[:597].rsplit(" ", 1)[0] + "…"
    resources.append(dict(key=key, id=ulid(at), url=norm, title=title or clean(m["title"]), desc=desc,
                          thumb=m.get("thumbnail"), instructors=m.get("author"), host=host, provider=provider,
                          minutes=minutes, lang=LANG.get(lang, LANG["en"]), type=TYPE[rtype], at=at,
                          contributor=random.choice([user_ids[u[0]] for u in USERS]), subject=subject_ids[subject],
                          entry=entry, exit=exit_, purpose=purpose, subs=[s for s in subs.split(",") if s]))

lines.append("INSERT INTO hosts (host_id, host_name, created_at, updated_at) VALUES")
lines.append(",\n".join(f"    ({sql(i)}, {sql(h)}, {sql(start.isoformat())}, {sql(start.isoformat())})" for h, i in hosts.items()))
lines.append("ON CONFLICT DO NOTHING;\n")
lines.append("INSERT INTO providers (provider_id, provider_name, created_at, updated_at) VALUES")
lines.append(",\n".join(f"    ({sql(i)}, {sql(p)}, {sql(start.isoformat())}, {sql(start.isoformat())})" for p, i in providers.items()))
lines.append("ON CONFLICT DO NOTHING;\n")

# Hosts and providers may already exist (created by a real draft): look them up by name, not by the ids above.
lines.append("INSERT INTO resources (resource_id, normalized_url, title, description, thumbnail_url, instructors, host_id, provider_id,\n"
             "                       estimated_duration, language_id, resource_type_id, last_update_at, url_checked_at, is_url_valid,\n"
             "                       contributor_id, subject_id, entry_level, exit_level, material_purpose, created_at, updated_at) VALUES")
values = []
for r in resources:
    host = f"(SELECT host_id FROM hosts WHERE host_name = {sql(r['host'])})"
    prov = f"(SELECT provider_id FROM providers WHERE provider_name = {sql(r['provider'])})" if r["provider"] else "NULL"
    at = sql(r["at"].isoformat())
    values.append(f"    ({sql(r['id'])}, {sql(r['url'])}, {sql(r['title'])}, {sql(r['desc'])}, {sql(r['thumb'])}, "
                  f"{sql(r['instructors'])},\n       {host}, {prov}, {r['minutes']}, {sql(r['lang'])}, {sql(r['type'])}, NULL, {at}, TRUE, "
                  f"{sql(r['contributor'])}, {sql(r['subject'])}, {sql(r['entry'])}, {sql(r['exit'])}, {sql(r['purpose'])}, {at}, {at})")
lines.append(",\n".join(values))
lines.append("ON CONFLICT DO NOTHING;\n")

by_key = {r["key"]: r["id"] for r in resources}
subs = [(r["id"], LANG[s]) for r in resources for s in r["subs"]]
lines.append("INSERT INTO resource_subtitles (resource_id, language_id) VALUES")
lines.append(",\n".join(f"    ({sql(a)}, {sql(b)})" for a, b in subs))
lines.append("ON CONFLICT DO NOTHING;\n")
lines.append("INSERT INTO resource_prerequisites (resource_id, prerequisite_id) VALUES")
lines.append(",\n".join(f"    ({sql(by_key[a])}, {sql(by_key[b])})" for a, b in PREREQS))
lines.append("ON CONFLICT DO NOTHING;")


# ---- Release 2: a blocked host, guides, paths, votes, comments, open reports -------------------------------------
# Its own random stream, so the rows above keep their ids.
r2 = random.Random(2026)
at2 = NOW - timedelta(days=5)


def rid(key):
    return by_key[key]


blocked = next(r for r in resources if r["key"] == "jakearchibald")
lines.append("")
lines.append("-- Release 2: one blocked website; its resource is removed in place (it shows as a placeholder in a path).")
lines.append("INSERT INTO blocked_hosts (host_name, reason, created_by, created_at) VALUES")
lines.append(f"    ({sql(blocked['host'])}, 'Seed: example of a blocked website', {sql(user_ids['mod'])}, {sql(at2.isoformat())})")
lines.append("ON CONFLICT DO NOTHING;")
lines.append(f"UPDATE resources SET status = 'REMOVED', removed_reason = 'Blocked: Seed: example of a blocked website', "
             f"removed_at = {sql(at2.isoformat())} WHERE resource_id = {sql(blocked['id'])};\n")

GUIDES = [
    ("neural", "amina.k", "Neural networks, visually", "What a neural network is, with pictures first and maths second.",
     "## How to use this guide\n\n1. Watch the main video up to 10:00.\n2. Read the supplements.\n3. Explain a neuron to a friend.",
     "Machine Learning", "NEWCOMER", "BEGINNER", "DEPTH",
     ("aircAruvnKk", {"kind": "TIME_RANGE", "startSeconds": 0, "endSeconds": 600, "note": "The first ten minutes are the core idea."}),
     [("VMj-3S1tku0", {"kind": "TIME_RANGE", "startSeconds": 0, "endSeconds": 1800, "note": "Build it yourself."}),
      ("rnn-effectiveness", {"kind": "SECTIONS", "sections": ["Recurrent Neural Networks", "Character-Level Language Models"]})]),
    ("linalg", "yassine.b", "Linear algebra essentials", "Vectors, matrices and why they matter, in a few evenings.",
     "## Exercises\n\n- Multiply two 2x2 matrices by hand.\n- Find the determinant of a rotation.",
     "Mathematics", "BEGINNER", "INTERMEDIATE", "BREADTH",
     ("18-06", {"kind": "ITEM_RANGE", "fromItem": 1, "toItem": 10, "note": "Lectures 1 to 10 are enough to start."}),
     [("kYB8IZa5AuE", {"kind": "TIME_RANGE", "startSeconds": 0, "endSeconds": 600}),
      ("Algèbre", {"kind": "SECTIONS", "sections": ["Espaces vectoriels"], "note": "En français."})]),
    ("web", "sara.n", "Your first website", "HTML and CSS from nothing to a page you can share.",
     "## Plan\n\nDo the first five MDN modules, then read the caching article once your site is online.",
     "Web Development", "NEWCOMER", "BEGINNER", "BREADTH",
     ("docs/Learn", {"kind": "ITEM_RANGE", "fromItem": 1, "toItem": 5}),
     [("HTTP/Caching", {"kind": "SECTIONS", "sections": ["Heuristic caching", "Cache-Control"]})]),
]
guide_ids = {}
lines.append("-- Release 2: guides (published), with typed annotations.")
lines.append("INSERT INTO guides (guide_id, author_id, status, version, title, description, body_md, subject_id, entry_level,\n"
             "                    exit_level, material_purpose, main_resource_id, main_annotation, created_at, updated_at, published_at) VALUES")
values = []
for i, (key, author, title, desc, body, subject, entry, exit_, purpose, main, _) in enumerate(GUIDES):
    at = at2 + timedelta(hours=i)
    guide_ids[key] = ulid(at, r2)
    values.append(f"    ({sql(guide_ids[key])}, {sql(user_ids[author])}, 'PUBLISHED', 2, {sql(title)}, {sql(desc)}, {sql(body)}, "
                  f"{sql(subject_ids[subject])}, {sql(entry)}, {sql(exit_)}, {sql(purpose)}, {sql(rid(main[0]))}, {jsonb(main[1])}, "
                  f"{sql(at.isoformat())}, {sql(at.isoformat())}, {sql(at.isoformat())})")
lines.append(",\n".join(values) + "\nON CONFLICT DO NOTHING;\n")
lines.append("INSERT INTO guide_supplements (guide_id, position, resource_id, annotation) VALUES")
values = []
for (key, *_rest) in GUIDES:
    supplements = _rest[-1]
    for pos, (rkey, ann) in enumerate(supplements):
        values.append(f"    ({sql(guide_ids[key])}, {pos}, {sql(rid(rkey))}, {jsonb(ann)})")
lines.append(",\n".join(values) + "\nON CONFLICT DO NOTHING;\n")

PATHS = [
    ("dl", "karim.t", "From zero to deep learning", "Programming first, then the maths, then neural networks.",
     "Machine Learning", "NEWCOMER", "COMPETENT", "BREADTH_AND_DEPTH",
     [("Foundations", "Python and the maths you need.",
       [("RESOURCE", "rfscVS0vtbw", {"kind": "ITEM_RANGE", "fromItem": 1, "toItem": 8}), ("RESOURCE", "fNk_zzaMoSs", None)]),
      ("Neural networks", None, [("GUIDE", "neural", {"note": "Do the exercises before moving on."}),
                                 ("RESOURCE", "kCc8FmEb1nY", None)])]),
    ("webpath", "sara.n", "Web development roadmap", "From a static page to a React app.",
     "Web Development", "NEWCOMER", "INTERMEDIATE", "BREADTH",
     [("Basics", None, [("RESOURCE", "PkZNo7MFNFg", None), ("GUIDE", "web", None)]),
      ("Going further", "Frameworks and the platform.",
       [("RESOURCE", "react.dev/learn", {"kind": "SECTIONS", "sections": ["Quick Start", "Thinking in React"]}),
        ("RESOURCE", "jakearchibald", None)])]),  # its website is blocked: a placeholder
    ("mathml", "amina.k", "Mathematics for machine learning", "Linear algebra, calculus and probability, visually.",
     "Mathematics", "BEGINNER", "INTERMEDIATE", "BREADTH",
     [("Linear algebra", None, [("GUIDE", "linalg", None), ("RESOURCE", "WUvTyaaNkzM", None)]),
      ("Probability", None, [("RESOURCE", "seeing-theory", None)])]),
]
path_ids = {}
lines.append("-- Release 2: paths (published). The web roadmap includes the resource of the blocked website.")
lines.append("INSERT INTO paths (path_id, author_id, status, version, title, description, subject_id, entry_level, exit_level,\n"
             "                   material_purpose, created_at, updated_at, published_at) VALUES")
values = []
for i, (key, author, title, desc, subject, entry, exit_, purpose, _) in enumerate(PATHS):
    at = at2 + timedelta(hours=10 + i)
    path_ids[key] = ulid(at, r2)
    values.append(f"    ({sql(path_ids[key])}, {sql(user_ids[author])}, 'PUBLISHED', 2, {sql(title)}, {sql(desc)}, "
                  f"{sql(subject_ids[subject])}, {sql(entry)}, {sql(exit_)}, {sql(purpose)}, {sql(at.isoformat())}, "
                  f"{sql(at.isoformat())}, {sql(at.isoformat())})")
lines.append(",\n".join(values) + "\nON CONFLICT DO NOTHING;\n")
section_rows, item_rows = [], []
for key, *_rest in PATHS:
    for spos, (stitle, sdesc, items) in enumerate(_rest[-1]):
        sid = ulid(at2, r2)
        section_rows.append(f"    ({sql(sid)}, {sql(path_ids[key])}, {spos}, {sql(stitle)}, {sql(sdesc)})")
        for ipos, (itype, ref, ann) in enumerate(items):
            ref_id = rid(ref) if itype == "RESOURCE" else guide_ids[ref]
            item_rows.append(f"    ({sql(ulid(at2, r2))}, {sql(sid)}, {ipos}, {sql(itype)}, {sql(ref_id)}, {jsonb(ann)})")
lines.append("INSERT INTO path_sections (section_id, path_id, position, title, description) VALUES")
lines.append(",\n".join(section_rows) + "\nON CONFLICT DO NOTHING;\n")
lines.append("INSERT INTO path_items (item_id, section_id, position, item_type, ref_id, annotation) VALUES")
lines.append(",\n".join(item_rows) + "\nON CONFLICT DO NOTHING;\n")

# Votes spread so ranking is interesting: never on one's own content, never by the banned user.
voters = ["amina.k", "yassine.b", "sara.n", "karim.t", "admin", "mod"]
author_of = {r["id"]: r["contributor"] for r in resources if r["id"] != blocked["id"]}
author_of.update({guide_ids[g[0]]: user_ids[g[1]] for g in GUIDES})
author_of.update({path_ids[p[0]]: user_ids[p[1]] for p in PATHS})
kind_of = {**{i: "RESOURCE" for i in author_of}, **{guide_ids[g[0]]: "GUIDE" for g in GUIDES},
           **{path_ids[p[0]]: "PATH" for p in PATHS}}
vote_rows = []
for target, author in sorted(author_of.items()):
    liking = r2.random()
    for v in voters:
        if user_ids[v] == author or r2.random() < 0.35:
            continue
        value = "UP" if r2.random() < liking else "DOWN"
        vote_rows.append(f"    ({sql(user_ids[v])}, {sql(kind_of[target])}, {sql(target)}, {sql(value)}, "
                         f"{sql(at2.isoformat())}, {sql(at2.isoformat())})")
lines.append("-- Release 2: votes (content_scores and the search index are rebuilt from them at startup in dev).")
lines.append("INSERT INTO votes (user_id, target_type, target_id, value, created_at, updated_at) VALUES")
lines.append(",\n".join(vote_rows) + "\nON CONFLICT DO NOTHING;\n")

COMMENTS = [  # (key, target_type, target, author, body, parent key)
    ("c1", "GUIDE", guide_ids["neural"], "karim.t", "The ten-minute cut is perfect, thanks!", None),
    ("c2", "GUIDE", guide_ids["neural"], "amina.k", "Glad it helps. The second supplement is harder, take your time.", "c1"),
    ("c3", "PATH", path_ids["dl"], "yassine.b", "Maybe add a statistics section before the neural networks?", None),
    ("c4", "PATH", path_ids["dl"], "karim.t", "Good idea, I will add Seeing Theory.", "c3"),
    ("c5", "RESOURCE", rid("PkZNo7MFNFg"), "sara.n", "Still the best HTML introduction in 2026.", None),
    ("c6", "RESOURCE", rid("PkZNo7MFNFg"), "omar.h", "Buy cheap followers at my site!!!", None),
]
comment_ids = {}
rows = []
for i, (key, ttype, target, author, body, parent) in enumerate(COMMENTS):
    at = at2 + timedelta(hours=20 + i)
    comment_ids[key] = ulid(at, r2)
    rows.append(f"    ({sql(comment_ids[key])}, {sql(ttype)}, {sql(target)}, {sql(comment_ids[parent]) if parent else 'NULL'}, "
                f"{sql(user_ids[author])}, {sql(body)}, 'VISIBLE', {sql(at.isoformat())}, {sql(at.isoformat())})")
lines.append("-- Release 2: comments, with one level of replies.")
lines.append("INSERT INTO comments (comment_id, target_type, target_id, parent_id, author_id, body, status, created_at, updated_at) VALUES")
lines.append(",\n".join(rows) + "\nON CONFLICT DO NOTHING;\n")

REPORTS = [  # one open report of each target type
    ("RESOURCE", rid("joelonsoftware"), "karim.t", "BROKEN_LINK", "The page redirects to a parked domain."),
    ("GUIDE", guide_ids["linalg"], "sara.n", "MISLEADING_OR_INCORRECT", "Lecture numbers don't match the course page."),
    ("PATH", path_ids["webpath"], "yassine.b", "INAPPROPRIATE_CONTENT", None),
    ("COMMENT", comment_ids["c6"], "sara.n", "BOT_OR_INHUMAN", "Spam."),
    ("USER", user_ids["omar.h"], "amina.k", "MALICIOUS_ACTOR", "Posts spam links."),
]
rows = []
for i, (ttype, target, reporter, reason, details) in enumerate(REPORTS):
    at = at2 + timedelta(hours=30 + i)
    rows.append(f"    ({sql(ulid(at, r2))}, {sql(ttype)}, {sql(target)}, {sql(user_ids[reporter])}, {sql(reason)}, "
                f"{sql(details)}, 'OPEN', {sql(at.isoformat())})")
lines.append("-- Release 2: open reports, one per target type, for the moderation queue.")
lines.append("INSERT INTO reports (report_id, target_type, target_id, reporter_id, reason, details, status, created_at) VALUES")
lines.append(",\n".join(rows) + "\nON CONFLICT DO NOTHING;")

# Each table goes to the service that owns it; the header goes to all three.
OWNER = {"users": "iam", "votes": "community", "comments": "community"}  # every other table is content's
files, current, pending = {"iam": [], "content": [], "community": []}, None, []
for line in lines:
    statement = re.match(r"(?:INSERT INTO|UPDATE) (\w+)", line)
    if statement:
        current = OWNER.get(statement[1], "content")
    if current is None:
        for service_lines in files.values():
            service_lines.append(line)
    elif line.startswith("--") and not statement:
        pending.append(line)  # a comment belongs to the statement after it
    else:
        files[current] += pending + [line]
        pending = []
for service, service_lines in files.items():
    out = SERVER / service / "src/main/resources/db/dev-seed/R__dev_seed.sql"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(service_lines) + "\n")
print(f"{len(resources)} resources, {len(hosts)} hosts, {len(providers)} providers, {len(GUIDES)} guides, "
      f"{len(PATHS)} paths, {len(vote_rows)} votes -> {SERVER}/<service>/src/main/resources/db/dev-seed")
