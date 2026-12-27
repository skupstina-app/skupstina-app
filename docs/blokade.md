# Blokade: the site doesn't open for some people

- 27 Dec 2026: Chrome on 4G showed `NET::ERR_CERT_AUTHORITY_INVALID`. The certificate was issued by "Sinkhole Intermediate CA",
  O=Whalebone: a DNS filter used by mobile operators answered instead of us. Nothing in this repo or in Cloudflare causes it.
- Check first: Chrome → icon left of the address → certificate → "Issued by". Ours are Let's Encrypt or Google Trust Services.
- Report a wrong block to `domain-report@whalebone.io` and to the operator (reported 27 Dec 2026).
- `/.well-known/security.txt` (worker.js) says how to reach us; move its `Expires` forward before 1 Dec 2027.
