# 실습용 이미지: 원격 PC에 이미 있는 PyTorch 이미지 위에 해석 도구만 얹음
FROM pytorch/pytorch:2.13.0-cuda13.0-cudnn9-devel

ENV PIP_BREAK_SYSTEM_PACKAGES=1 PIP_NO_CACHE_DIR=1 PYTHONUNBUFFERED=1

# 이미지의 torch(CUDA 빌드)를 다른 버전으로 바꾸지 않도록 고정한 채 설치
# TransformerLens 4.0은 HookedTransformer를 없앴으므로 3.x API에 고정함
# circuit-tracer는 04_attribution_graphs의 Attribution Graph 계산에 씀
RUN printf "torch==2.13.0\ntransformer_lens<4\n" > /tmp/constraints.txt && \
    pip install -c /tmp/constraints.txt \
      transformer_lens sae_lens datasets circuit-tracer==0.5.5 \
      jupyterlab ipykernel ipywidgets nbconvert nbclient \
      matplotlib plotly pandas

# 이미지에 원래 있는 UID 1000 사용자(ubuntu)로 실행함
# 호스트의 일반 사용자도 보통 UID 1000이라, 마운트한 폴더의 파일 소유자가 바뀌지 않음
RUN mkdir -p /home/ubuntu/.cache && chown ubuntu:ubuntu /home/ubuntu/.cache
USER ubuntu
ENV HOME=/home/ubuntu
WORKDIR /workspace/transformer-circuits

EXPOSE 8888
CMD ["jupyter", "lab", "--ip=0.0.0.0", "--port=8888", "--no-browser", "--ServerApp.root_dir=/workspace/transformer-circuits"]
