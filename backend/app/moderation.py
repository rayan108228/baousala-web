"""
Bad-word filter for Speak Up (English, French, Arabic, and Moroccan Darija in Arabic or Latin letters).

If a report or idea contains an insult, it is NOT saved and reaches no one. The student sees "Not sent".

How it works:
 1. Normalise the text: lowercase, remove accents and Arabic diacritics, unify Arabic letter forms,
    shorten stretched letters ("fuuuuck" -> "fuck"), undo common tricks ("sh1t", "@ss", "f.u.c.k").
 2. Compare each word with the lists below, and the whole text with the multi-word phrases.
Ambiguous words (like "dog" or "donkey", which can be real problems on campus) only count in insulting phrases.
"""
import re
import unicodedata

# ---------------------------------------------------------------- single words (always insults)
EN = {
    "fuck", "fucking", "fucked", "fucker", "fuckers", "motherfucker", "motherfuckers", "fck", "fuk", "fuking", "wtf", "stfu", "ffs",
    "shit", "shitty", "bullshit", "bitch", "bitches", "bastard", "bastards", "asshole", "assholes", "ass", "dumbass", "jackass",
    "dick", "dickhead", "cunt", "cunts", "whore", "whores", "slut", "sluts", "prick", "twat", "wanker", "douche", "douchebag",
    "idiot", "idiots", "stupid", "moron", "morons", "retard", "retarded", "imbecile", "loser", "losers", "scum", "pathetic",
}
FR = {
    "putain", "merde", "merdique", "connard", "connards", "connasse", "salope", "salopes", "salaud", "salauds", "pute", "putes",
    "encule", "encules", "enculer", "niquer", "nique", "ntm", "fdp", "batard", "batards", "abruti", "abrutis", "debile", "debiles",
    "cretin", "cretins", "imbecile", "imbeciles", "idiot", "idiote", "bouffon", "bouffons", "pd", "tg", "conne",
}
DARIJA_LATIN = {
    "9a7ba", "9ahba", "qahba", "kahba", "9hab", "9hba", "zamel", "zaml", "zwamel", "zemel", "nik", "nikk", "n9i", "nayek", "niyek",
    "mnyok", "mniyek", "mnayek", "tbon", "tboun", "zeb", "zebi", "zbi", "zab", "zabi", "lkhra", "khra", "khara", "t7an", "ta7an",
    "zebbi", "bghel", "zbel", "mskhot", "msakhet", "wld9a7ba",
}
ARABIC = {
    "قحبة", "قحاب", "زامل", "زوامل", "شرموطة", "شراميط", "منيوك", "منيك", "طبون", "زب", "زبي", "نيك", "نيكك", "كس", "كسمك",
    "خرا", "الخرا", "تفو", "عاهرة", "عاهرات", "ملعون", "حقير", "حقيرة", "وسخ", "منحط", "منحطة", "حمارة", "بغل", "زبل", "مسخوط",
}
# ---------------------------------------------------------------- phrases (insults only in this form)
PHRASES = [
    "son of a bitch", "piece of shit", "screw you", "go to hell", "shut up", "piss off", "f off",
    "fils de pute", "ta gueule", "ferme ta gueule", "va te faire", "nique ta", "espece de con", "pauvre con", "sale con", "gros con",
    "ya kelb", "wld lkelb", "wld l9a7ba", "wld l9ahba", "wld lqahba", "ya 7mar", "ya hmar", "lah yn3el", "allah yn3el", "t9awed",
    "يا كلب", "ولد الكلب", "ولد القحبة", "يا حمار", "الله يلعن", "يلعن", "يا حيوان", "يا بهيمة", "ولد الحرام",
]

_LEET = str.maketrans({"@": "a", "$": "s", "0": "o", "1": "i", "!": "i", "3": "e", "4": "a", "5": "s", "+": "t"})
_AR_DIACRITICS = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")


def _strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn" or "؀" <= c <= "ۿ")


def _normalize(text: str) -> str:
    t = text.lower()
    t = _AR_DIACRITICS.sub("", t)
    t = re.sub("[إأآا]", "ا", t).replace("ى", "ي").replace("ة", "ة").replace("ؤ", "و").replace("ئ", "ي")
    t = _strip_accents(t)
    t = re.sub(r"(.)\1{2,}", r"\1", t)            # fuuuuck -> fuck, زبببي -> زبي
    # f.u.c.k / f-u-c-k / f u c k -> fuck (only runs of single letters, so normal sentences are not glued)
    t = re.sub(r"\b(?:[a-z][.\-_* ]){2,}[a-z]\b", lambda m: re.sub(r"[.\-_* ]", "", m.group(0)), t)
    return t


def _tokens(t: str) -> list[str]:
    return re.findall(r"[a-z0-9؀-ۿ@$!+]+", t)


def find_bad_words(text: str) -> list[str]:
    """Return the offensive words/phrases found (empty list = the text is clean)."""
    t = _normalize(text)
    found = []
    for tok in _tokens(t):
        plain = tok.translate(_LEET)               # sh1t -> shit, @ss -> ass (for English / French)
        if tok in DARIJA_LATIN or tok in ARABIC:   # Darija keeps its digits: 9a7ba, t7an
            found.append(tok)
        elif plain in EN or plain in FR or plain.rstrip("s") in EN:
            found.append(tok)
        elif tok.startswith(("ال", "و", "ب")) and tok[1:] in ARABIC or tok.startswith("ال") and tok[2:] in ARABIC:
            found.append(tok)                       # الزامل, والقحبة ...
    spaced = " " + " ".join(_tokens(t)) + " "
    for p in PHRASES:
        if f" {_normalize(p)} " in spaced or (re.search(r"[؀-ۿ]", p) and _normalize(p) in t):
            found.append(p)
    return found


def is_clean(text: str) -> bool:
    return not find_bad_words(text)


if __name__ == "__main__":  # quick self-test:  python -m app.moderation
    tests = {
        "The Wi-Fi in building 39 is down since Monday.": True,
        "There are stray dogs near the main gate, it is dangerous.": True,
        "Les toilettes du bâtiment 8B sont sales.": True,
        "الماء الساخن مقطوع في السكن 38": True,
        "kayn kelb f l parking dyal building 9": True,
        "I think we should have a class assignment calendar": True,
        "this cafeteria is shit": False,
        "the staff is f.u.c.k.i.n.g useless": False,
        "sh1t service": False,
        "putain c'est nul": False,
        "ferme ta gueule": False,
        "had l prof 9a7ba": False,
        "wa ya kelb": False,
        "ya 7mar 3lach": False,
        "هاد المسؤول قحبة": False,
        "الله يلعن هاد الإدارة": False,
        "you are an idiot": False,
    }
    for text, ok in tests.items():
        res = is_clean(text)
        print("PASS" if res == ok else "FAIL", "| clean" if res else "| blocked", "|", text, find_bad_words(text) or "")
