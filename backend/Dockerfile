FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential libgomp1 gcc g++ && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

# Install packages one group at a time to avoid OOM kills
RUN pip install --no-cache-dir numpy==1.26.4
RUN pip install --no-cache-dir pandas==2.2.2
RUN pip install --no-cache-dir scikit-learn==1.4.2
RUN pip install --no-cache-dir statsmodels==0.14.2
RUN pip install --no-cache-dir fastapi==0.111.0 uvicorn[standard]==0.29.0 \
    sqlalchemy==2.0.30 pydantic==2.7.1 python-multipart==0.0.9

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
