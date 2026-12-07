"""Embed the WordPress plugin source files into mobile-app/www/plugin_bundle.js."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLUGIN_DIR = os.path.join(ROOT, "wordpress-plugin", "meta-ai-marketing-connector")
OUT_PATH = os.path.join(ROOT, "mobile-app", "www", "plugin_bundle.js")

with open(os.path.join(PLUGIN_DIR, "meta-ai-marketing-connector.php"), "r", encoding="utf-8") as f:
    php_src = f.read()

with open(os.path.join(PLUGIN_DIR, "readme.txt"), "r", encoding="utf-8") as f:
    readme_src = f.read()

payload = {"php": php_src, "readme": readme_src}
with open(OUT_PATH, "w", encoding="utf-8") as f:
    f.write("// Auto-generated from wordpress-plugin/meta-ai-marketing-connector\n")
    f.write("window.META_AI_PLUGIN_TEMPLATE = ")
    json.dump(payload, f, ensure_ascii=False)
    f.write(";\n")

print(f"Synced plugin template -> {OUT_PATH}")
