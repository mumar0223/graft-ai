/**
 * Shared grounding and Markdown formatting instructions injected into all Graft sub-agents
 * so responses rely exclusively on real repository files and render with clean GFM + Shiki blocks.
 */
export function buildGroundedRulesBlock(groundedContext?: string): string {
  const groundSection = groundedContext
    ? `\n\n${groundedContext}\n`
    : `\n\n[No live file snippets were supplied; state clearly if source inspection is needed instead of guessing.]\n`;

  return `${groundSection}
STRICT GROUNDING & FORMATTING RULES:
1. ZERO HALLUCINATION: Cite ONLY real file paths, line numbers, package names, dependencies, and symbols that actually appear in the VERIFIED REPOSITORY METADATA, RECORDED FINDINGS, and RETRIEVED SOURCE CODE above.
2. NEVER invent or assume frameworks, SDKs, or packages (e.g. LangChain, Pydantic, OpenAI v0, Django, Flask, Next.js pages router) unless you directly observe them in \`package.json\` or the retrieved source files above.
3. FORMATTING: Use standard GitHub-Flavored Markdown tables (\`| Column | Column |\`). NEVER draw ASCII box tables using \`+---+---+\` or \`|...|\` inside fenced code blocks.
4. CODE & DIFFS: Tag every fenced code block with its real language (e.g. \`\`\`ts, \`\`\`tsx, \`\`\`json, \`\`\`diff). In \`\`\`mermaid diagrams, wrap node labels containing spaces or symbols in double quotes (\`nodeA["label"]\`).`;
}

