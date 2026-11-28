// SPDX-License-Identifier: GPL-3.0-or-later
// Port of upstream src/activities/babymatch/Babymatch.qml and its items:
// pieces are dragged from the side list onto drop spots on the board.

import "./babymatch.css";
import { el, shuffle } from "../../core/core";
import { createScore } from "../../core/score";
import type { ActivityContext, Engine } from "../../core/types";
import { closestSpot, Placement, splitBoard, tooltipText, type Board, type BoardItem, type SplitBoard } from "./engine";

const OWN = "activities/babymatch/";

interface Size {
  width: number;
  height: number;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve(img);
    img.src = url;
  });
}

export const babymatchEngine: Engine = {
  create(ctx: ActivityContext) {
    const boardsByLevel = ctx.info.boards ?? [];
    const imagesBase = String(ctx.info.options.imagesBase);
    const answerGlow = Boolean(ctx.info.options.answerGlow);
    const displayDropCircle = ctx.info.options.displayDropCircle !== false;
    const imageUrl = (file: string) => ctx.asset(imagesBase + file);

    const root = ctx.root;
    root.classList.add("babymatch");
    root.style.backgroundImage = `url("${ctx.asset(OWN + "backgroundW01.svg")}")`;

    const list = el("div", { className: "bm-list" });
    list.style.backgroundImage = `url("${ctx.asset(OWN + "backgroundW02.svg")}")`;
    const ok = el("button", { type: "button", className: "bm-ok" }, el("img", { src: ctx.asset("core/resource/bar_ok.svg"), alt: "" }));
    ok.setAttribute("aria-label", ctx.t("ok"));
    const pieceList = el("div", { className: "bm-pieces" });
    list.append(pieceList, ok);

    const board = el("div", { className: "bm-board" });
    const grid = el("div", { className: "bm-grid" }, board);
    const instruction = el("button", { type: "button", className: "bm-instruction" });
    const tooltip = el("div", { className: "bm-tooltip" });
    tooltip.setAttribute("aria-live", "polite");
    const score = createScore();
    score.element.classList.add("bm-score");
    root.append(list, grid, instruction, tooltip, score.element);

    let level = 0;
    let sub = 0;
    let subCount = 1;
    let token = 0;
    let parts: SplitBoard;
    let placement: Placement;
    let natural: Size[] = []; // natural size of each piece image
    let bgNatural: Size | null = null;
    let pieceNodes: HTMLImageElement[] = [];
    let displayOrder: number[] = [];
    let spotNodes: HTMLElement[] = [];
    let locked = true;
    // Keyboard state (upstream: listFocus, currentIndex, selectedSpotIndex)
    let listFocus = true;
    let selectedPiece = -1;
    let selectedSpot = -1;

    // -------------------------------------------------------------- layout

    /** Size of the board: the background image fitted in the grid, or the whole grid. */
    function boardSize(): Size {
      const gw = grid.clientWidth;
      const gh = grid.clientHeight;
      if (!bgNatural) return { width: gw, height: gh };
      const r = bgNatural.width / bgNatural.height;
      return r > gw / gh ? { width: gw, height: gw / r } : { width: gh * r, height: gh };
    }

    /** Size of an item on the board (shapeBackground / tileImage.fullWidth upstream). */
    function itemSize(item: BoardItem, nat: Size, b: Size): Size {
      let w: number, h: number;
      if (item.width && item.height) {
        w = item.width * b.width;
        h = item.height * b.height;
      } else {
        const scale = bgNatural ? b.width / bgNatural.width : 1;
        w = nat.width * scale;
        h = nat.height * scale;
      }
      // PreserveAspectFit inside w × h
      const r = nat.width / nat.height || 1;
      return r > w / h ? { width: w, height: w / r } : { width: h * r, height: h };
    }

    function layout() {
      if (!parts) return;
      const b = boardSize();
      board.style.width = `${b.width}px`;
      board.style.height = `${b.height}px`;
      board.querySelectorAll<HTMLElement>("[data-item]").forEach((node) => {
        const item = JSON.parse(node.dataset.item!) as BoardItem;
        const nat = { width: Number(node.dataset.nw), height: Number(node.dataset.nh) };
        const s = item.type === "DisplayText" ? { width: (item.width ?? 0.25) * b.width, height: (item.height ?? 0.1) * b.height } : itemSize(item, nat, b);
        Object.assign(node.style, {
          width: `${s.width}px`,
          height: `${s.height}px`,
          left: `${(item.x ?? 0.5) * b.width - s.width / 2}px`,
          top: `${(item.y ?? 0.5) * b.height - s.height / 2}px`,
        });
      });
      spotNodes.forEach((spot, i) => {
        spot.style.left = `${parts.pieces[i].x! * b.width}px`;
        spot.style.top = `${parts.pieces[i].y! * b.height}px`;
      });
      pieceNodes.forEach((node, i) => placeNode(node, i, b));
    }

    function placeNode(node: HTMLImageElement, i: number, b = boardSize()) {
      const spot = placement.onSpot[i];
      if (spot === null) {
        if (node.parentElement !== pieceList) pieceList.append(node);
        node.classList.remove("on-board");
        node.style.cssText = "";
        // Back to its own slot in the (shuffled) list order.
        const after = displayOrder
          .slice(displayOrder.indexOf(i) + 1)
          .map((j) => pieceNodes[j])
          .find((n) => n.parentElement === pieceList);
        if (after) pieceList.insertBefore(node, after);
        return;
      }
      if (node.parentElement !== board) board.append(node);
      node.classList.add("on-board");
      const s = itemSize(parts.pieces[i], natural[i], b);
      const target = parts.pieces[spot];
      Object.assign(node.style, {
        width: `${s.width}px`,
        height: `${s.height}px`,
        left: `${target.x! * b.width - s.width / 2}px`,
        top: `${target.y! * b.height - s.height / 2}px`,
      });
    }

    const resize = new ResizeObserver(layout);
    resize.observe(grid);

    // --------------------------------------------------------------- levels

    async function loadBoard() {
      const my = ++token;
      locked = true;
      const files = boardsByLevel[level];
      const data: Board = await fetch(ctx.asset(files[sub])).then((r) => r.json());
      if (my !== token) return;
      parts = splitBoard(data);
      if (sub === 0) {
        subCount = files.length;
        score.set(0, subCount);
      }
      score.element.hidden = subCount <= 1;

      const bg = parts.backgroundImage;
      const [bgImg, pieceImgs, bgPieceImgs] = await Promise.all([
        bg?.pixmapfile ? loadImage(imageUrl(bg.pixmapfile)) : Promise.resolve(null),
        Promise.all(parts.pieces.map((p) => loadImage(imageUrl(p.pixmapfile!)))),
        Promise.all(parts.backgrounds.map((p) => loadImage(imageUrl(p.pixmapfile!)))),
      ]);
      if (my !== token) return;

      bgNatural = bgImg ? { width: bg!.width || bgImg.naturalWidth || 1, height: bg!.height || bgImg.naturalHeight || 1 } : null;
      natural = pieceImgs.map((img) => ({ width: img.naturalWidth || 100, height: img.naturalHeight || 100 }));
      placement = new Placement(parts.pieces);

      board.replaceChildren();
      board.classList.toggle("with-image", Boolean(bgImg));
      if (bgImg) board.append(el("img", { className: "bm-background", src: bgImg.src, alt: "" }));
      parts.backgrounds.forEach((item, i) => {
        const img = el("img", { className: "bm-shape", src: bgPieceImgs[i].src, alt: "" });
        img.dataset.item = JSON.stringify(item);
        img.dataset.nw = String(bgPieceImgs[i].naturalWidth || 100);
        img.dataset.nh = String(bgPieceImgs[i].naturalHeight || 100);
        board.append(img);
      });
      for (const item of parts.texts) {
        const box = el("div", { className: "bm-text" }, el("span", { textContent: ctx.tr(item.text) }));
        box.dataset.item = JSON.stringify(item);
        board.append(box);
      }
      spotNodes = parts.pieces.map((_, i) => {
        const spot = el("div", { className: "bm-spot" });
        spot.classList.toggle("hidden-circle", !displayDropCircle);
        spot.dataset.index = String(i);
        board.append(spot);
        return spot;
      });

      // Shuffled list order (Core.shuffleListModel upstream); spots keep data order.
      const order = shuffle(parts.pieces.map((_, i) => i));
      displayOrder = order;
      pieceNodes = [];
      pieceList.replaceChildren();
      for (const i of order) {
        const node = el("img", { className: "bm-piece", src: pieceImgs[i].src, alt: tooltipText(ctx.tr(parts.pieces[i].toolTipText)) || "", draggable: false });
        node.dataset.index = String(i);
        node.addEventListener("pointerdown", (e) => startDrag(e, i));
        pieceNodes[i] = node;
        pieceList.append(node);
      }

      instruction.textContent = ctx.tr(data.instruction);
      instruction.hidden = !instruction.textContent;
      list.classList.remove("show-ok");
      tooltip.classList.remove("show");
      root.classList.remove("checked");
      listFocus = true;
      selectedPiece = selectedSpot = -1;
      updateSelection();
      locked = false;
      layout();
    }

    function setLevel(index: number) {
      level = index;
      sub = 0;
      void loadBoard();
    }

    // ------------------------------------------------------------- dragging

    let drag: {
      piece: number;
      node: HTMLImageElement;
      ghost: HTMLImageElement;
      dx: number;
      dy: number;
      hover: number;
    } | null = null;

    const maxDistance = () => 200 * Math.min(2, Math.max(0.6, root.clientHeight / 700));

    function spotCenters(): { x: number; y: number }[] {
      const b = boardSize();
      const r = board.getBoundingClientRect();
      return parts.pieces.map((p) => ({ x: r.left + p.x! * b.width, y: r.top + p.y! * b.height }));
    }

    function startDrag(e: PointerEvent, piece: number) {
      if (locked || drag || e.button > 0) return;
      e.preventDefault();
      instruction.classList.add("collapsed");
      const node = pieceNodes[piece];
      const rect = node.getBoundingClientRect();
      const s = itemSize(parts.pieces[piece], natural[piece], boardSize());
      const ghost = el("img", { className: "bm-ghost", src: node.src, alt: "" });
      Object.assign(ghost.style, { width: `${s.width}px`, height: `${s.height}px` });
      root.append(ghost);
      node.classList.add("dragging");
      drag = { piece, node, ghost, dx: 0, dy: 0, hover: -1 };
      // Keep the grab point under the finger, scaled to the full size.
      drag.dx = ((e.clientX - rect.left) / rect.width) * s.width;
      drag.dy = ((e.clientY - rect.top) / rect.height) * s.height;
      moveGhost(e.clientX, e.clientY);
      root.setPointerCapture?.(e.pointerId);
      root.addEventListener("pointermove", onMove);
      root.addEventListener("pointerup", onUp);
      root.addEventListener("pointercancel", onUp);
      list.classList.remove("show-ok");
      root.classList.remove("checked");
      clearMarks();
      pressed(piece);
    }

    function pressed(piece: number) {
      const p = parts.pieces[piece];
      const text = tooltipText(ctx.tr(p.toolTipText));
      tooltip.textContent = text;
      tooltip.classList.toggle("show", Boolean(text));
      if (p.voice) ctx.voices.play(p.voice, text);
      else ctx.sounds.playFile("core/resource/sounds/scroll.wav");
    }

    function moveGhost(x: number, y: number) {
      if (!drag) return;
      const r = root.getBoundingClientRect();
      drag.ghost.style.left = `${x - r.left - drag.dx}px`;
      drag.ghost.style.top = `${y - r.top - drag.dy}px`;
    }

    function ghostCenter() {
      const r = drag!.ghost.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }

    function onMove(e: PointerEvent) {
      if (!drag) return;
      moveGhost(e.clientX, e.clientY);
      const hover = closestSpot(ghostCenter(), spotCenters(), maxDistance());
      if (hover !== drag.hover) {
        spotNodes[drag.hover]?.classList.remove("hover");
        spotNodes[hover]?.classList.add("hover");
        drag.hover = hover;
      }
    }

    function onUp() {
      if (!drag) return;
      const { piece, node, ghost, hover } = drag;
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      spotNodes[hover]?.classList.remove("hover");
      node.classList.remove("dragging");
      drag = null;
      // Animate the ghost to its destination, then show the real node (tileImageAnimation, 430 ms).
      if (hover >= 0) drop(piece, hover);
      else {
        placement.remove(piece);
        placeNode(node, piece);
      }
      const to = node.getBoundingClientRect();
      const r = root.getBoundingClientRect();
      const from = { left: ghost.style.left, top: ghost.style.top, width: ghost.style.width, height: ghost.style.height };
      ghost
        .animate([from, { left: `${to.left - r.left}px`, top: `${to.top - r.top}px`, width: `${to.width}px`, height: `${to.height}px` }], {
          duration: 300,
          easing: "ease-out",
          fill: "forwards",
        })
        .finished.finally(() => ghost.remove());
    }

    function drop(piece: number, spot: number) {
      const bumped = placement.place(piece, spot);
      if (bumped >= 0) placeNode(pieceNodes[bumped], bumped);
      placeNode(pieceNodes[piece], piece);
      updateOk();
    }

    function clearMarks() {
      board.querySelectorAll(".bm-wrong").forEach((m) => m.remove());
      pieceNodes.forEach((n) => n.classList.remove("glow"));
    }

    function updateOk() {
      list.classList.toggle("show-ok", placement.allPlaced);
    }

    // ------------------------------------------------------------- checking

    function check() {
      if (locked || !placement.allPlaced) return;
      root.classList.add("checked");
      const wrong = new Set(placement.wrongPieces());
      clearMarks();
      const b = boardSize();
      pieceNodes.forEach((n, i) => {
        n.classList.toggle("glow", answerGlow && !wrong.has(i));
        if (!wrong.has(i)) return;
        // wrongAnswer image upstream: a red cross over the misplaced piece.
        const spot = parts.pieces[placement.onSpot[i]!];
        const mark = el("img", { className: "bm-wrong", src: ctx.asset(`${OWN}resource/error.svg`), alt: "" });
        mark.style.left = `${spot.x! * b.width}px`;
        mark.style.top = `${spot.y! * b.height}px`;
        board.append(mark);
      });
      if (wrong.size) {
        ctx.sounds.play("bad");
        return;
      }
      locked = true;
      ctx.sounds.play("good");
      const my = token;
      if (subCount > 1) {
        score.set(sub + 1, subCount);
        score.win(() => {
          if (my !== token) return;
          if (sub + 1 >= subCount) ctx.bonus.good(() => ctx.nextLevel(), "flower");
          else {
            sub++;
            void loadBoard();
          }
        });
      } else ctx.bonus.good(() => ctx.nextLevel(), "flower");
    }

    ok.addEventListener("click", check);
    instruction.addEventListener("click", () => instruction.classList.toggle("collapsed"));
    board.addEventListener("pointerdown", (e) => {
      const piece = (e.target as HTMLElement).closest(".bm-piece");
      if (!piece) instruction.classList.toggle("collapsed");
    });

    // ------------------------------------------------------------- keyboard

    function updateSelection() {
      pieceNodes.forEach((n, i) => n.classList.toggle("selected", listFocus && i === selectedPiece));
      spotNodes.forEach((n, i) => n.classList.toggle("selected", !listFocus && i === selectedSpot));
    }

    /** Pieces still in the list, in display order. */
    const listed = () => [...pieceList.querySelectorAll<HTMLElement>(".bm-piece")].map((n) => Number(n.dataset.index));

    function move(step: number) {
      if (listFocus) {
        const items = listed();
        if (!items.length) return;
        const pos = items.indexOf(selectedPiece);
        selectedPiece = items[(pos + step + items.length) % items.length];
        pieceNodes[selectedPiece].scrollIntoView({ block: "nearest", inline: "nearest" });
      } else {
        const n = spotNodes.length;
        selectedSpot = ((selectedSpot < 0 ? (step > 0 ? -1 : 0) : selectedSpot) + step + n) % n;
      }
      updateSelection();
    }

    function switchFocus() {
      listFocus = !listFocus;
      if (!listFocus && selectedSpot < 0) selectedSpot = 0;
      updateSelection();
    }

    return {
      get levelCount() {
        return boardsByLevel.length;
      },
      setLevel,
      onKey(e) {
        if (locked) return false;
        switch (e.key) {
          case "Enter":
            check();
            return true;
          case "ArrowLeft":
          case "ArrowUp":
            move(-1);
            return true;
          case "ArrowRight":
          case "ArrowDown":
            move(1);
            return true;
          case "Tab":
            switchFocus();
            return true;
          case " ":
            if (listFocus) switchFocus();
            else {
              clearMarks();
              if (selectedPiece >= 0 && placement.onSpot[selectedPiece] === null) {
                pressed(selectedPiece);
                drop(selectedPiece, selectedSpot);
              } else {
                removeFromSelectedSpot();
              }
              selectedPiece = listed()[0] ?? -1;
              switchFocus();
            }
            return true;
          case "Backspace":
          case "Delete":
            if (!listFocus) removeFromSelectedSpot();
            return true;
        }
        return false;
      },
      destroy() {
        token++;
        resize.disconnect();
        drag?.ghost.remove();
      },
    };

    function removeFromSelectedSpot() {
      const piece = placement.occupant(selectedSpot);
      if (piece < 0) return;
      placement.remove(piece);
      placeNode(pieceNodes[piece], piece);
      updateOk();
    }
  },
};
