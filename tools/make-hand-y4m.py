"""손 사진 1장을 크롬 가상 카메라용 Y4M(640x480, 15fps, 3초)으로 변환한다.

ffmpeg 배포본에 JPEG/PNG 디코더가 없는 환경을 위해 YUV420을 직접 기록한다.

    python3 tools/make-hand-y4m.py palm.jpg palm.y4m
"""
import sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB").resize((640, 480))
w, h = im.size
px = im.load()

y_plane = bytearray(w * h)
u_plane = bytearray((w // 2) * (h // 2))
v_plane = bytearray((w // 2) * (h // 2))

for y in range(h):
    for x in range(w):
        r, g, b = px[x, y]
        y_plane[y * w + x] = max(0, min(255, int(0.299 * r + 0.587 * g + 0.114 * b)))

for y in range(0, h, 2):
    for x in range(0, w, 2):
        r = g = b = 0
        for dy in range(2):
            for dx in range(2):
                pr, pg, pb = px[x + dx, y + dy]
                r += pr
                g += pg
                b += pb
        r, g, b = r / 4, g / 4, b / 4
        idx = (y // 2) * (w // 2) + (x // 2)
        u_plane[idx] = max(0, min(255, int(-0.169 * r - 0.331 * g + 0.5 * b + 128)))
        v_plane[idx] = max(0, min(255, int(0.5 * r - 0.419 * g - 0.081 * b + 128)))

with open(dst, "wb") as f:
    f.write(f"YUV4MPEG2 W{w} H{h} F15:1 Ip A1:1 C420jpeg\n".encode())
    for _ in range(45):
        f.write(b"FRAME\n")
        f.write(y_plane)
        f.write(u_plane)
        f.write(v_plane)
print(f"wrote {dst}")
