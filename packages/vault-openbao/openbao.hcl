# Secrets vault of the development stack: holds the token of each published agent, at agent-tokens/<agent>, and the
# access of each company tool, at company-tools/<tool>. The agent deployer writes the token when it starts the agent;
# the company's chat reads it to call the agent. The IT enters the access of a tool; the factory only sees which
# values exist; the agent deployer reads them to start the agents that use the tool, the agent evaluator to evaluate
# them.
# Docs: https://openbao.org/docs/configuration/ (v2.7.3).

ui = false
api_addr = "http://openbao:8200"

listener "tcp" {
  address     = "0.0.0.0:8200"
  tls_disable = true
}

# Connection string in BAO_PG_CONNECTION_URL, set by Compose.
storage "postgresql" {}

# Auto-unseal with a key given by Compose: required by self-initialization, and no one unseals by hand.
seal "static" {
  current_key_id = "dev-1"
  current_key    = "env://BAO_STATIC_SEAL_KEY"
}

# Runs once, on an empty storage; the root token is revoked afterwards.
# Docs: https://openbao.org/docs/configuration/self-init/
initialize "agent-tokens" {
  # Version 1: the chat reads agent-tokens/<agent> with its "token" field, without the kv v2 data/ prefix.
  request "mount-agent-tokens" {
    operation = "update"
    path      = "sys/mounts/agent-tokens"
    data = {
      type    = "kv"
      options = { version = "1" }
    }
  }
}

# The agent deployer's own credential: it writes and deletes the tokens, and reads the access of the company tools to
# give each agent the access of its own tools.
initialize "agent-deployer" {
  request "manage-agent-tokens" {
    operation = "update"
    path      = "sys/policies/acl/agent-deployer"
    data = {
      policy = "path \"agent-tokens/*\" { capabilities = [\"create\", \"update\", \"read\", \"delete\"] }\npath \"company-tools/data/*\" { capabilities = [\"read\"] }"
    }
  }
  request "agent-deployer-token" {
    operation = "update"
    path      = "auth/token/create"
    data = {
      id       = "dev-agent-deployer-vault-token"
      policies = ["agent-deployer"]
      ttl      = "768h"
      # A child of the root token would be revoked with it at the end of the initialization.
      no_parent = true
    }
  }
}

# The assistant is not run by the deployer, which draws no token for it: the administrator stores the one the assistant
# is started with (BUILDER_ASSISTANT_TOKEN in compose.dev.yml).
initialize "builder-assistant" {
  request "builder-assistant-token" {
    operation = "update"
    path      = "agent-tokens/builder-assistant"
    data      = { token = "dev-builder-assistant-token" }
  }
}

# The chat API signs in with the Keycloak token of its service account and reads the tokens, never writes one.
initialize "chat-api" {
  request "enable-jwt" {
    operation = "update"
    path      = "sys/auth/jwt"
    data      = { type = "jwt" }
  }
  # Same issuer URL as the browser and the chat API. Read at initialization: OpenBao starts once Keycloak is up.
  request "trust-keycloak" {
    operation = "update"
    path      = "auth/jwt/config"
    data = {
      oidc_discovery_url = "http://keycloak.chat.local:8180/realms/agents"
      bound_issuer       = "http://keycloak.chat.local:8180/realms/agents"
    }
  }
  request "read-agent-tokens" {
    operation = "update"
    path      = "sys/policies/acl/chat-api"
    data = {
      policy = "path \"agent-tokens/*\" { capabilities = [\"read\"] }"
    }
  }
  # Only the chat API's service account: a person's token, issued for the chat API, has neither this audience
  # nor this authorized party.
  request "chat-api-role" {
    operation = "update"
    path      = "auth/jwt/role/chat-api"
    data = {
      role_type       = "jwt"
      user_claim      = "azp"
      bound_audiences = ["openbao"]
      bound_claims    = { azp = "chat-api" }
      token_policies  = ["chat-api"]
      token_ttl       = "5m"
    }
  }
}

# A known token with the chat's read-only access, for the test scenarios that stand in for the chat.
initialize "chat" {
  request "read-agent-tokens" {
    operation = "update"
    path      = "sys/policies/acl/chat"
    data = {
      policy = "path \"agent-tokens/*\" { capabilities = [\"read\"] }"
    }
  }
  request "chat-token" {
    operation = "update"
    path      = "auth/token/create"
    data = {
      id        = "dev-chat-vault-token"
      policies  = ["chat"]
      ttl       = "768h"
      no_parent = true
    }
  }
}

# One entry per company tool, one key per variable of its toolset. Version 2: its subkeys endpoint gives the names of
# the keys without their values.
initialize "company-tools" {
  request "mount-company-tools" {
    operation = "update"
    path      = "sys/mounts/company-tools"
    data = {
      type    = "kv"
      options = { version = "2" }
    }
  }
}

# The factory blocks a publication whose tool misses a value: it reads which keys exist, never a value.
initialize "factory-api" {
  request "read-company-tool-keys" {
    operation = "update"
    path      = "sys/policies/acl/factory-api"
    data = {
      policy = "path \"company-tools/subkeys/*\" { capabilities = [\"read\"] }"
    }
  }
  request "factory-api-token" {
    operation = "update"
    path      = "auth/token/create"
    data = {
      id        = "dev-factory-api-vault-token"
      policies  = ["factory-api"]
      ttl       = "768h"
      no_parent = true
    }
  }
}

# The agent evaluator gives an agent under evaluation the access of its company tools: it reads them, as the agent
# deployer does, and nothing else.
initialize "agent-evaluator" {
  request "read-company-tool-access" {
    operation = "update"
    path      = "sys/policies/acl/agent-evaluator"
    data = {
      policy = "path \"company-tools/data/*\" { capabilities = [\"read\"] }"
    }
  }
  request "agent-evaluator-token" {
    operation = "update"
    path      = "auth/token/create"
    data = {
      id        = "dev-agent-evaluator-vault-token"
      policies  = ["agent-evaluator"]
      ttl       = "768h"
      no_parent = true
    }
  }
}

# A known token with the IT's access to the company tools, for the test scenarios that stand in for the IT: it enters
# and removes values without reading them.
initialize "it" {
  request "enter-company-tool-access" {
    operation = "update"
    path      = "sys/policies/acl/it"
    data = {
      policy = "path \"company-tools/data/*\" { capabilities = [\"create\", \"update\"] }\npath \"company-tools/metadata/*\" { capabilities = [\"delete\"] }"
    }
  }
  request "it-token" {
    operation = "update"
    path      = "auth/token/create"
    data = {
      id        = "dev-it-vault-token"
      policies  = ["it"]
      ttl       = "768h"
      no_parent = true
    }
  }
}
