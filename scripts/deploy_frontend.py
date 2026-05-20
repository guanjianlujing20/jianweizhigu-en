#!/usr/bin/env python3
"""部署前端到服务器"""
import os, sys, tarfile, base64

DIST_DIR = "/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/dist"
REMOTE_DIR = "/root/jianweizhigu/frontend/dist"

# Tar the dist directory
tar_path = "/tmp/jwzg_dist.tar.gz"
with tarfile.open(tar_path, "w:gz") as tar:
    for root, dirs, files in os.walk(DIST_DIR):
        for f in files:
            full = os.path.join(root, f)
            rel = os.path.relpath(full, DIST_DIR)
            tar.add(full, rel)

size = os.path.getsize(tar_path)
print(f"📦 前端包: {size/1024:.0f}KB")

# Write to server
with open(tar_path, "rb") as f:
    data = f.read()

encoded = base64.b64encode(data).decode()

# Write base64 to a file on the server, then decode and extract
# Step 1: Write base64 to temp file
os.system(f'ssh root@110.42.189.221 "mkdir -p {REMOTE_DIR} && echo \'{encoded}\' | base64 -d > /tmp/frontend.tar.gz 2>/dev/null && cd {REMOTE_DIR} && tar xzf /tmp/frontend.tar.gz && rm /tmp/frontend.tar.gz && ls index.html assets/ && echo DEPLOY_OK"')
print("✅ 部署完成" if "DEPLOY_OK" in open("/dev/null").read() else "⚠️ 请检查输出")

os.remove(tar_path)
