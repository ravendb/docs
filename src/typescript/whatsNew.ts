// The What's New blog instances. Blog list pages carry no blog metadata in their route context
// (useBlogMetadata() throws there), so the shared blog theme components find their section by path.
export interface WhatsNewSection {
    path: string;
    tagline: string;
}

export const WHATS_NEW_SECTIONS: readonly WhatsNewSection[] = [
    {
        path: "/cloud/whats-new",
        tagline: "Stay informed with the latest enhancements in each RavenDB Cloud deployment.",
    },
    {
        path: "/quill/whats-new",
        tagline: "Stay informed with the latest enhancements in each Quill release.",
    },
];

// Cloud's section was the only one before Quill's, so a path outside every section keeps Cloud's behavior.
export function getWhatsNewSection(path: string): WhatsNewSection {
    return (
        WHATS_NEW_SECTIONS.find((section) => path === section.path || path.startsWith(`${section.path}/`)) ??
        WHATS_NEW_SECTIONS[0]
    );
}
