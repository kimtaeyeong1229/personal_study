#!/usr/bin/env bash
# transformer-circuits 실습 컨테이너를 (다시) 만듦. 재부팅 후에도 자동으로 다시 뜸.
# Jupyter는 이 PC의 Tailscale 주소에만 열려서, 같은 tailnet의 기기에서만 접속할 수 있음.
set -euo pipefail
REPO="$HOME/workspace/transformer-circuits"
CONF="$HOME/.config/transformer-circuits"
TS_IP="$(tailscale ip -4 | head -1)"

# 컨테이너를 다시 만들어도 바뀌지 않는 Jupyter 토큰 (저장소 밖, 본인만 읽기 가능)
mkdir -p "$CONF"
if [ ! -f "$CONF/jupyter.env" ]; then
  umask 077
  echo "JUPYTER_TOKEN=$(python3 -c "import secrets; print(secrets.token_hex(24))")" > "$CONF/jupyter.env"
fi

docker build -t transformer-circuits:latest "$REPO/practice/docker"
docker rm -f transformer-circuits 2>/dev/null || true
mkdir -p "$HOME/.cache/huggingface"
docker run -d --name transformer-circuits \
  --restart unless-stopped \
  --device nvidia.com/gpu=all \
  --ipc=host \
  --env-file "$CONF/jupyter.env" \
  -p 127.0.0.1:8888:8888 \
  -p "$TS_IP":8888:8888 \
  -v "$REPO":/workspace/transformer-circuits \
  -v "$HOME/.cache/huggingface":/home/ubuntu/.cache/huggingface \
  transformer-circuits:latest
echo "Jupyter: http://$TS_IP:8888/"
