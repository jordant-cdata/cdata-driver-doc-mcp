# peppy-pebble

An MCP server that fetches and parses [CData driver documentation](https://cdn.cdata.com/help/) to answer questions about connection parameters, requirements, capabilities, and limitations across drivers and editions.

## Tools

| Tool | Description |
|------|-------------|
| `list_datasources` | List all known CData datasource codes and names |
| `get_doc_index` | Fetch the full page index for a driver (edition + datasource) |
| `get_doc_page` | Fetch the content of a specific documentation page |
| `search_doc_pages` | Search pages by keyword and return matching content |

## Installation

### 1. Clone and build

```bash
git clone <repository-url>
cd peppy-pebble
npm install
npm run build
```

### 2. Add to Claude Code

Add the following to your MCP configuration file:

- **macOS / Linux:** `~/.claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "peppy-pebble": {
      "command": "node",
      "args": ["/absolute/path/to/peppy-pebble/dist/index.js"]
    }
  }
}
```

Replace `/absolute/path/to/peppy-pebble` with the actual path where you cloned the repository.

### 3. Restart Claude

Restart Claude Code (or Claude Desktop) to load the new MCP server.

## Usage examples

Once installed, you can ask Claude questions like:

- *"What connection parameters does the Couchbase JDBC driver support?"*
- *"How do I configure SSL for the Amazon Athena JDBC driver?"*
- *"What authentication schemes are available for the Salesforce ADO.NET provider?"*
- *"List all connection string options for the Snowflake ODBC driver."*

## Supported editions

| Code | Edition |
|------|---------|
| `ado` | ADO.NET |
| `jdbc` | JDBC |
| `odbc` | ODBC |
| `xls` | Excel Add-In |
| `py` | Python Connector |
| `mcp` | MCP |
| `rssis` | SSIS |
| `powerbi` | Power BI |

## Requirements

- Node.js 18 or later (uses native `fetch`)
