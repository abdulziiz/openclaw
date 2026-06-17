import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { resolveSaudiLegalRagConfig } from "./src/config.js";
import { createLegalIngestTool } from "./src/ingest-tool.js";
import { createLegalSearchTool } from "./src/search-tool.js";

export default definePluginEntry({
  id: "saudi-legal-rag",
  name: "Saudi Legal RAG",
  description:
    "مساعد قانوني سعودي يستوعب الأنظمة واللوائح من البوابة القانونية ويجيب بإسناد واضح إلى المصدر.",
  register(api) {
    const config = resolveSaudiLegalRagConfig(api.pluginConfig ?? {});
    api.registerTool(createLegalIngestTool(config), { name: "legal_ingest" });
    api.registerTool(createLegalSearchTool(config), { name: "legal_search" });
  },
});
