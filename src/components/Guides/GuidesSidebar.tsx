import React, { type ReactNode } from "react";
import clsx from "clsx";
import { ThemeClassNames } from "@docusaurus/theme-common";
import DocSidebar from "@theme/DocSidebar";
import SidebarStyles from "@docusaurus/theme-classic/lib/theme/DocRoot/Layout/Sidebar/styles.module.css";

export default function GuidesSidebar(): ReactNode {
    return (
        <aside
            className={clsx(ThemeClassNames.docs.docSidebarContainer, SidebarStyles.docSidebarContainer, "shrink-0")}
        >
            <div className={SidebarStyles.sidebarViewport}>
                <DocSidebar sidebar={[]} path="/guides" onCollapse={() => {}} isHidden={false} />
            </div>
        </aside>
    );
}
