/**
 * Language snippet-coverage report.
 *
 * Measures how well each client language is covered across the multi-language
 * documentation pages. A "multi-language page" is any .mdx article (not a
 * partial) that declares `supported_languages` in its frontmatter; each such
 * page pulls one `content/_<name>-<lang>.mdx` partial per declared language and
 * wraps it in <LanguageContent language="...">.
 *
 * Two dimensions are reported per language:
 *   1. Page coverage  - how many multi-language pages offer the language
 *                       (from `supported_languages`, cross-checked against the
 *                       actual partial files on disk).
 *   2. Snippet depth  - how many fenced code blocks live inside that language's
 *                       partials, and the average per page.
 * Plus a gap list: pages that offer C# but are missing the language.
 *
 * C# is effectively the 100% baseline; every other language is measured against
 * the set of pages that already offer C#.
 *
 * Output (under --out, default scripts/../reports/language-coverage/, gitignored):
 *   latest.json - machine-readable snapshot of this run
 *   latest.md   - human-readable report, incl. delta vs previous run
 *
 * Both files are overwritten on every run. The run reads the PREVIOUS
 * latest.json (if any) before overwriting it, so the Markdown report shows what
 * changed since you last ran it - which is what makes a weekly/monthly cadence
 * useful.
 *
 * Usage:
 *   node scripts/report-language-coverage.js
 *   node scripts/report-language-coverage.js --sections docs,versioned_docs/version-7.1
 *   node scripts/report-language-coverage.js --out reports/language-coverage
 *   node scripts/report-language-coverage.js --print        (console only, writes nothing)
 */

const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

// Canonical client languages, in display order. Keys match the tokens used in
// `supported_languages` and in partial filenames (_<name>-<key>.mdx).
const LANGUAGES = [
    { key: "csharp", label: "C#" },
    { key: "java", label: "Java" },
    { key: "nodejs", label: "Node.js" },
    { key: "python", label: "Python" },
    { key: "php", label: "PHP" },
];
const LANG_KEYS = LANGUAGES.map((l) => l.key);
const BASELINE = "csharp";

const REPO_ROOT = path.join(__dirname, "..");

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
    const args = { sections: ["docs"], out: null, print: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === "--sections") {
            args.sections = (argv[++i] || "").split(",").map((s) => s.trim()).filter(Boolean);
        } else if (a === "--out") {
            args.out = argv[++i];
        } else if (a === "--print") {
            args.print = true;
        } else if (a === "--help" || a === "-h") {
            console.log(
                "Usage: node scripts/report-language-coverage.js " +
                    "[--sections docs,versioned_docs/version-7.1] [--out <dir>] [--print]",
            );
            process.exit(0);
        }
    }
    return args;
}

// ---------------------------------------------------------------------------
// Filesystem helpers
// ---------------------------------------------------------------------------

/** Recursively collect every .mdx file under `dir`. */
function collectMdx(dir, acc) {
    let entries;
    try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
        return acc;
    }
    for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (entry.name === "node_modules" || entry.name === ".git") continue;
            collectMdx(full, acc);
        } else if (entry.isFile() && entry.name.endsWith(".mdx")) {
            acc.push(full);
        }
    }
    return acc;
}

/** Extract and parse the YAML frontmatter block. Returns {} when absent/invalid. */
function readFrontmatter(content) {
    if (!content.startsWith("---")) return {};
    const end = content.indexOf("\n---", 3);
    if (end === -1) return {};
    const block = content.slice(3, end).replace(/^\r?\n/, "");
    try {
        const parsed = yaml.load(block);
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

/**
 * Count fenced code blocks in MDX source by toggling in/out of fences, so a
 * block is counted once regardless of whether the opening fence carries a
 * language tag. Only ``` fences are considered (the convention in this repo).
 */
function countCodeFences(content) {
    let count = 0;
    let inFence = false;
    for (const line of content.split("\n")) {
        if (line.trimStart().startsWith("```")) {
            if (!inFence) count++;
            inFence = !inFence;
        }
    }
    return count;
}

/** Language suffix of a partial filename, e.g. _foo-python.mdx -> "python". */
function partialLanguage(basename) {
    if (!basename.startsWith("_") || !basename.endsWith(".mdx")) return null;
    const stem = basename.slice(0, -".mdx".length);
    for (const key of LANG_KEYS) {
        if (stem.endsWith(`-${key}`)) return key;
    }
    return null;
}

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

function analyze(sections) {
    const files = [];
    for (const section of sections) {
        collectMdx(path.join(REPO_ROOT, section), files);
    }

    // Per-language running totals.
    const perLang = {};
    for (const key of LANG_KEYS) {
        perLang[key] = { pages: 0, partialFiles: 0, snippets: 0 };
    }

    const pages = []; // { file, languages: Set }
    let partialSnippetFilesMissing = 0;

    for (const file of files) {
        const base = path.basename(file);
        const content = fs.readFileSync(file, "utf8");

        const lang = partialLanguage(base);
        if (lang) {
            // It's a language partial: contributes partial-file + snippet counts.
            perLang[lang].partialFiles++;
            perLang[lang].snippets += countCodeFences(content);
            continue;
        }

        // It's a regular article. Only multi-language ones matter.
        const fm = readFrontmatter(content);
        const declared = Array.isArray(fm.supported_languages) ? fm.supported_languages : null;
        if (!declared) continue;

        const langs = new Set(declared.filter((l) => LANG_KEYS.includes(l)));
        if (langs.size === 0) continue;

        pages.push({ file: path.relative(REPO_ROOT, file).split(path.sep).join("/"), languages: langs });
        for (const key of langs) perLang[key].pages++;
    }

    const totalPages = pages.length;
    const baselinePages = pages.filter((p) => p.languages.has(BASELINE));

    // Gap list: pages that have the C# baseline but lack language X.
    const gaps = {};
    for (const key of LANG_KEYS) {
        if (key === BASELINE) continue;
        gaps[key] = baselinePages
            .filter((p) => !p.languages.has(key))
            .map((p) => p.file)
            .sort();
    }

    const languages = LANGUAGES.map(({ key, label }) => {
        const d = perLang[key];
        const pct = totalPages ? (d.pages / totalPages) * 100 : 0;
        return {
            key,
            label,
            pages: d.pages,
            pagesPct: Number(pct.toFixed(1)),
            partialFiles: d.partialFiles,
            snippets: d.snippets,
            avgSnippetsPerPage: d.pages ? Number((d.snippets / d.pages).toFixed(2)) : 0,
            missingVsBaseline: key === BASELINE ? 0 : gaps[key].length,
            declaredVsPartialMismatch: d.pages !== d.partialFiles,
        };
    });

    return {
        generatedAt: new Date().toISOString(),
        sections,
        totals: {
            multiLanguagePages: totalPages,
            baselinePages: baselinePages.length,
            baselineLanguage: BASELINE,
        },
        languages,
        gaps,
    };
}

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

function pad(str, width) {
    str = String(str);
    return str.length >= width ? str : str + " ".repeat(width - str.length);
}

function consoleSummary(snapshot) {
    const { totals, languages } = snapshot;
    console.log(`\nLanguage snippet coverage  (${snapshot.sections.join(", ")})`);
    console.log(`Multi-language pages: ${totals.multiLanguagePages}\n`);
    console.log(
        pad("Language", 10) + pad("Pages", 8) + pad("Cover", 8) + pad("Snippets", 10) + pad("Avg/pg", 8) + "Missing vs C#",
    );
    for (const l of languages) {
        console.log(
            pad(l.label, 10) +
                pad(l.pages, 8) +
                pad(`${l.pagesPct}%`, 8) +
                pad(l.snippets, 10) +
                pad(l.avgSnippetsPerPage, 8) +
                (l.key === BASELINE ? "-" : l.missingVsBaseline),
        );
    }
    console.log("");
}

function bar(pct, width = 20) {
    const filled = Math.round((pct / 100) * width);
    return "█".repeat(filled) + "░".repeat(width - filled);
}

function fmtDelta(n) {
    if (n === 0 || n === undefined || n === null) return "±0";
    return n > 0 ? `+${n}` : `${n}`;
}

function buildMarkdown(snapshot, previous, outDir) {
    const { totals, languages, gaps } = snapshot;
    const prevByKey = {};
    if (previous && Array.isArray(previous.languages)) {
        for (const l of previous.languages) prevByKey[l.key] = l;
    }

    const lines = [];
    lines.push("# Language Snippet Coverage");
    lines.push("");
    lines.push(`_Generated: ${snapshot.generatedAt}_`);
    lines.push(`_Scope: \`${snapshot.sections.join("`, `")}\`_`);
    if (previous) {
        lines.push(`_Compared against previous run: ${previous.generatedAt}_`);
    }
    lines.push("");
    lines.push(
        `**${totals.multiLanguagePages}** multi-language pages. ` +
            `C# is the baseline (${totals.baselinePages} pages); other languages are measured against it.`,
    );
    lines.push("");

    // Coverage table.
    lines.push("## Page coverage");
    lines.push("");
    lines.push("| Language | Pages | Coverage | Δ pages | Missing vs C# |");
    lines.push("|---|---:|---|---:|---:|");
    for (const l of languages) {
        const prev = prevByKey[l.key];
        const dPages = prev ? l.pages - prev.pages : undefined;
        lines.push(
            `| ${l.label} | ${l.pages} | \`${bar(l.pagesPct)}\` ${l.pagesPct}% | ` +
                `${previous ? fmtDelta(dPages) : "—"} | ${l.key === BASELINE ? "—" : l.missingVsBaseline} |`,
        );
    }
    lines.push("");

    // Snippet depth.
    lines.push("## Snippet depth");
    lines.push("");
    lines.push("Fenced code blocks inside each language's partials.");
    lines.push("");
    lines.push("| Language | Snippets | Avg / page | Δ snippets |");
    lines.push("|---|---:|---:|---:|");
    for (const l of languages) {
        const prev = prevByKey[l.key];
        const dSnip = prev ? l.snippets - prev.snippets : undefined;
        lines.push(
            `| ${l.label} | ${l.snippets} | ${l.avgSnippetsPerPage} | ${previous ? fmtDelta(dSnip) : "—"} |`,
        );
    }
    lines.push("");

    // Integrity flags.
    const mismatches = languages.filter((l) => l.declaredVsPartialMismatch);
    if (mismatches.length) {
        lines.push("## ⚠ Integrity flags");
        lines.push("");
        lines.push("Declared-language count differs from partial files on disk (a page declares a language but its partial is missing, or vice versa):");
        lines.push("");
        for (const l of mismatches) {
            lines.push(`- **${l.label}**: ${l.pages} declared vs ${l.partialFiles} partial files`);
        }
        lines.push("");
    }

    // Gap lists.
    lines.push("## Gap lists (pages with C# but missing the language)");
    lines.push("");
    for (const { key, label } of LANGUAGES) {
        if (key === BASELINE) continue;
        const list = gaps[key] || [];
        lines.push(`<details><summary><strong>${label}</strong> — ${list.length} pages missing</summary>`);
        lines.push("");
        if (list.length === 0) {
            lines.push("_None — full parity with C#._");
        } else {
            for (const f of list) {
                // Link relative to the report's own location so it is navigable
                // from latest.md (clicking opens the page's .mdx source).
                const href = path.relative(outDir, path.join(REPO_ROOT, f)).split(path.sep).join("/");
                lines.push(`- [${f}](${href})`);
            }
        }
        lines.push("");
        lines.push("</details>");
        lines.push("");
    }

    return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
    const args = parseArgs(process.argv.slice(2));
    const snapshot = analyze(args.sections);

    consoleSummary(snapshot);

    if (args.print) {
        console.log(JSON.stringify(snapshot, null, 2));
        return;
    }

    const outDir = args.out
        ? path.isAbsolute(args.out)
            ? args.out
            : path.join(REPO_ROOT, args.out)
        : path.join(REPO_ROOT, "reports", "language-coverage");
    fs.mkdirSync(outDir, { recursive: true });

    // Read the previous snapshot before overwriting it, for the delta section.
    const latestJsonPath = path.join(outDir, "latest.json");
    let previous = null;
    if (fs.existsSync(latestJsonPath)) {
        try {
            previous = JSON.parse(fs.readFileSync(latestJsonPath, "utf8"));
        } catch {
            previous = null;
        }
    }

    const markdown = buildMarkdown(snapshot, previous, outDir);

    fs.writeFileSync(latestJsonPath, JSON.stringify(snapshot, null, 2) + "\n");
    fs.writeFileSync(path.join(outDir, "latest.md"), markdown);

    console.log(`Report written to ${path.relative(REPO_ROOT, outDir).split(path.sep).join("/")}/`);
    console.log("  - latest.md   (human-readable)");
    console.log("  - latest.json (snapshot)");
}

main();
