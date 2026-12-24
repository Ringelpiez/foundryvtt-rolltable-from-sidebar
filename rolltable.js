const WARNING_THRESHOLD = 5;
const boundElements = new WeakSet();

/* -------- Sidebar and compendium -------- */

Hooks.on("renderRollTableDirectory", (app, html) => {
    const root = toElement(html);
    if (!root) return;

    for (const entry of root.querySelectorAll(".directory-item[data-entry-id]")) {
        addRollIcon(entry, () => drawWorldTable(entry.dataset.entryId));
    }

    for (const header of root.querySelectorAll(".directory-item.folder > .folder-header")) {
        const folderId = header.parentElement.dataset.folderId;
        addRollIcon(header, () => drawFolder(folderId));
    }
});

Hooks.on("renderCompendium", (app, html) => {
    const pack = app.collection;
    if (pack?.metadata?.type !== "RollTable") return;

    for (const entry of toElement(html)?.querySelectorAll(".directory-item[data-entry-id]") ?? []) {
        addRollIcon(entry, async () => {
            const table = await pack.getDocument(entry.dataset.entryId);
            await table?.draw();
        });
    }
});

/* -------- Journals: right click on a table link -------- */

Hooks.on("renderJournalEntrySheet", (app) => bindContextDraw(app.element));

// Monk's Enhanced Journal
Hooks.on("activateControls", (app) => {
    if (app.constructor.name === "EnhancedJournal") bindContextDraw(app.element);
});

function bindContextDraw(html) {
    const root = toElement(html);
    // One delegated listener per window: it survives re-renders and page changes
    if (!root || boundElements.has(root)) return;
    boundElements.add(root);
    root.addEventListener("contextmenu", onLinkContextMenu);
}

async function onLinkContextMenu(event) {
    const link = event.target.closest("a.content-link[data-uuid]");
    if (!link) return;
    const { type, pack, uuid } = link.dataset;
    if (type !== "RollTable" && game.packs.get(pack)?.metadata.type !== "RollTable") return;

    event.preventDefault();
    event.stopPropagation();
    const table = await fromUuid(uuid);
    if (table?.documentName === "RollTable") await table.draw();
}

/* -------- Helpers -------- */

// Accepts an HTMLElement (ApplicationV2) as well as a jQuery object (legacy sheets)
function toElement(html) {
    return html instanceof HTMLElement ? html : html?.[0];
}

function addRollIcon(parent, onClick) {
    if (parent.querySelector(":scope > .roll-table")) return;

    const icon = document.createElement("a");
    icon.classList.add("roll-table");
    icon.dataset.tooltip = "RollTableFromSidebar.Roll";
    icon.setAttribute("aria-label", game.i18n.localize("RollTableFromSidebar.Roll"));
    icon.innerHTML = '<i class="fa-solid fa-dice" inert></i>';
    icon.addEventListener("click", (event) => {
        // Keep the click from opening the table or toggling the folder
        event.preventDefault();
        event.stopPropagation();
        onClick();
    });
    parent.appendChild(icon);
}

async function drawWorldTable(tableId) {
    await game.tables.get(tableId)?.draw();
}

async function drawFolder(folderId) {
    const tables = game.tables.contents.filter((t) => t.folder?.id === folderId);

    if (tables.length > WARNING_THRESHOLD) {
        const proceed = await foundry.applications.api.DialogV2.confirm({
            window: { title: "RollTableFromSidebar.WarningTitle" },
            content: `<p>${game.i18n.localize("RollTableFromSidebar.Warning")}</p>`,
            yes: { label: "OK" },
            no: { label: "RollTableFromSidebar.Cancel", default: true },
            rejectClose: false
        });
        if (!proceed) return;
    }

    for (const table of tables) await table.draw();
}
