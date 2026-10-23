"""Perspective-rectify a quad from a reference photo into a flat texture.
usage: rectify.py SRC OUT W H x0 y0 x1 y1 x2 y2 x3 y3   (TL TR BR BL)"""
import sys, numpy as np
from PIL import Image, ImageEnhance
src, out = sys.argv[1], sys.argv[2]
W, H = int(sys.argv[3]), int(sys.argv[4])
q = [float(v) for v in sys.argv[5:13]]
srcpts = [(q[0],q[1]),(q[2],q[3]),(q[4],q[5]),(q[6],q[7])]
dst = [(0,0),(W,0),(W,H),(0,H)]
# solve coeffs mapping output(dst) -> input(src)
A=[];B=[]
for (x,y),(u,v) in zip(dst,srcpts):
    A.append([x,y,1,0,0,0,-u*x,-u*y]); B.append(u)
    A.append([0,0,0,x,y,1,-v*x,-v*y]); B.append(v)
c = np.linalg.solve(np.array(A),np.array(B))
im = Image.open(src).convert('RGB')
r = im.transform((W,H), Image.Transform.PERSPECTIVE, tuple(c), Image.Resampling.BICUBIC)
r = ImageEnhance.Contrast(r).enhance(1.08)
r.save(out, quality=80, method=6) if out.endswith('.webp') else r.save(out, quality=82)
print(out, r.size)
