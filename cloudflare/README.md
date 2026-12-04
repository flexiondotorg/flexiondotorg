# Cloudflare

This directory is the record of the Cloudflare resources that this repository owns. Change them here, not in the dashboard.

| Resource | Tool | Where |
| --- | --- | --- |
| `wimpys-world` Worker on the `wimpys.world` custom domain | Wrangler | [`wrangler.jsonc`](../wrangler.jsonc), deployed by Cloudflare Workers Builds or `just publish` |
| `wimpys.world` redirect rules: `www` to the apex, `links` to `/#links`, `blog.wimpys.world` to `/blog` | OpenTofu | [`tofu/redirects.tf`](tofu/redirects.tf) |
| `wimpysworld.info` and `wimpysworld.link` redirects to `https://wimpys.world/#links` | OpenTofu | [`tofu/redirects.tf`](tofu/redirects.tf) |
| `wimpysworld.io` redirect to `https://wimpys.world/` | OpenTofu | [`tofu/redirects.tf`](tofu/redirects.tf) |

DNS, zone settings, and Email Routing live in `wimpysworld/nix-config` under `cloudflare/`.

## Everyday use

Run the recipes from the repository root, inside the development shell:

```sh
just cloudflare-plan
just cloudflare-apply
```

`cloudflare-apply` shows the plan and asks for confirmation before it changes anything.

## What OpenTofu does not manage

The `wimpys-world` Worker and its custom domain stay with Wrangler, because Workers Builds deploys them from `wrangler.jsonc`. Recreate them with `just publish`.

## Secrets

The recipes read `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from `~/.config/sops-nix/secrets/`, which Home Manager renders from sops in `wimpysworld/nix-config`. They derive the state bucket's S3 credentials from the token: the access key is the token ID, and the secret is the SHA-256 of the token value.

State lives in the private `wimpysworld-tofu-state` R2 bucket under `flexiondotorg/terraform.tfstate`. It is not encrypted client-side, because it holds nothing that the API token cannot already read.

## History

The configuration was written from the live account, and the first apply on 4 December 2026 imported the four rulesets with no changes.
