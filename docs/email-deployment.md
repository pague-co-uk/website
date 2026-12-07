# Email deployment

Deploy the website with the SMTP settings in `.env.example`; use your secret manager for any SMTP credentials. Workspace relay uses authorized server IPs instead of SMTP credentials. The app requires STARTTLS for non-implicit SMTP and validates certificates. `SMTP_EHLO_NAME` is optional; use `pague.co.uk` when appropriate. Keep the backend reachable only through trusted Nginx so clients cannot bypass the limits or supply their own trusted client IP.

The in-process limiter is a supplementary best-effort guard, not durable or shared between instances. Configure per-client and aggregate limits at the edge and size them for the relay's Workspace quota. The following is an example for a single Nginx instance, not a distributed quota across multiple proxies. Define zones in `http`:

```nginx
limit_req_zone $binary_remote_addr zone=enquiry_per_ip:10m rate=1r/m;
limit_req_zone $server_name zone=enquiry_total:1m rate=10r/m;
```

In the HTTPS server block, adapt the upstream address to your deployment:

```nginx
location = /api/enquiry {
    client_max_body_size 12k;
    limit_req zone=enquiry_per_ip burst=4 nodelay;
    limit_req zone=enquiry_total burst=10 nodelay;
    limit_req_status 429;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_pass http://127.0.0.1:3000;
}
```

If Nginx is behind a load balancer, configure the real-IP module to trust only that load balancer's known addresses and the header it overwrites; do not trust arbitrary client-provided forwarding headers. Across multiple Nginx instances use a shared edge or centralized quota system, with persistent monitoring and alerts. Add bot mitigation if abuse persists. Validate Nginx configuration before reload and protect logs from request bodies and personal data.

On delivery failure the endpoint returns a generic error and logs `enquiry_delivery_failed` with a generated correlation ID and sanitized SMTP code, numeric response code and command when available. It never logs SMTP responses, credentials or message contents. Investigate using those fields and the mail provider's logs; check outbound connectivity, authorized IPv4 and IPv6 addresses, Workspace sender permissions, relay TLS policy, DNS and certificate trust, EHLO and quota. SMTP acceptance confirms relay acceptance, not final delivery. After deployment, submit a controlled enquiry and verify receipt and Reply-To without exposing customer data. Never test with live customer data.
