// 关与关之间的「暂停」画面（原版过关剧情之后，模拟器里对照过第 1 → 2 关）：
// 「暂停」标题、菜单（存储数据 / 向下一站前进）、最新数据、平均水平、查里的对话窗口（资源 3F #31–35 的台词）。
// 重制版在菜单最前面加「格纳库整备」（intermission.ts 的改造），信息栏多一格资金。
// 向下一站前进 → 出击选择（sortie.ts）→ 查里「加油！」→ 返回待命的名册号，由调用方进下一关。
// 存储数据 → 3 个存档位（数据 n / 平均水平，或没有数据）→ 「储存在哪？」「可以替换旧数据吗？」YES/NO →「储存结束。」→ 回到暂停画面。
// 存下的是「关间存档」（saves.ts HubSave），读档回到这个画面。
import type { RosterMember } from "./data.ts";
import { memberPreview } from "./data.ts";
import { showIntermission } from "./intermission.ts";
import { showSortie } from "./sortie.ts";
import { describeSave, listSaves, writeSave, SAVE_VERSION, type HubSave, type SaveMeta } from "./saves.ts";
import { loadScene, portraitUrl, STAGE_STORY } from "./story.ts";
import { settings } from "./settings.ts";
import type { Sfx } from "./sfx.ts";

// 查里（驾驶员 5）在资源 3F 里的台词
const CHARLIE = 5;
const LINE = { hello: 31, go: 32, where: 33, replace: 34, saved: 35 } as const;
const SLOTS = [1, 2, 3] as const;

// 名册平均等级（原版信息栏「平均水平」）
export function averageLevel(roster: RosterMember[]) {
  if (!roster.length) return 1;
  return Math.floor(roster.reduce((s, m) => s + memberPreview(m).level, 0) / roster.length);
}

export function showHub(opts: {
  // 下一关
  stage: number;
  roster: RosterMember[];
  money: { value: number };
  items: number[];
  flags: number[];
  sfx: Sfx;
  settingsOpen: () => boolean;
}): Promise<number[]> {
  const { roster, money, sfx } = opts;
  const root = document.getElementById("intermission")!;
  const face = portraitUrl(CHARLIE);
  const line = (k: keyof typeof LINE) => loadScene({ res: "3F", index: LINE[k], who: CHARLIE })[0];
  const MENU = ["格纳库整备", "存储数据", "向下一站前进"];
  let row = 0;
  let say = line("hello");
  // top：暂停菜单；slots：选存档位；ask：问要不要覆盖；said：说完一句等按键；sub：改造 / 出击选择开着
  let view: "top" | "slots" | "ask" | "said" | "sub" = "top";
  // 上半部分显示暂停菜单还是存档位
  let panel: "menu" | "slots" = "menu";
  let metas: SaveMeta[] = [];
  let slot = 0;
  let yes = true;
  let afterSaid: () => void = () => {};
  // 最新数据：最后存的手动存档位（没存过时原版也显示 1）
  let latest = 1;

  return new Promise<number[]>((resolve) => {
    const show = () => { root.hidden = false; root.classList.add("hub"); };
    const close = () => {
      removeEventListener("keydown", onKey, true);
      root.hidden = true;
      root.classList.remove("hub");
      root.innerHTML = "";
    };

    const refreshSaves = async () => {
      metas = (await listSaves()).filter((m) => m.slot !== "auto");
      const last = metas.reduce<SaveMeta | null>((a, b) => (!a || b.savedAt > a.savedAt ? b : a), null);
      if (last) latest = last.slot as number;
    };

    const hangar = async () => {
      view = "sub";
      root.classList.remove("hub");
      await showIntermission({ roster, money, sfx, settingsOpen: opts.settingsOpen });
      view = "top";
      show();
      render();
    };

    const openSaves = async () => {
      view = "sub";
      await refreshSaves();
      view = "slots";
      panel = "slots";
      slot = latest - 1;
      say = line("where");
      render();
    };

    const pickSlot = (i: number) => {
      slot = i;
      if (metas.some((m) => m.slot === SLOTS[i])) {
        view = "ask";
        yes = true;
        say = line("replace");
        render();
      } else void save();
    };

    const save = async () => {
      view = "sub";
      const n = SLOTS[slot];
      const data: HubSave = {
        version: SAVE_VERSION, kind: "hub", stage: opts.stage,
        roster: structuredClone(roster), money: money.value, items: [...opts.items], flags: [...opts.flags],
      };
      try {
        await writeSave(n, data, { kind: "hub", stage: opts.stage, turn: 0, title: `第${opts.stage}关${STAGE_STORY[opts.stage] ? ` ${STAGE_STORY[opts.stage].subtitle}` : ""}`, thumb: "", level: averageLevel(roster) });
      } catch (e) { console.warn("存档失败", e); }
      await refreshSaves();
      latest = n;
      sfx.ui("ok");
      say = line("saved");
      view = "said";
      afterSaid = () => { view = "top"; panel = "menu"; row = 1; say = line("hello"); render(); };
      render();
    };

    const advance = async () => {
      view = "sub";
      root.classList.remove("hub");
      const benched = await showSortie({ stage: opts.stage, title: STAGE_STORY[opts.stage]?.subtitle ?? "", roster, sfx, settingsOpen: opts.settingsOpen });
      show();
      if (!benched) { view = "top"; render(); return; }
      // 「加油！」停一下自动走（按键 / 点一下提前）
      say = line("go");
      view = "said";
      let gone = false;
      afterSaid = () => { if (gone) return; gone = true; close(); resolve(benched); };
      setTimeout(afterSaid, 1200);
      render();
    };

    const runMenu = (i: number) => {
      sfx.ui("ok");
      if (i === 0) void hangar();
      else if (i === 1) void openSaves();
      else void advance();
    };

    const slotWin = (i: number) => {
      const m = metas.find((x) => x.slot === SLOTS[i]);
      const on = (view === "slots" || view === "ask") && i === slot;
      return `
        <button class="hb-win hb-slot${on ? " on" : ""}" data-s="${i}">
          <span class="hb-tab">SAVE DATA ${SLOTS[i]}</span>
          ${m ? `<span class="hb-slot-row"><span>${describeSave(m)}</span>${m.level ? `<span>平均水平<b>${m.level}</b></span>` : ""}</span>`
            : `<span class="hb-slot-row empty">没有数据</span>`}
        </button>`;
    };

    const render = () => {
      if (view === "sub") return;
      const top = panel === "slots"
        ? `<div class="hb-slots">${SLOTS.map((_, i) => slotWin(i)).join("")}</div>`
        : `
          <div class="hb-win hb-head">暂停</div>
          <div class="hb-win hb-menu">
            ${MENU.map((label, i) => `<button class="${i === row && view === "top" ? "on" : ""}" data-i="${i}">${label}</button>`).join("")}
          </div>
          <div class="hb-info">
            <div class="hb-win"><span>最新数据</span><span>数据<b>${latest}</b></span></div>
            <div class="hb-win"><span>平均水平<b>${averageLevel(roster)}</b></span></div>
            <div class="hb-win"><span>资金<b>${money.value * 10}G</b></span></div>
          </div>`;
      root.innerHTML = `
        <div class="hb">
          ${top}
          <div class="hb-talk-row">
            <div class="hb-win hb-talk${view === "said" ? " done" : ""}">
              <div class="dl-face">${face ? `<img src="${face}" alt="">` : ""}</div>
              <div class="dl-body"><div class="dl-text">${say.speaker ? `${say.speaker}：` : ""}${say.text}</div></div>
              <div class="dl-next">▼</div>
            </div>
            ${view === "ask" ? `<div class="hb-win hb-yn"><button class="${yes ? "on" : ""}" data-yn="1">YES</button><button class="${yes ? "" : "on"}" data-yn="0">NO</button></div>` : ""}
          </div>
        </div>`;
      root.querySelectorAll<HTMLButtonElement>(".hb-menu button").forEach((b) => {
        b.onclick = () => { if (view !== "top") return; row = Number(b.dataset.i); runMenu(row); };
      });
      root.querySelectorAll<HTMLButtonElement>(".hb-slot").forEach((b) => {
        b.onclick = () => { if (view !== "slots") return; sfx.ui("ok"); pickSlot(Number(b.dataset.s)); };
      });
      root.querySelectorAll<HTMLButtonElement>(".hb-yn button").forEach((b) => {
        b.onclick = () => { yes = b.dataset.yn === "1"; answer(); };
      });
      root.querySelector<HTMLElement>(".hb-talk")!.onclick = () => { if (view === "said") { sfx.ui("ok"); afterSaid(); } };
    };

    const answer = () => {
      sfx.ui("ok");
      if (yes) void save();
      else { view = "slots"; say = line("where"); render(); }
    };

    const onKey = (e: KeyboardEvent) => {
      if (view === "sub" || opts.settingsOpen()) return;
      const a = settings.actionFor(e.code);
      if (!a) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const step = a === "up" ? -1 : a === "down" ? 1 : 0;
      if (view === "said") { if ((a === "confirm" || a === "cancel") && !e.repeat) { sfx.ui("ok"); afterSaid(); } return; }
      if (view === "top") {
        if (step) { row = (row + step + MENU.length) % MENU.length; sfx.ui("move"); render(); }
        else if (a === "confirm" && !e.repeat) runMenu(row);
      } else if (view === "slots") {
        if (step) { slot = (slot + step + SLOTS.length) % SLOTS.length; sfx.ui("move"); render(); }
        else if (a === "confirm" && !e.repeat) { sfx.ui("ok"); pickSlot(slot); }
        else if (a === "cancel") { view = "top"; panel = "menu"; say = line("hello"); sfx.ui("move"); render(); }
      } else if (view === "ask") {
        if (step || a === "left" || a === "right") { yes = !yes; sfx.ui("move"); render(); }
        else if (a === "confirm" && !e.repeat) answer();
        else if (a === "cancel") { yes = false; answer(); }
      }
    };

    addEventListener("keydown", onKey, true);
    show();
    render();
    void refreshSaves().then(() => { if (view === "top") render(); });
  });
}
