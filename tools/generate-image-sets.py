import os
import json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

set1_dir = os.path.join(ROOT, 'images', 'real')
set2_dir = os.path.join(ROOT, 'images', 'ai')
set1_files = sorted([f for f in os.listdir(set1_dir) if f.startswith('image-')])
set2_files = sorted([f for f in os.listdir(set2_dir) if f.startswith('image-')])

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

with open(os.path.join(ROOT, 'content', 'image-sets.json'), 'w') as f:
    json.dump({"sets": sets}, f, indent=2)

print(f"Generated {len(sets)} sets in content/image-sets.json")