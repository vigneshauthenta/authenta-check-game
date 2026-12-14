import os
import json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

folder = os.path.join(ROOT, 'images', 'showcase')
files = sorted(os.listdir(folder))
output = []

for idx, filename in enumerate(files, 1):
    ext = os.path.splitext(filename)[1]
    output.append(f"images/showcase/showcase-{idx}{ext}")

with open(os.path.join(ROOT, 'content', 'showcase-images.json'), 'w') as f:
    json.dump(output, f, indent=2)

print("JSON with showcase image paths written to content/showcase-images.json.")