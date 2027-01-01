Голоса для новых фраз (`api/voice.mjs`), все модели Piper:
- `m.onnx`, `f.onnx`: kk_KZ iseke и raya (x_low). Данные ISSAI KazakhTTS, CC BY 4.0. Релиз v0.0.2 проекта rhasspy/piper.
- `r.onnx`: ru_RU dmitri (medium). Набор данных CC0.

Веса ужаты вдвое программой `tools/shrink-voice.py`. Готовые темы озвучены заранее более качественными моделями,
см. `tools/make-audio.py` и `tools/make-audio-women.py`.
