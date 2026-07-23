import re, json

md_path = r"C:\Users\fox\Downloads\食谱网页数据库食材调料清单（可直接导入）.md"
form_path = r"C:\Users\fox\WorkBuddy\美食项目\assets\js\form.js"

md = open(md_path, encoding="utf-8").read()
rows = []
for line in md.splitlines():
    line = line.strip()
    if not line.startswith("|"):
        continue
    cells = [c.strip() for c in line.strip("|").split("|")]
    if len(cells) < 6:
        continue
    if cells[0] in ("一级分类",) or set(cells[0]) <= set("-"):
        continue
    cat_raw, name, alias, scene = cells[0], cells[3], cells[4], cells[5]
    rows.append((cat_raw, name, alias, scene))

CAT_MAP = {
    "蔬菜类": "蔬菜类",
    "菌菇&藻类": "菌菇藻类",
    "肉类": "肉类",
    "水产海鲜类": "海鲜水产类",
    "蛋类&乳制品": "蛋奶类",
    "水果类": "水果类",
    "杂粮&主食谷物类": "杂粮主食类",
    "豆制品类": "豆制品类",
    "调料类": "调料类",
}

def clean(s):
    return s.replace("\\&", "&").replace("\\", "")

data = {}
order = ["蔬菜类", "菌菇藻类", "肉类", "海鲜水产类", "蛋奶类",
         "水果类", "杂粮主食类", "豆制品类", "调料类"]
for cat_raw, name, alias, scene in rows:
    cat = CAT_MAP.get(clean(cat_raw), clean(cat_raw))
    data.setdefault(cat, []).append({
        "name": clean(name),
        "alias": clean(alias),
        "scene": clean(scene),
    })

# 补回 md 没有、但上轮已纳入的高频常用项（alias/scene 留空，搜索按名称）
EXTRA = {
    "蔬菜类": [("洋葱", ""), ("蒜苗", "")],
    "肉类": [("培根", "")],
    "海鲜水产类": [("虾仁", "")],
    "调料类": [("老抽", ""), ("胡椒粉", ""), ("蒜", ""), ("姜", ""), ("葱", "")],
}
for cat, items in EXTRA.items():
    existing = {it["name"] for it in data.get(cat, [])}
    for name, alias in items:
        if name not in existing:
            data.setdefault(cat, []).append({"name": name, "alias": alias, "scene": ""})

def js_obj(items):
    return ",\n".join(
        "      { name: %s, alias: %s, scene: %s }" % (
            json.dumps(it["name"], ensure_ascii=False),
            json.dumps(it["alias"], ensure_ascii=False),
            json.dumps(it["scene"], ensure_ascii=False),
        ) for it in items
    )

lines = ["  const INGREDIENT_PRESETS = {"]
for cat in order:
    items = data.get(cat, [])
    lines.append("    '%s': [" % cat)
    lines.append(js_obj(items))
    lines.append("    ],")
lines.append("  };")
new_block = "\n".join(lines)

src = open(form_path, encoding="utf-8").read()
pat = re.compile(r"  const INGREDIENT_PRESETS = \{[\s\S]*?\n  \};", re.M)
new_src, n = pat.subn(new_block, src)
assert n == 1, "替换命中 %d 处，异常" % n
open(form_path, "w", encoding="utf-8").write(new_src)

total = sum(len(v) for v in data.values())
print("OK 替换成功，共 %d 项，分类：%s" % (total, " / ".join(order)))
