# 실습

노션에 정리한 글마다 하나씩 만든 실습 노트북임.

| 폴더 | 글 | 노트북 | 모델 |
|---|---|---|---|
| `00_mathematical_framework/` | A Mathematical Framework (Dec 2021) | `00_reading_weights_attn_only_2l.ipynb` | `attn-only-2l` |
| `01_activation_patching/` | Activation Patching (Mar 2022) | `00_ioi_circuit_gpt2_small.ipynb` | GPT-2 Small |
| `02_sparse_autoencoders/` | Superposition & SAE (Sep 2022) | `00_sae_features_gpt2_small.ipynb` | GPT-2 Small + `gpt2-small-res-jb` SAE |
| `03_probes_steering/` | Probe & Steering (Oct 2024) | `00_probe_and_steering_gpt2_small.ipynb` | GPT-2 Small + `gpt2-small-res-jb` SAE |
| `04_crosscoders/` | CrossCoder & Model Diffing (Oct 2024) | `00_crosscoder_model_diffing_gpt2_small.ipynb` | GPT-2 Small + `lvwerra/gpt2-imdb` |
| `05_attribution_graphs/` | Transcoder & Attribution Graph (Mar 2025) | `00_circuit_tracing_qwen3_0.6b.ipynb` | Qwen3-0.6B + `mwhanna/qwen3-0.6b-transcoders-lowl0` |
| `06_qk_tracing/` | QK Tracing & HeadVis (Apr 2025) | `00_qk_attribution_and_headvis_gpt2_small.ipynb` | GPT-2 Small + `gpt2-small-res-jb` SAE |
| `07_lenses/` | Natural Language Autoencoder (May 2026) 중 Lens 부분 | `00_logit_tuned_jacobian_lens_gpt2_small.ipynb` | GPT-2 Small |

- 폴더 번호는 공부한 순서, 폴더 안의 노트북 번호는 진행 순서임
- `05_attribution_graphs`는 transcoder 가중치를 약 19GB 내려받고, GPU 메모리를 10GB 넘게 씀
- Natural Language Autoencoder는 대상 모델 크기의 LLM 두 개를 강화학습해야 해서 실습에서 뺐음
- `04_crosscoders`는 crosscoder를 노트북 안에서 직접 학습해서, RTX 4070 Ti Super 기준 실행에 약 11분 걸림
- 실습 환경 설정은 `docker/`에 있음

## 환경

- 원격 PC에서 `transformer-circuits` 컨테이너가 상시로 돎 (`--restart unless-stopped`, GPU 연결)
- 이 저장소가 컨테이너의 `/workspace/transformer-circuits`에 마운트되어 있어, 노트북을 고치면 바로 반영됨
- Hugging Face 캐시는 호스트의 `~/.cache/huggingface`를 같이 씀
- TransformerLens 4.0은 `HookedTransformer`를 없앴으므로 3.x에 고정함
- 이미지를 다시 만들거나 컨테이너를 새로 띄울 때는 `practice/docker/run.sh`를 실행함

## 쓰는 법

Jupyter Lab은 원격 PC의 Tailscale 주소 8888번 포트에 열려 있어서, 같은 tailnet의 맥에서 브라우저로 바로 접속함.

- 주소는 `http://<원격 PC의 Tailscale IP>:8888/` 이고, `tailscale ip -4`로 확인함
- 처음 접속할 때 토큰을 한 번 넣으면 브라우저가 기억함
- 토큰은 저장소 밖 `~/.config/transformer-circuits/jupyter.env`에 있고, 컨테이너를 다시 만들어도 바뀌지 않음

```bash
cut -d= -f2 ~/.config/transformer-circuits/jupyter.env   # 원격 PC에서 토큰 확인
```

부팅 직후 Docker가 Tailscale보다 먼저 뜨면 포트를 못 열 수 있어서, crontab의 `@reboot`가 `docker/start-after-tailscale.sh`로 컨테이너를 다시 시작함.

노트북을 화면 없이 처음부터 끝까지 돌릴 때:

```bash
docker exec -w /workspace/transformer-circuits/practice/00_mathematical_framework transformer-circuits \
  jupyter nbconvert --to notebook --execute --inplace 00_reading_weights_attn_only_2l.ipynb
```
