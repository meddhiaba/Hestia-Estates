FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV AI_RECOMMENDER_HOST=0.0.0.0
ENV AI_RECOMMENDER_PORT=8010

RUN addgroup --system ai && adduser --system --ingroup ai --home /home/ai ai

COPY ai/ai_recommender ./ai_recommender

USER ai

EXPOSE 8010

CMD ["python3", "ai_recommender/server.py"]
