#!/usr/bin/env python3
"""部署前端到服务器"""
import os
import subprocess
import sys
import tarfile

DIST_DIR = "/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/dist"
REMOTE_DIR = "/root/jianweizhigu/frontend/dist"
SERVER = "root@110.42.189.221"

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

try:
    subprocess.run(["scp", tar_path, f"{SERVER}:/tmp/frontend.tar.gz"], check=True)
    subprocess.run(
        [
            "ssh",
            SERVER,
            (
                f"mkdir -p {REMOTE_DIR} && "
                f"cd {REMOTE_DIR} && "
                "tar xzf /tmp/frontend.tar.gz && "
                "rm /tmp/frontend.tar.gz && "
                "test -f index.html && test -d assets"
            ),
        ],
        check=True,
    )
except subprocess.CalledProcessError as exc:
    print("⚠️ 部署失败，请检查输出")
    sys.exit(exc.returncode)
finally:
    os.remove(tar_path)

print("✅ 部署完成")
