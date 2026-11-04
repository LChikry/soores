"""Turn meta.json (real fetched metadata) + hand-picked classification into server/.../db/dev-seed/R__dev_seed.sql."""
import json
import random
import re
import subprocess
import sys
import urllib.parse
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).parent
OUT = Path(sys.argv[1])
random.seed(42)
NOW = datetime(2026, 11, 3, 12, 0, tzinfo=timezone.utc)
CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"


def ulid(at: datetime) -> str:
    ms = int(at.timestamp() * 1000)
    value = (ms << 80) | random.getrandbits(80)
    return "".join(CROCKFORD[(value >> (5 * i)) & 31] for i in reversed(range(26)))


def normalize(url: str) -> str:  # mirrors UrlNormalizer
    p = urllib.parse.urlsplit(url)
    host = p.hostname.lower().removeprefix("www.")
    path = p.path.rstrip("/")
    query = "&".join(q for q in p.query.split("&") if q and not q.lower().startswith("utm_"))
    return f"{p.scheme}://{host}{path}" + (f"?{query}" if query else "")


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
    "-- Repeatable migration: Flyway reruns it when this file changes, and ON CONFLICT keeps it idempotent.",
    "",
]
start = NOW - timedelta(days=70)
subject_ids = {}
for i, name in enumerate(SUBJECTS):
    at = start + timedelta(minutes=i)
    subject_ids[name] = ulid(at)
lines.append("INSERT INTO subjects (subject_id, subject_name, created_at, updated_at) VALUES")
lines.append(",\n".join(f"    ({sql(subject_ids[n])}, {sql(n)}, {sql((start).isoformat())}, {sql((start).isoformat())})" for n in SUBJECTS))
lines.append("ON CONFLICT DO NOTHING;\n")

user_ids = {}
rows = []
for i, (username, first, last) in enumerate(USERS):
    at = start + timedelta(hours=i)
    user_ids[username] = ulid(at)
    rows.append(f"    ({sql(user_ids[username])}, {sql(username)}, {sql(first)}, NULL, {sql(last)}, {sql(username + '@soores.test')}, "
                f"{sql(pw_hash)}, 'USER', {sql(at.isoformat())}, {sql(at.isoformat())})")
lines.append("INSERT INTO users (user_id, username, first_name, middle_name, last_name, email, password_hash, role, created_at, updated_at) VALUES")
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
                          contributor=random.choice(list(user_ids.values())), subject=subject_ids[subject],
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

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text("\n".join(lines) + "\n")
print(f"{len(resources)} resources, {len(hosts)} hosts, {len(providers)} providers -> {OUT}")
