"""
Génère le catalogue d'items du site (data/items.js + assets/items/*.png).

Sources :
  1. Assets.zip du client Hytale (items vanilla, noms FR officiels, icônes)
  2. Logs + cache du client (icônes custom envoyées par le serveur Astryx)

Utilisation (depuis la racine du projet) :
    python tools/build_items.py

Relancer après une session de jeu sur Astryx permet de récupérer les nouvelles
icônes custom apparues dans les logs du client.
"""
import glob
import io
import json
import os
import re
import shutil
import zipfile

# --- Chemins à adapter si besoin -------------------------------------------
HYTALE_ROOT = r"G:\Hytale"
ASSETS_ZIP = os.path.join(HYTALE_ROOT, r"install\release\package\game\latest\Assets.zip")
USERDATA = os.path.join(HYTALE_ROOT, "UserData")
# ---------------------------------------------------------------------------

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_ICONS = os.path.join(ROOT, "assets", "items")
OUT_JS = os.path.join(ROOT, "data", "items.js")

# Catégories (dossier Server/Item/Items/<cat>) -> libellé + filtre sur l'id
SKIP = re.compile(r"(Template|Debug|Test|Prototype|Editor)", re.I)
RULES = {
    "Ingredient": ("Ingrédients", lambda i: True),
    "Ore": ("Minerais", lambda i: re.fullmatch(r"Ore_[A-Za-z]+", i)),
    "Fish": ("Poissons", lambda i: True),
    "Food": ("Nourriture", lambda i: i.startswith("Food_")),
    "Potion": ("Potions", lambda i: i.startswith("Potion_")),
    "Plant": ("Plantes & cultures", lambda i: re.search(r"(Crop|Fruit|Seeds|Sapling|Flower|Mushroom|Berr|Herb)", i)
              and not re.search(r"(Eternal|_Branch|_Mycelium|_Trunk|Stage|_Wall|Wild_Grass|[A-Za-z]2$)", i)),
    "Wood": ("Bois", lambda i: re.fullmatch(r"Wood_[A-Za-z]+_Trunk", i)),
    "Rock": ("Pierres & gemmes", lambda i: re.fullmatch(r"Rock_(Gem_)?[A-Za-z]+", i)),
    "Soil": ("Sols", lambda i: re.fullmatch(r"Soil_[A-Za-z]+", i)),
    "Rune": ("Runes", lambda i: i.startswith("Rune_")),
    "Weapon": ("Armes", lambda i: i.startswith("Weapon_")),
    "Armor": ("Armures", lambda i: i.startswith("Armor_")),
    "Tool": ("Outils", lambda i: i.startswith("Tool_")),
}


def load_lang(z, path):
    out = {}
    try:
        text = z.read(path).decode("utf-8", "ignore")
    except KeyError:
        return out
    for line in text.splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            out[k.strip()] = v.strip()
    return out


def humanize(item_id):
    s = re.sub(r"^(Astryx_|Ingredient_|Plant_|Food_)", "", item_id)
    return s.replace("_", " ").strip()


def main():
    os.makedirs(OUT_ICONS, exist_ok=True)
    z = zipfile.ZipFile(ASSETS_ZIP)
    names = set(z.namelist())
    fr = load_lang(z, "Server/Languages/fr-FR/server.lang")
    en = load_lang(z, "Server/Languages/en-US/server.lang")

    # index id -> json (pour résoudre les Parent)
    defs = {}
    for n in names:
        m = re.match(r"Server/Item/Items/([^/]+)/(?:.*/)?([^/]+)\.json$", n)
        if m:
            defs[m.group(2)] = (m.group(1), n)

    def get_json(item_id, depth=0):
        if item_id not in defs or depth > 8:
            return {}
        try:
            data = json.loads(z.read(defs[item_id][1]).decode("utf-8", "ignore"))
        except Exception:
            return {}
        parent = data.get("Parent")
        if parent:
            base = get_json(parent, depth + 1)
            base.update(data)
            data = base
        return data

    items = []
    for item_id, (folder, _) in sorted(defs.items()):
        if folder not in RULES or SKIP.search(item_id):
            continue
        label, keep = RULES[folder]
        if not keep(item_id):
            continue
        data = get_json(item_id)
        icon = data.get("Icon") or f"Icons/ItemsGenerated/{item_id}.png"
        icon_path = "Common/" + icon
        if icon_path not in names:
            continue
        key = (data.get("TranslationProperties") or {}).get("Name", f"server.items.{item_id}.name")
        key = key.replace("server.", "", 1)
        name = fr.get(key) or en.get(key) or humanize(item_id)
        fname = os.path.basename(icon)
        dst = os.path.join(OUT_ICONS, fname)
        if not os.path.exists(dst):
            with open(dst, "wb") as f:
                f.write(z.read(icon_path))
        items.append({"id": item_id, "name": name, "cat": label, "icon": f"assets/items/{fname}"})

    # --- Icônes custom Astryx (logs du client => hash -> nom) ---------------
    mapping = {}
    for log in glob.glob(os.path.join(USERDATA, "Logs", "*client.log")):
        with open(log, encoding="utf-8", errors="ignore") as f:
            for line in f:
                m = re.search(r"cached reference to asset ([0-9a-f]{64}): \d+, (.+?)\s*$", line)
                if m:
                    mapping[m.group(2)] = m.group(1)
    seen = {i["id"] for i in items}
    for path, h in sorted(mapping.items()):
        m = re.fullmatch(r"Icons/ItemsGenerated/([^/]+)\.png", path)
        if not m:
            continue
        item_id = m.group(1)
        if item_id.startswith("AstryxSkills_") or item_id in seen:
            continue  # icônes de compétences, pas des items
        src = os.path.join(USERDATA, "CachedAssets", h[:2], h[2:])
        if not os.path.exists(src):
            continue
        shutil.copyfile(src, os.path.join(OUT_ICONS, item_id + ".png"))
        items.append({"id": item_id, "name": humanize(item_id), "cat": "Astryx (custom)",
                      "icon": f"assets/items/{item_id}.png"})

    # Les noms déjà personnalisés dans data/items-overrides.js sont gérés côté site.
    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("// Fichier généré par tools/build_items.py — ne pas éditer à la main.\n")
        f.write("// Pour renommer un item, utilisez data/items-overrides.js\n")
        f.write("window.ITEMS = ")
        json.dump(items, f, ensure_ascii=False, indent=0)
        f.write(";\n")
    cats = {}
    for i in items:
        cats[i["cat"]] = cats.get(i["cat"], 0) + 1
    print(len(items), "items", cats)


if __name__ == "__main__":
    main()
