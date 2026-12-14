import os
import re
import json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Rebuilds content/image-sets.json (rounds of 3 real + 7 AI) and the
# content/real-images.json / content/ai-images.json lists the service worker caches.
set1_dir = os.path.join(ROOT, 'images', 'real')
set2_dir = os.path.join(ROOT, 'images', 'ai')


def image_number(filename):
    match = re.search(r'(\d+)', filename)
    return int(match.group(1)) if match else 0


set1_files = sorted([f for f in os.listdir(set1_dir) if f.startswith('image-')], key=image_number)
set2_files = sorted([f for f in os.listdir(set2_dir) if f.startswith('image-')], key=image_number)

num_sets = min(len(set1_files) // 3, len(set2_files) // 7)
sets = []
used_set1 = set()
used_set2 = set()

for set_id in range(1, num_sets + 1):
    set1_imgs = []
    set2_imgs = []
    # Pick 3 unused real images
    for f in set1_files:
        if f not in used_set1:
            set1_imgs.append(f)
            used_set1.add(f)
        if len(set1_imgs) == 3:
            break
    # Pick 7 unused AI images
    for f in set2_files:
        if f not in used_set2:
            set2_imgs.append(f)
            used_set2.add(f)
        if len(set2_imgs) == 7:
            break
    # Compose set
    images = [{"path": f"images/real/{img}", "type": "real"} for img in set1_imgs] + \
             [{"path": f"images/ai/{img}", "type": "ai"} for img in set2_imgs]
    sets.append({"id": set_id, "images": images})

content_dir = os.path.join(ROOT, 'content')
with open(os.path.join(content_dir, 'image-sets.json'), 'w') as f:
    json.dump({"sets": sets}, f, indent=2)
with open(os.path.join(content_dir, 'real-images.json'), 'w') as f:
    json.dump([f"images/real/{img}" for img in set1_files], f, indent=2)
with open(os.path.join(content_dir, 'ai-images.json'), 'w') as f:
    json.dump([f"images/ai/{img}" for img in set2_files], f, indent=2)

print(f"Generated {len(sets)} sets in content/image-sets.json")
print(f"Listed {len(set1_files)} real and {len(set2_files)} AI images in content/real-images.json and content/ai-images.json")
