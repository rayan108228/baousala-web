"""
Build the Campus Map data -> frontend/public/data/campus.json

Sources:
 - OpenStreetMap (research/sources/osm_campus.json, osm_university.json): building outlines, sports pitches, pool.
 - Google Maps place labels (collected 29 Nov 2026) for buildings missing from OpenStreetMap.
 - AUI Student Handbook 2026-2027, Catalog 2025-2026, aui.ma: what is inside each building.
 - aui.ma faculty profiles: professors' offices, rooms and office hours.
Nothing is guessed: buildings without information say so.

Run from the backend folder:  .venv\\Scripts\\python.exe scripts\\build_map.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "research" / "sources"
OUT = ROOT / "frontend" / "public" / "data" / "campus.json"

HB = "Student Handbook 2026–2027"
CAT = "Catalog 2025–2026"
WEB = "aui.ma"
GM = "Google Maps label"
USER = "Baousala team"

# Google Maps labels (name -> lat, lon) for places missing or unnamed in OpenStreetMap.
GOOGLE = {
    "1": (33.5387198, -5.1059577), "8B": (33.5382282, -5.1080497), "11": (33.5389897, -5.1081584),
    "27": (33.5412957, -5.1049874), "38": (33.5422054, -5.1052944), "39": (33.5421715, -5.1043299),
    "58": (33.5427709, -5.1070419), "59": (33.5430375, -5.1080458), "60": (33.5419723, -5.1085524),
    "Library": (33.5399997, -5.1073283), "26": (33.5403263, -5.10552),
}

# What is inside each building, with the source of every line.
INFO = {
    "1": {"cat": "office", "name": "Building 1 – Administration", "items": [
        ("Presidential, financial and registration offices", GM),
        ("Business Office (OBS) – payments, printing credit, shuttle tickets", HB),
        ("Enrollment Office", USER), ("Registration Office", USER),
        ("Office of Student Affairs – first floor (Mon–Fri 8:30–13:00, 14:00–17:30)", CAT)]},
    "2": {"cat": "dining", "name": "Building 2", "items": [
        ("L'Instant café (formerly Cafeteria) – ground floor", CAT), ("Event Room", "AUI announcements")]},
    "3": {"cat": "dining", "name": "Building 3 – Restaurants (COSSA)", "items": [
        ("La Cantine Gourmet – ground floor, international & Moroccan dishes", CAT),
        ("American G&B – ground floor, burgers, wraps, tacos", CAT),
        ("El Piccolo / Pizzeria – upper level, pizzas in about 10 minutes", HB)]},
    "4": {"cat": "academic", "name": "Building 4", "items": [
        ("Auditorium 4", WEB), ("Center for Teaching and Learning – top floor (ctl@aui.ma)", HB)]},
    "5": {"cat": "academic", "name": "Building 5", "items": [("School of Science and Engineering – Dean's office", WEB)]},
    "6": {"cat": "academic", "name": "Building 6", "items": [("Counseling Services – Room 108, Ext 2034", HB)]},
    "7": {"cat": "academic", "name": "Building 7", "items": [
        ("Community Care and Safety Office (CCSO) – Room 13, Ext 2323", CAT),
        ("Writing Center – Room 115", WEB), ("neoCedrus – Rooms 101, 114–115", HB)]},
    "8": {"cat": "academic", "name": "Building 8", "items": [("School of Social Sciences, Arts and Humanities – Dean's office", WEB)]},
    "8B": {"cat": "academic", "name": "Building 8B", "items": [
        ("Counseling Services – Room 203 (Ext 2100) and Room 309 (Ext 2157)", CAT)]},
    "9": {"cat": "safety", "name": "Building 9 – Security & IT", "items": [
        ("Security – ground floor, emergencies Ext 2222 / 05 35 86 22 22", HB),
        ("Lost and Found (Security office)", HB), ("ITS Service Desk – Ext 666", CAT), ("Copy center", CAT)]},
    "10": {"cat": "office", "name": "Building 10", "items": [("Office of International Programs (OIP) – Ext 2065", HB)]},
    "11": {"cat": "academic", "name": "Building 11", "items": []},
    "14": {"cat": "dining", "name": "Building 14 – Student Center", "items": [
        ("Student Center – offices and meeting spaces, behind the Library near the tennis courts", HB),
        ("Club House restaurant (PROXIREST) – ground floor", CAT),
        ("Office of Community Involvement – next to the Insurance Office", HB)]},
    "26": {"cat": "safety", "name": "Building 26 – Health Center", "items": [
        ("Health Center – ground floor, open 8:30–23:00, consultations 9:00–18:00", HB),
        ("Nurse on duty – Ext 2057 (doctor and nurse on standby 24/7)", HB),
        ("Psychiatrists – Dr. Rajaa El Jarrafi & Prof. Amine Bout", HB),
        ("Pharmacy, dental care, observation room", CAT)]},
    "33": {"cat": "office", "name": "Building 33", "items": [
        ("Post office – basement", HB), ("Two ATMs – basement, next to the post office", HB),
        ("Grounds and Maintenance (GM) – basement", HB)]},
    "36": {"cat": "residence", "name": "Building 36", "items": [("Laundry – basement", HB)]},
    "38": {"cat": "residence", "name": "Building 38", "items": [
        ("Housing front desk – Ext 555 / 2053 (males), 3333 / 3154 (females)", HB)]},
    "39": {"cat": "residence", "name": "Building 39", "items": [
        ("Housing & Residence Life supervisors", HB), ("Front desk – Ext 3131 / 3132", HB),
        ("Laundry – basement", HB), ("The American (kiosk)", HB)]},
    "Library": {"cat": "academic", "name": "Mohammed VI Library (Building 15)", "items": [
        ("Reading rooms, silent study areas, graduate study area", CAT),
        ("Active Learning Spaces (bookable group rooms)", CAT),
        ("Printing, copying and scanning", CAT), ("Ext 2190", HB)]},
    "Mosque": {"cat": "landmark", "name": "Al Akhawayn Mosque", "items": []},
    "GM": {"cat": "office", "name": "Grounds and Maintenance", "items": [("Maintenance requests: sd.aui.ma, emergencies Ext 777", HB)]},
}
HEIGHT = {"academic": 11, "office": 10, "dining": 8, "safety": 9, "residence": 12, "landmark": 14, "sports": 9, "unknown": 9}


def centroid(coords):
    xs = [p[0] for p in coords]
    ys = [p[1] for p in coords]
    return sum(xs) / len(xs), sum(ys) / len(ys)


def inside(pt, poly):
    x, y = pt
    res = False
    for i in range(len(poly)):
        x1, y1 = poly[i]
        x2, y2 = poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-15) + x1:
            res = not res
    return res


def square(lon, lat, half=0.00011):
    k = half / 0.83  # longitude degrees are smaller at this latitude
    return [[lon - k, lat - half], [lon + k, lat - half], [lon + k, lat + half], [lon - k, lat + half], [lon - k, lat - half]]


def norm_ref(r):
    r = r.strip().upper().lstrip("0") or "0"
    return r


def parse_office(office):
    """'Building 8B, Office No. 205' -> ('8B', '205'). Returns (None, None) if unknown."""
    if not office:
        return None, None
    o = office.replace(" ", " ")
    m = re.search(r"(?:building|bldg\.?|bld\.?|bat\.?)\s*#?\s*0?(\d{1,2})\s*[-/]?\s*([ab])?\b", o, re.I)
    if not m and re.search(r"\bNAB\b", o):
        b = "16"
    elif m:
        b = m.group(1) + (m.group(2) or "").upper()
    else:
        return None, None
    r = re.search(r"(?:office|room|rm|no\.?|#)\s*(?:no\.?)?\s*([A-Z]?\d{1,4}[A-Z]?)", o, re.I)
    if not r:
        r = re.search(r"\b(\d{2,4})\b", re.sub(r"(?:building|bldg\.?)\s*\d+[ab]?", "", o, flags=re.I))
    return norm_ref(b), (r.group(1) if r else None)


def unique_id(seen, base):
    """OpenStreetMap has two different buildings named 29: give each a separate id."""
    seen[base] = seen.get(base, 0) + 1
    return base if seen[base] == 1 else f"{base}-{seen[base]}"


def main():
    osm = json.loads((SRC / "osm_campus.json").read_text(encoding="utf-8"))["elements"]
    uni = json.loads((SRC / "osm_university.json").read_text(encoding="utf-8"))["elements"][0]
    campus = [(p["lon"], p["lat"]) for p in uni["geometry"]]

    buildings = []
    for e in osm:
        t = e.get("tags", {})
        if e["type"] != "way" or "building" not in t or not e.get("geometry"):
            continue
        ring = [[p["lon"], p["lat"]] for p in e["geometry"]]
        c = centroid(ring)
        if not inside(c, campus):
            continue
        key = None
        if t.get("ref"):
            key = norm_ref(t["ref"])
        name = t.get("name", "")
        if re.fullmatch(r"\d{1,2}[a-zA-Z]?", name.strip()):
            key = norm_ref(name)  # in OpenStreetMap, AUI building numbers are stored as the name
        if "Library" in name:
            key = "Library"
        elif "Masjid" in name:
            key = "Mosque"
        elif name == "Student Center":
            key = "14"  # Handbook: "The Student Center is located in building 14"
        elif name == "Ground and Maintenance":
            key = "GM"
        buildings.append({"osm": e["id"], "key": key, "ring": ring, "c": c, "approx": False})

    # Google labels: give a number to the OSM outline under the label, or add an approximate marker.
    placed_from_google = []
    for key, (lat, lon) in GOOGLE.items():
        if any(b["key"] == key for b in buildings):
            continue
        hit = next((b for b in buildings if inside((lon, lat), b["ring"])), None)
        if hit and hit["key"] is None:
            hit["key"] = key
            placed_from_google.append(key)
        elif not hit:
            buildings.append({"osm": None, "key": key, "ring": square(lon, lat), "c": (lon, lat), "approx": True})
            placed_from_google.append(key + " (approximate)")

    # Professors per building
    faculty = json.loads((SRC / "aui_faculty_profiles.json").read_text(encoding="utf-8"))
    profs, unplaced = {}, []
    for f in faculty:
        if not f.get("name"):
            continue
        b, room = parse_office(f.get("office"))
        hours = f.get("officeHours")
        rec = {"name": f["name"], "title": f.get("title") or "", "school": f.get("school") or "", "room": room,
               "office": f.get("office"), "hours": None if not hours or hours.strip().upper() in ("TBA", "N/A", "-") else hours,
               "hoursTBA": bool(hours and hours.strip().upper() == "TBA"), "ext": f.get("extension"), "url": f["url"]}
        if b:
            profs.setdefault(b, []).append(rec)
        else:
            unplaced.append(rec)

    features = []
    keys_on_map = set()
    seen_ids = {}
    for b in buildings:
        info = INFO.get(b["key"] or "", None)
        cat = info["cat"] if info else ("unknown")
        name = info["name"] if info else (f"Building {b['key']}" if b["key"] else "Campus building")
        plist = sorted(profs.get(b["key"] or "", []), key=lambda p: (p["room"] or "zzz", p["name"]))
        items = [{"text": t, "source": s} for t, s in (info["items"] if info else [])]
        if plist and cat == "unknown":
            cat = "academic"
        keys_on_map.add(b["key"])
        lon, lat = b["c"]
        features.append({
            "type": "Feature",
            "geometry": {"type": "Polygon", "coordinates": [b["ring"]]},
            "properties": {
                "id": unique_id(seen_ids, b["key"] or f"osm-{b['osm']}"), "key": b["key"], "name": name, "category": cat,
                "height": HEIGHT[cat], "approx": b["approx"], "lon": round(lon, 6), "lat": round(lat, 6),
                "label": b["key"] if b["key"] and b["key"] not in ("Library", "Mosque", "GM") else (name if b["key"] else ""),
                "items": items, "professors": plist, "numbered": bool(b["key"]),
            },
        })

    # Sports facilities and landmarks (points)
    pois = []
    def add_poi(pid, name, cat, lon, lat, items):
        pois.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]},
                     "properties": {"id": pid, "name": name, "category": cat, "items": items, "lon": round(lon, 6), "lat": round(lat, 6)}})

    # Pitches/fitness from OpenStreetMap, matched with the Handbook/Catalog descriptions.
    # (The pool and courts south of campus belong to the Michlifen resort, so they are not included.)
    def near(c, lat, lon, d=0.0006):
        return abs(c[1] - lat) < d and abs(c[0] - lon) < d
    tennis_done = False
    for e in osm:
        t = e.get("tags", {})
        if e["type"] != "way" or not e.get("geometry"):
            continue
        c = centroid([[p["lon"], p["lat"]] for p in e["geometry"]])
        sport = t.get("sport")
        if t.get("leisure") == "pitch" and sport == "soccer" and near(c, 33.54087, -5.10860):
            add_poi("soccer-main", "Main soccer field", "sports", *c, [{"text": "Lighted natural grass field in front of the Sports Complex, international standards", "source": HB}])
        elif t.get("leisure") == "pitch" and sport == "soccer" and near(c, 33.53494, -5.10303):
            add_poi("soccer-annex", "Soccer field annex", "sports", *c, [{"text": "Outdoor field near the lower parking lot, close to the main gate", "source": HB}])
        elif t.get("leisure") == "pitch" and sport == "tennis" and near(c, 33.5405, -5.1078) and not tennis_done:
            tennis_done = True
            add_poi("tennis", "Tennis & padel courts", "sports", *c, [{"text": "Two hard regulation-size tennis courts and one padel court", "source": CAT}, {"text": "Hard-surface outdoor pitch nearby, next to Building 14", "source": HB}])
        elif t.get("leisure") == "fitness_centre" and near(c, 33.53984, -5.10937):
            add_poi("fitness", "Fitness Center", "sports", *c, [{"text": "Near the gymnasium and next to the main soccer field; weight room, cardio room, table tennis", "source": CAT}])
    add_poi("sports-complex", "Sports Complex (approximate)", "sports", -5.10905, 33.54015, [
        {"text": "Gymnasium, 50 m indoor Olympic pool, spa, martial arts room, jogging track", "source": CAT},
        {"text": "Control desk – Ext 2022", "source": HB}])
    add_poi("main-gate", "Main gate", "landmark", -5.1024681, 33.536237, [{"text": "Main Gate – Ext 2165", "source": HB}])

    missing_mentioned = sorted({b for b in profs if b not in keys_on_map} | ({"16"} - keys_on_map), key=lambda x: (int(re.sub(r"\D", "", x) or 0), x))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = {
        "generated": "2026-11-29",
        "center": [-5.1063, 33.5395],
        "campus": campus,
        "buildings": {"type": "FeatureCollection", "features": features},
        "pois": {"type": "FeatureCollection", "features": pois},
        "unplacedProfessors": unplaced,
        "missingBuildings": missing_mentioned,
        "professorsInMissing": {b: profs[b] for b in missing_mentioned if b in profs},
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    numbered = sorted([f["properties"]["key"] for f in features if f["properties"]["key"]], key=lambda x: (int(re.sub(r"\D", "", x) or 999), x))
    print("buildings on map:", len(features), "| numbered/named:", len(numbered))
    print("keys:", ", ".join(numbered))
    print("placed from Google:", placed_from_google)
    print("professors placed:", sum(len(v) for b, v in profs.items() if b in keys_on_map), "| in buildings missing from map:", sum(len(profs[b]) for b in missing_mentioned if b in profs), "| no building in profile:", len(unplaced))
    print("buildings mentioned but missing from map:", missing_mentioned)
    print("POIs:", [p["properties"]["name"] for p in pois])


if __name__ == "__main__":
    main()
