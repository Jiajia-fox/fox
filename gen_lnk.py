import os
import pylnk3

PROJECT = r"C:\Users\fox\WorkBuddy\美食项目"
target = os.path.join(PROJECT, "index.html")
lnk_path = r"D:\食谱卡片生成器.lnk"
url_path = r"D:\食谱卡片生成器.url"

# 纯 Python 构造真正的 Windows .lnk 快捷方式(不使用 WScript.Shell COM)
pylnk3.for_file(target, lnk_path)
print("LNK written:", os.path.getsize(lnk_path), "bytes ->", lnk_path)

# 清掉之前报错的 .url
if os.path.exists(url_path):
    os.remove(url_path)
    print("Removed stale .url")

assert os.path.exists(lnk_path), "lnk 未生成"
print("VERIFY OK")
