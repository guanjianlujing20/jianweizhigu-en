#!/bin/bash
# 同步代码到服务器
# 用法: ./scripts/sync.sh [backend|seed_data|all]

set -e

SERVER="root@110.42.189.221"
REMOTE_DIR="/root/jianweizhigu"
LOCAL_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "📤 同步代码到服务器..."

if [ "$1" == "backend" ] || [ "$1" == "all" ] || [ -z "$1" ]; then
  echo "  → 同步 backend..."
  rsync -avz --delete \
    --exclude '.env' \
    --exclude '__pycache__' \
    --exclude '*.pyc' \
    --exclude '.venv' \
    "$LOCAL_DIR/backend/" \
    "$SERVER:$REMOTE_DIR/backend/"
fi

if [ "$1" == "seed_data" ] || [ "$1" == "all" ] || [ -z "$1" ]; then
  echo "  → 同步 seed_data..."
  rsync -avz \
    "$LOCAL_DIR/backend/seed_data/" \
    "$SERVER:$REMOTE_DIR/backend/seed_data/"
fi

if [ "$1" == "scripts" ] || [ "$1" == "all" ] || [ -z "$1" ]; then
  echo "  → 同步 scripts..."
  rsync -avz \
    "$LOCAL_DIR/scripts/" \
    "$SERVER:$REMOTE_DIR/scripts/"
fi

echo "✅ 同步完成!"

# 如果传了 restart 参数，重启服务
if [ "$2" == "restart" ]; then
  echo "🔄 重启服务..."
  ssh "$SERVER" "systemctl restart jianweizhigu 2>/dev/null || (fuser -k 8001/tcp 2>/dev/null || true; sleep 2; cd $REMOTE_DIR/backend && setsid -f python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8001 </dev/null > /tmp/backend.log 2>&1)"
fi
