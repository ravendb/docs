import type { Plugin } from "@docusaurus/types";
import path from "path";
import fs from "fs";
import matter from "@11ty/gray-matter";
import type { IconName } from "../typescript/iconName";
const yaml = require("js-yaml");

export interface Guide {
    id: string;
    title: string;
    permalink: string;
    tags: { label: string; permalink: string }[];
    lastUpdatedAt: number;
    description?: string;
    image?: string;
    img_alt?: string;
    icon?: IconName;
    external_url?: string;
}

export interface PluginData {
    guides: Guide[];
    tags: Array<{
        label: string;
        permalink: string;
        key: string;
        count: number;
    }>;
}

function getFiles(dir: string, files: string[] = []) {
    const fileList = fs.readdirSync(dir);
    for (const file of fileList) {
        const name = path.join(dir, file);
        if (fs.statSync(name).isDirectory()) {
            getFiles(name, files);
        } else {
            files.push(name);
        }
    }
    return files;
}

export default function recentGuidesPlugin(context, _options): Plugin {
    return {
        name: "recent-guides-plugin",
        async loadContent() {
            const guidesDir = path.join(context.siteDir, "guides");

            if (!fs.existsSync(guidesDir)) {
                return [];
            }

            const tagsYmlPath = path.join(guidesDir, "tags.yml");
            let predefinedTags: Record<string, { label: string; permalink: string }> = {};
            if (fs.existsSync(tagsYmlPath)) {
                try {
                    const fileContent = fs.readFileSync(tagsYmlPath, "utf8");
                    predefinedTags = (yaml.load(fileContent) as any) || {};
                } catch (e) {
                    console.error("Failed to load tags.yml", e);
                }
            }

            const tagCounts: Record<string, number> = {};

            const files = getFiles(guidesDir)
                .filter((f) => /\.(md|mdx)$/.test(f))
                .filter((f) => {
                    const relativePath = path.relative(guidesDir, f);
                    const normalized = relativePath.split(path.sep).join("/");
                    return normalized !== "home.mdx";
                });

            const guides = files.map((filePath) => {
                const fileContent = fs.readFileSync(filePath, "utf-8");
                const { data } = matter(fileContent);
                const stats = fs.statSync(filePath);

                const relativePath = path.relative(guidesDir, filePath);

                const relativePathNormalized = relativePath.split(path.sep).join("/");
                const baseName = relativePathNormalized.replace(/\.(md|mdx)$/, "");

                const slug = baseName.endsWith("/index") ? baseName.replace(/\/index$/, "") : baseName;
                const permalink = `/guides/${slug === "index" ? "" : slug}`;

                const externalUrl: string | undefined = (data as any).external_url;

                const frontmatterDate: unknown = (data as any).published_at;

                let lastUpdatedAt: number;
                if (frontmatterDate) {
                    let millis: number | null = null;
                    if (typeof frontmatterDate === "string") {
                        const parsed = Date.parse(frontmatterDate);
                        if (!Number.isNaN(parsed)) {
                            millis = parsed;
                        }
                    } else if (frontmatterDate instanceof Date) {
                        millis = frontmatterDate.getTime();
                    } else if (typeof frontmatterDate === "number") {
                        millis = frontmatterDate > 1e12 ? frontmatterDate : frontmatterDate * 1000;
                    }

                    lastUpdatedAt = millis ? Math.floor(millis / 1000) : Math.floor(stats.mtimeMs / 1000);
                } else {
                    lastUpdatedAt = Math.floor(stats.mtimeMs / 1000);
                }

                let tags = data.tags || [];
                if (!Array.isArray(tags)) {
                    tags = [];
                }

                tags.forEach((tag: string) => {
                    tagCounts[tag] = (tagCounts[tag] || 0) + 1;
                });

                const formattedTags = tags.map((tag: string) => {
                    const definedTag = predefinedTags[tag];
                    if (definedTag) {
                        return {
                            label: definedTag.label,
                            permalink: path.posix.join("/guides/tags", definedTag.permalink || tag.toLowerCase()),
                        };
                    }
                    return {
                        label: tag,
                        permalink: `/guides/tags/${tag.toLowerCase().replace(/\s+/g, "-")}`,
                    };
                });

                return {
                    id: path.basename(filePath, path.extname(filePath)),
                    title: data.title,
                    permalink: data.slug || permalink,
                    tags: formattedTags,
                    lastUpdatedAt,
                    description: data.description,
                    image: data.image,
                    img_alt: data.img_alt,
                    icon: data.icon,
                    external_url: externalUrl,
                };
            });

            const allTags = Object.entries(predefinedTags).map(([key, value]) => ({
                ...value,
                key,
                count: tagCounts[key] || 0,
            }));

            return {
                guides: guides.sort((a, b) => b.lastUpdatedAt - a.lastUpdatedAt),
                tags: allTags,
            };
        },
        async contentLoaded({ content, actions }) {
            const { setGlobalData } = actions;
            setGlobalData(content);
        },
        async postBuild({ content, outDir }) {
            // Static /api/guides.json for external consumers; native guides only.
            // Absolute url — the widget is embedded off-site, so a relative path won't resolve.
            const siteUrl = context.siteConfig.url.replace(/\/+$/, "");
            const toApiGuide = (guide: Guide) => ({
                title: guide.title,
                url: siteUrl + guide.permalink,
                description: guide.description,
                tags: guide.tags.map((tag) => tag.label),
                lastUpdatedAt: guide.lastUpdatedAt,
            });

            const data = content as PluginData | undefined;
            const guides = (data?.guides ?? []).filter((guide) => !guide.external_url).map(toApiGuide);

            const apiDir = path.join(outDir, "api");
            fs.mkdirSync(apiDir, { recursive: true });
            fs.writeFileSync(path.join(apiDir, "guides.json"), JSON.stringify({ guides }), "utf8");
        },
    };
}
