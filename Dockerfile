FROM python:3.13-slim
WORKDIR /lib
COPY . .
RUN python3 test/test.py
EXPOSE 8000
USER nobody
CMD ["python3", "-m", "http.server", "8000"]
