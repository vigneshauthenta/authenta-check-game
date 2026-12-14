import os
import argparse
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Usage:
#   python tools/compress-images.py                                   # images/showcase -> images/showcase-compressed
#   python tools/compress-images.py data/real images/real --rename image
#   python tools/compress-images.py data/fake images/ai --rename image
parser = argparse.ArgumentParser(description='Resize to max 1024px and compress images.')
parser.add_argument('input_folder', nargs='?', default=os.path.join('images', 'showcase'))
parser.add_argument('output_folder', nargs='?', default=os.path.join('images', 'showcase-compressed'))
parser.add_argument('--rename', metavar='PREFIX',
                    help='save as PREFIX-1.ext, PREFIX-2.ext, ... (in sorted source filename order)')
args = parser.parse_args()

input_folder = os.path.join(ROOT, args.input_folder)
output_folder = os.path.join(ROOT, args.output_folder)
os.makedirs(output_folder, exist_ok=True)

filenames = sorted(f for f in os.listdir(input_folder) if f.lower().endswith(('.jpg', '.jpeg', '.png')))

for idx, filename in enumerate(filenames, 1):
    ext = os.path.splitext(filename)[1].lower()
    ext = '.jpg' if ext == '.jpeg' else ext
    out_name = f'{args.rename}-{idx}{ext}' if args.rename else filename
    input_path = os.path.join(input_folder, filename)
    output_path = os.path.join(output_folder, out_name)
    try:
        with Image.open(input_path) as img:
            # Apply EXIF rotation so phone photos aren't saved sideways
            img = ImageOps.exif_transpose(img)

            # Resize if larger than 1024px (optional)
            max_size = (1024, 1024)
            img.thumbnail(max_size, Image.LANCZOS)

            # For JPEG: compress to quality=60
            if ext == '.jpg':
                img.convert('RGB').save(output_path, 'JPEG', quality=60, optimize=True)
            # For PNG: compress and reduce quality
            elif ext == '.png':
                img.save(output_path, 'PNG', optimize=True)
        print(f"Compressed: {filename} -> {out_name}")
    except Exception as e:
        print(f"Error compressing {filename}: {e}")

print("Compression complete. Compressed images are in:", output_folder)
