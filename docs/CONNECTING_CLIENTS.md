# Connecting to the Azure DevOps MCP Server

This guide explains how to connect various MCP clients to your locally running Azure DevOps MCP server.

## Prerequisites

Ensure you have built the project:

```bash
npm run build
```

This generates the `dist/index.js` file required to run the server.

## Authentication Methods

The server supports two main authentication methods:

1.  **Global Token (Recommended for automation/testing)**: Set the `ADO_MCP_AUTH_TOKEN` environment variable with your Azure DevOps Personal Access Token (PAT).
2.  **Interactive Login**: By default, the server will prompt you to log in via a browser if no token is provided.

For the examples below, replace `<ADO_ORG>` with your Azure DevOps organization name (e.g., `contoso`).

---

## 1. MCP Inspector (Testing)

The `@modelcontextprotocol/inspector` is a web-based tool for testing your server's capabilities.

**Command:**

```bash
# With Token (Linux/macOS)
export ADO_MCP_AUTH_TOKEN="your_pat_here"
npx @modelcontextprotocol/inspector node dist/index.js <ADO_ORG> -a envvar

# With Token (Windows PowerShell)
$env:ADO_MCP_AUTH_TOKEN="your_pat_here"
npx @modelcontextprotocol/inspector node dist/index.js <ADO_ORG> -a envvar

# Interactive Login
npx @modelcontextprotocol/inspector node dist/index.js <ADO_ORG>
```

After running the command, open the URL displayed in your terminal (e.g., `http://localhost:5173`) to interact with the tools.

---

## 2. Claude Desktop App

Configure Claude Desktop to use your local server by editing the `claude_desktop_config.json` file.

**File Location:**
*   **Linux**: `~/.config/Claude/claude_desktop_config.json`
*   **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
*   **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

**Configuration:**

```json
{
  "mcpServers": {
    "azure-devops-local": {
      "command": "node",
      "args": [
        "/absolute/path/to/azure-devops-mcp/dist/index.js",
        "<ADO_ORG>",
        "-a",
        "envvar"
      ],
      "env": {
        "ADO_MCP_AUTH_TOKEN": "your_pat_here"
      }
    }
  }
}
```

> **Note:** Replace `/absolute/path/to/...` with the full path to your project directory.

---

## 3. VS Code MCP Extension

Configure the VS Code MCP extension by creating or editing the `.vscode/mcp.json` file in your workspace.

**Configuration:**

```json
{
  "mcpServers": {
    "azure-devops-local": {
      "command": "node",
      "args": [
        "${workspaceFolder}/dist/index.js",
        "<ADO_ORG>",
        "-a",
        "envvar"
      ],
      "env": {
        "ADO_MCP_AUTH_TOKEN": "your_pat_here"
      }
    }
  }
}
```

After saving, reload the MCP servers in VS Code.

---

## Troubleshooting

*   **Authentication Errors**: Verify your PAT is valid and has the necessary scopes (Code, build, release, etc.).
*   **Path Issues**: Ensure you are using absolute paths in configuration files.
*   **Server Not Found**: confirm `npm run build` completed successfully and `dist/index.js` exists.
