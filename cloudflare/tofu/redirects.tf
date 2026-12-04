# Redirect rules for wimpys.world and the parked domains that point at it.
# Each zone has one http_request_dynamic_redirect ruleset.
locals {
  wimpys_world_zone_id = "0d4eb01a999804fb05ea15daf74d3387"

  # Parked domains: one rule that sends the apex and www to a fixed URL.
  parked_redirects = {
    "wimpysworld.info" = {
      zone_id     = "8465d11577cafbce05906e5422fce3e0"
      ruleset_id  = "f62b84b0b18f4b71813d4e5e4935cd1c"
      ref         = "49d5c755974f4a86adfa54524f8d133c"
      description = "Redirect wimpysworld.info to wimpys.world/#links"
      rule        = "Redirect wimpysworld.info to wimpys.world/#links"
      target      = "https://wimpys.world/#links"
    }
    "wimpysworld.link" = {
      zone_id     = "989a76a9f7bc661879019a63910d083d"
      ruleset_id  = "424a54e857a04c9389210ba58922abd6"
      ref         = "59c0b249ae3249bba22c0cc1bf89aa6c"
      description = "Redirect wimpysworld.link to links.wimpys.world"
      rule        = "Redirect wimpysworld.link to wimpys.world/#links"
      target      = "https://wimpys.world/#links"
    }
    "wimpysworld.io" = {
      zone_id     = "f5a441213b59c25092a5c4ca27577aa9"
      ruleset_id  = "9ac7c2c26cf34829ba2b5b9332d2d2a4"
      ref         = "3b76c8fbcd5f4f1fa271b32b26a4dc53"
      description = "Redirect wimpysworld.io to wimpys.world"
      rule        = "Redirect wimpysworld.io to wimpys.world"
      target      = "https://wimpys.world/"
    }
  }
}

resource "cloudflare_ruleset" "wimpys_world_redirects" {
  zone_id = local.wimpys_world_zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_request_dynamic_redirect"

  rules = [
    {
      ref         = "67f22854ea8e4553b09b294707bf857b"
      description = "Redirect links.wimpys.world to wimpys.world Links deck"
      expression  = "(http.host eq \"links.wimpys.world\")"
      action      = "redirect"
      enabled     = true
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = false
          target_url            = { value = "https://wimpys.world/#links" }
        }
      }
    },
    {
      ref         = "fc46c04dcfc54a77adc64874553aff27"
      description = "Redirect www.wimpys.world to wimpys.world"
      expression  = "(http.host eq \"www.wimpys.world\")"
      action      = "redirect"
      enabled     = true
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = true
          target_url            = { expression = "concat(\"https://wimpys.world\", http.request.uri.path)" }
        }
      }
    },
    {
      ref         = "95705c763cc14fcf81f9b2283d31d572"
      description = "Redirect blog.wimpys.world to wimpys.world/blog"
      expression  = "(http.host eq \"blog.wimpys.world\")"
      action      = "redirect"
      enabled     = true
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = true
          target_url            = { expression = "concat(\"https://wimpys.world/blog\", http.request.uri.path)" }
        }
      }
    },
  ]
}

resource "cloudflare_ruleset" "parked_redirects" {
  for_each    = local.parked_redirects
  zone_id     = each.value.zone_id
  name        = "default"
  description = each.value.description
  kind        = "zone"
  phase       = "http_request_dynamic_redirect"

  rules = [{
    ref         = each.value.ref
    description = each.value.rule
    expression  = "(http.host in {\"${each.key}\" \"www.${each.key}\"})"
    action      = "redirect"
    enabled     = true
    action_parameters = {
      from_value = {
        status_code           = 301
        preserve_query_string = false
        target_url            = { value = each.value.target }
      }
    }
  }]
}
