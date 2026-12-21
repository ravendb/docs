import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import remarkPanelHeadings from "./src/plugins/remark-panel-headings";
import { createVideoEmbedChecks } from "./src/plugins/remark-video-embeds";
import { createWhatsNewFeedItems } from "./src/plugins/whats-new-feed";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { CURRENT_VERSION, ACTIVE_VERSIONS, LEGACY_VERSIONS } = require("./scripts/lib/version-policy.js") as {
    CURRENT_VERSION: string;
    ACTIVE_VERSIONS: string[];
    LEGACY_VERSIONS: string[];
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ALGOLIA_APP_ID, ALGOLIA_INDEX_NAME } = require("./scripts/lib/algolia.js") as {
    ALGOLIA_APP_ID: string;
    ALGOLIA_INDEX_NAME: string;
};

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

function getOnlyIncludeVersions(): string[] | undefined {
    const versionsEnv = process.env.DOCUSAURUS_VERSIONS;

    if (!versionsEnv) {
        return undefined;
    }

    return versionsEnv.split(",").map((v) => v.trim());
}

const isStrict = process.env.DOCUSAURUS_STRICT === "true";

const videoEmbeds = createVideoEmbedChecks();

// Per-version `noIndex: true` - Docusaurus injects noindex meta
const legacyVersionsAsNoIndex: Record<string, { noIndex: true }> = Object.fromEntries(
    LEGACY_VERSIONS.map((v) => [v, { noIndex: true }])
);

const config: Config = {
    title: "RavenDB Documentation",
    tagline: "High-performance NoSQL database that just works.",
    favicon: "img/favicon.ico",

    // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
    future: {
        v4: true, // Improve compatibility with the upcoming Docusaurus v4
        // All faster flags except rspackPersistentCache, which only speeds up repeat builds — CI
        // wipes the workspace between builds, so it provides no benefit here.
        faster: {
            swcJsLoader: true,
            swcJsMinimizer: true,
            swcHtmlMinimizer: true,
            lightningCssMinimizer: true,
            mdxCrossCompilerCache: true,
            rspackBundler: true,
            ssgWorkerThreads: true,
            gitEagerVcs: true,
            rspackPersistentCache: false,
        },
    },

    // future.v4 enables mdx1CompatDisabledByDefault in 3.10+, which turns off HTML
    // comments and {#id} heading anchors. Re-enable them explicitly: read-only
    // versioned_docs/ snapshots use both and cannot be edited.
    markdown: {
        mdx1Compat: {
            comments: true,
            headingIds: true,
            admonitions: true,
        },
        hooks: {
            onBrokenMarkdownLinks: ({ sourceFilePath, url }: { sourceFilePath: string; url: string }) => {
                const maintained =
                    !sourceFilePath.includes("versioned_docs") ||
                    ACTIVE_VERSIONS.some((v) => sourceFilePath.includes(`version-${v}`));
                if (!maintained) {
                    return;
                }
                const message = `Broken Markdown link in ${sourceFilePath}: "${url}"`;
                if (isStrict) {
                    throw new Error(message);
                }
                console.warn(`[docusaurus] ${message}`);
            },
        },
    },

    customFields: {
        latestVersion: CURRENT_VERSION,
    },

    url: "https://docs.ravendb.net/",
    baseUrl: "/",

    // .generated/static holds the agent skill, copied there from the @ravendb/skills dependency
    // by agent-hint-plugin.
    staticDirectories: ["static", ".generated/static"],

    onBrokenLinks: isStrict ? "throw" : "warn",
    onBrokenAnchors: "ignore",

    i18n: {
        defaultLocale: "en",
        locales: ["en"],
    },

    presets: [
        [
            "classic",
            {
                docs: {
                    sidebarPath: "sidebars.ts",
                    beforeDefaultRemarkPlugins: [remarkPanelHeadings, videoEmbeds.remarkVideoEmbeds],
                    routeBasePath: "/",
                    includeCurrentVersion: true,
                    lastVersion: "current",
                    versions: {
                        current: { label: CURRENT_VERSION, path: CURRENT_VERSION },
                        ...legacyVersionsAsNoIndex,
                    },
                    onlyIncludeVersions: getOnlyIncludeVersions(),
                    editUrl: "https://github.com/ravendb/docs/edit/main/",
                },
                blog: false,
                theme: {
                    customCss: "./src/css/custom.css",
                },
                sitemap: {
                    lastmod: "date",
                    changefreq: null,
                    priority: null,
                    ignorePatterns: [...ACTIVE_VERSIONS, ...LEGACY_VERSIONS].map((v) => `/${v}/**`),
                },
                googleTagManager: {
                    containerId: "GTM-TDH4JWF2",
                },
            } satisfies Preset.Options,
        ],
    ],
    plugins: [
        require.resolve("./src/plugins/tailwind-config"),
        [
            "content-docs",
            {
                id: "cloud",
                beforeDefaultRemarkPlugins: [remarkPanelHeadings, videoEmbeds.remarkVideoEmbeds],
                path: "cloud",
                routeBasePath: "cloud",
                sidebarPath: require.resolve("./sidebarsCloud.js"),
                editUrl: "https://github.com/ravendb/docs/edit/main",
            },
        ],
        [
            "content-blog",
            {
                id: "cloud-whats-new",
                path: "cloud-whats-new",
                // Under /cloud so scripts/handle_redirects.js serves it without a version prefix.
                routeBasePath: "cloud/whats-new",
                // The README.md next to the entry folders is the authoring guide, not an entry.
                include: ["**/*.mdx"],
                blogTitle: "What's New in RavenDB Cloud",
                blogDescription: "New in RavenDB Cloud, one entry per deployment.",
                blogSidebarTitle: "All updates",
                blogSidebarCount: "ALL",
                showReadingTime: false,
                feedOptions: {
                    type: "json",
                    title: "What's New in RavenDB Cloud",
                    description: "New in RavenDB Cloud, one entry per deployment.",
                    createFeedItems: createWhatsNewFeedItems,
                },
            },
        ],
        [
            "content-blog",
            {
                id: "quill-whats-new",
                path: "quill-whats-new",
                // Under /quill so scripts/handle_redirects.js serves it without a version prefix.
                routeBasePath: "quill/whats-new",
                // The README.md next to the entry folders is the authoring guide, not an entry.
                include: ["**/*.mdx"],
                blogTitle: "What's New in Quill",
                blogDescription: "New in Quill, one entry per release.",
                blogSidebarTitle: "All updates",
                blogSidebarCount: "ALL",
                showReadingTime: false,
                feedOptions: {
                    type: "json",
                    title: "What's New in Quill",
                    description: "New in Quill, one entry per release.",
                    createFeedItems: createWhatsNewFeedItems,
                },
            },
        ],
        [
            "content-docs",
            {
                id: "quill",
                beforeDefaultRemarkPlugins: [remarkPanelHeadings, videoEmbeds.remarkVideoEmbeds],
                path: "quill",
                routeBasePath: "quill",
                sidebarPath: require.resolve("./sidebarsQuill.js"),
                editUrl: "https://github.com/ravendb/docs/edit/main",
            },
        ],
        [
            "content-docs",
            {
                id: "guides",
                beforeDefaultRemarkPlugins: [remarkPanelHeadings, videoEmbeds.remarkVideoEmbeds],
                path: "guides",
                routeBasePath: "guides",
                sidebarPath: require.resolve("./sidebarsGuides.js"),
                showLastUpdateTime: true,
            },
        ],
        [
            "content-docs",
            {
                id: "templates",
                beforeDefaultRemarkPlugins: [remarkPanelHeadings, videoEmbeds.remarkVideoEmbeds],
                path: "templates",
                routeBasePath: "templates",
                sidebarPath: require.resolve("./sidebarsTemplates.js"),
                showLastUpdateTime: true,
                // Noindex every templates page. Not `unlisted` frontmatter: that also hides
                // the page from the sidebar unless it is the active one.
                versions: { current: { noIndex: true } },
            },
        ],
        [
            "content-docs",
            {
                id: "samples",
                beforeDefaultRemarkPlugins: [remarkPanelHeadings, videoEmbeds.remarkVideoEmbeds],
                path: "samples",
                routeBasePath: "samples",
                sidebarPath: require.resolve("./sidebarsSamples.js"),
            },
        ],
        [
            "@docusaurus/plugin-ideal-image",
            {
                max: 1200,
                min: 640,
                steps: 3,
                quality: 85,
                disableInDev: false,
            },
        ],
        require.resolve("./src/plugins/recent-guides-plugin"),
        require.resolve("./src/plugins/versioned-seo-plugin"),
        videoEmbeds.videoAvailabilityPlugin,
        require.resolve("./src/plugins/recent-samples-plugin"),
        require.resolve("./src/plugins/agent-hint-plugin"),
        require.resolve("./src/plugins/markdown-export"),
    ],
    headTags: [
        {
            tagName: "link",
            attributes: {
                rel: "preload",
                href: "/css/fonts/Inter[wght].woff2",
                as: "font",
                type: "font/woff2",
                crossorigin: "anonymous",
            },
        },
        {
            tagName: "link",
            attributes: {
                rel: "preload",
                href: "/css/fonts/JetBrainsMono[wght].woff2",
                as: "font",
                type: "font/woff2",
                crossorigin: "anonymous",
            },
        },
        {
            tagName: "script",
            attributes: { type: "application/ld+json" },
            innerHTML: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: "RavenDB Documentation",
                url: "https://docs.ravendb.net/",
                description:
                    "Official RavenDB documentation. Learn installation, querying, indexing, scaling, security, and every advanced feature of the fully ACID NoSQL database that combines performance with ease of use.",
                publisher: {
                    "@type": "Organization",
                    name: "RavenDB",
                    url: "https://ravendb.net/",
                    logo: {
                        "@type": "ImageObject",
                        url: "https://docs.ravendb.net/img/social-card.jpg",
                    },
                },
                potentialAction: {
                    "@type": "SearchAction",
                    target: {
                        "@type": "EntryPoint",
                        urlTemplate: "https://docs.ravendb.net/search?q={search_term_string}",
                    },
                    "query-input": "required name=search_term_string",
                },
            }),
        },
        {
            tagName: "script",
            attributes: { type: "application/ld+json" },
            innerHTML: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Organization",
                name: "RavenDB",
                url: "https://ravendb.net/",
                logo: {
                    "@type": "ImageObject",
                    url: "https://docs.ravendb.net/img/social-card.jpg",
                },
                sameAs: [
                    "https://github.com/ravendb/ravendb",
                    "https://www.youtube.com/@ravendb_net",
                    "https://en.wikipedia.org/wiki/RavenDB",
                    "https://www.linkedin.com/company/ravendb",
                    "https://stackoverflow.com/questions/tagged/ravendb",
                ],
            }),
        },
        {
            tagName: "script",
            attributes: { type: "application/ld+json" },
            innerHTML: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "SoftwareApplication",
                name: "RavenDB",
                applicationCategory: "DeveloperTools",
                operatingSystem: "Windows, Linux, macOS, Docker",
                description:
                    "A fully transactional NoSQL document database with ACID transactions, distributed clusters, and multi-model data support.",
                url: "https://ravendb.net/",
                softwareVersion: CURRENT_VERSION,
                author: {
                    "@type": "Organization",
                    name: "RavenDB",
                    url: "https://ravendb.net/",
                },
                offers: {
                    "@type": "Offer",
                    price: "0",
                    priceCurrency: "USD",
                    url: "https://ravendb.net/download",
                },
            }),
        },
        {
            tagName: "script",
            attributes: { type: "text/javascript" },
            innerHTML: `!function(){if(location.hostname!=="docs.ravendb.net")return;var e,t,n;e="151dc5b0493a177",t=function(){Reo.init({clientID:"151dc5b0493a177"})},n=document.createElement("script"),n.src="https://static.reo.dev/"+e+"/reo.js",n.defer=!0,n.onload=t,document.head.appendChild(n)}();`,
        },
    ],
    themeConfig: {
        docs: {
            sidebar: {
                autoCollapseCategories: true,
            },
        },
        tableOfContents: {
            minHeadingLevel: 2,
            maxHeadingLevel: 4,
        },
        image: "img/social-card.jpg",
        metadata: [
            {
                name: "description",
                content:
                    "Official RavenDB documentation. Learn installation, querying, indexing, scaling, security, and every advanced feature of the fully ACID NoSQL database that combines performance with ease of use.",
            },
            {
                property: "og:image:width",
                content: "1200",
            },
            {
                property: "og:image:height",
                content: "630",
            },
            {
                property: "og:image:alt",
                content: "RavenDB Documentation",
            },
        ],
        colorMode: {
            defaultMode: "dark",
            disableSwitch: false,
            respectPrefersColorScheme: true,
        },
        footer: {
            links: [
                {
                    items: [
                        {
                            context: "Need some help?",
                            label: "Contact support",
                            href: "https://ravendb.net/support",
                            icon: "support",
                        },
                        {
                            context: "Discuss your ideas with our",
                            label: "community",
                            href: "https://ravendb.net/community",
                            icon: "community",
                        },
                        {
                            context: "Check the latest",
                            label: "product updates",
                            href: "https://ravendb.net/whats-new",
                            icon: "star-filled",
                        },
                        {
                            context: "Something’s not working?",
                            label: "Check system status",
                            href: "https://status.ravendb.net",
                            icon: "server",
                        },
                    ],
                },
                {
                    items: [
                        {
                            label: "About us",
                            href: "https://ravendb.net/about",
                        },
                        { label: "Legal", href: "https://ravendb.net/legal" },
                    ],
                },
                {
                    items: [
                        {
                            href: "https://github.com/ravendb/ravendb",
                            icon: "github",
                            label: "GitHub",
                        },
                        {
                            href: "https://www.youtube.com/@ravendb_net",
                            icon: "youtube",
                            label: "YouTube",
                        },
                        {
                            href: "https://ravendb.net/l/3VRWT2",
                            icon: "discord",
                            label: "Discord",
                        },
                    ],
                },
            ],
            copyright: `Copyright © ${new Date().getFullYear()} RavenDB`,
        },
        prism: {
            theme: prismThemes.nightOwlLight,
            darkTheme: prismThemes.dracula,
            additionalLanguages: ["csharp", "java", "php", "bash"],
        },
        algolia: {
            // The application ID provided by Algolia
            appId: ALGOLIA_APP_ID,

            // Public API key: it is safe to commit it
            apiKey: "a97a73adcd8ac27ce741f4f663e9f554",

            indexName: ALGOLIA_INDEX_NAME,

            contextualSearch: true,

            // Optional: Specify domains where the navigation should occur through window.location instead on history.push. Useful when our Algolia config crawls multiple documentation sites and we want to navigate with window.location.href to them.
            externalUrlRegex: "external\\.com|domain\\.com",

            // Optional: Replace parts of the item URLs from Algolia. Useful when using the same search index for multiple deployments using a different baseUrl. You can use regexp or string in the `from` param. For example: localhost:3000 vs myCompany.com/docs
            replaceSearchResultPathname: {
                from: "/docs/", // or as RegExp: /\/docs\//
                to: "/",
            },

            // Optional: path for search page that enabled by default (`false` to disable it)
            searchPagePath: "search",

            insights: false,
        },
    } satisfies Preset.ThemeConfig,
};

export default config;
