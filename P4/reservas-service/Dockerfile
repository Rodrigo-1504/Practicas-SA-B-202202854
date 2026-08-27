FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --default-timeout=100 --retries 5 -r requirements.txt

COPY app ./app
COPY run.py .

EXPOSE 5001

CMD ["python", "run.py"]
