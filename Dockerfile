FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends iputils-ping && rm -rf /var/lib/apt/lists/*
RUN useradd --system --uid 10001 --create-home dnscontrol
WORKDIR /app
COPY . /app
RUN mkdir -p /data && chown -R dnscontrol:dnscontrol /data /app
USER dnscontrol
EXPOSE 53/udp 53/tcp 8080/tcp
CMD ["python", "app.py", "--no-open", "--web-host", "0.0.0.0", "--db", "/data/dns-control.db"]
