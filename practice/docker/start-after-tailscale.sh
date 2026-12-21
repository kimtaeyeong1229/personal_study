#!/usr/bin/env bash
# 부팅 직후 Docker가 Tailscale보다 먼저 뜨면 Tailscale 주소에 포트를 못 열어 컨테이너가 멈춰 있을 수 있음.
# crontab @reboot에서 Tailscale 주소가 생길 때까지 기다렸다가 컨테이너를 시작함.
for _ in $(seq 1 60); do
  ip -4 addr show tailscale0 2>/dev/null | grep -q "inet " && break
  sleep 5
done
docker start transformer-circuits >/dev/null 2>&1 || true
