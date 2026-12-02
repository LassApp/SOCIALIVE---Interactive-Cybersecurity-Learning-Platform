/**
 * homeNetworkDetails.js
 * -----------------------------------------------------------------------
 * Scheda di dettaglio in VISTA FRONTALE accanto alla scena (tabelle MAC,
 * scambio DHCP, voce NAT, riepiloghi): testi, indirizzi e tabelle non
 * vengono mai disegnati sulla scena inclinata, restano HTML leggibile.
 * Il contenuto arriva da config.details (JSON); qui c'è solo il rendering.
 *
 * Tipi di scheda: "table" (opzione reveal: mostra le prime n righe),
 * "steps" (elenco progressivo, con tabella finale), "nat" (prima/dopo +
 * voce NAT + corrispondenza del traffico di ritorno).
 *
 * Interfaccia: createDetailCard({ details, label }) →
 *   { element, render(id, n), clear(), destroy() }
 */

import { createElement, clearChildren } from "./dom.js";

const MONO = /\d{2}-\d{2}-|\d+\.\d+\.\d+\.\d+|:\d{4,5}/;

function table(cols, rows, { rowHead = false, fresh = -1, hit = -1 } = {}) {
  const head = createElement("tr", {}, cols.map((c) => createElement("th", { text: c, attrs: { scope: "col" } })));
  const body = rows.map((row, ri) =>
    createElement(
      "tr",
      { classNames: ri === hit ? "is-hit" : ri === fresh ? "is-new" : "" },
      row.map((cell, ci) =>
        createElement(ci === 0 && rowHead ? "th" : "td", {
          text: cell,
          classNames: MONO.test(cell) ? "sl-home-network__mono" : "",
          attrs: ci === 0 && rowHead ? { scope: "row" } : {},
        })
      )
    )
  );
  return createElement("table", {}, [createElement("thead", {}, [head]), createElement("tbody", {}, body)]);
}

export function createDetailCard({ details, label }) {
  const title = createElement("h2", { classNames: "sl-disk-compare__card-title" });
  const body = createElement("div", {});
  const element = createElement("section", { classNames: "sl-disk-compare__panel sl-home-network__detail".split(" "), attrs: { "aria-label": label } }, [title, body]);
  element.hidden = true;

  function render(id, n = 0) {
    clearChildren(body);
    if (!id) { element.hidden = true; return; }
    const d = details[id];
    element.hidden = false;
    title.textContent = d.title;
    const kids = [];
    if (d.type === "table") {
      if (d.reveal) kids.push(n === 0 ? createElement("p", { classNames: "sl-home-network__note", text: d.empty }) : table(d.cols, d.rows.slice(0, n), { fresh: n - 1 }));
      else kids.push(table(d.cols, d.rows, { rowHead: true }));
    } else if (d.type === "steps") {
      kids.push(
        createElement(
          "ol",
          {},
          d.items.map(([head, detail], i) =>
            createElement("li", { classNames: i < n ? "is-on" : "" }, [
              createElement("b", { text: String(i + 1) }),
              createElement("span", {}, [createElement("b", { text: `${head}: ` }), document.createTextNode(detail)]),
            ])
          )
        )
      );
      if (n >= d.items.length) kids.push(table(d.after.cols, d.after.rows, { rowHead: true }));
    } else if (d.type === "nat") {
      const half = (pair, show) => createElement("div", {}, [createElement("small", { text: pair[0] }), document.createTextNode(show ? pair[1] : "…")]);
      if (n <= 2) kids.push(createElement("div", { classNames: "sl-home-network__ba" }, [half(d.before, true), createElement("span", { text: "→", attrs: { "aria-hidden": "true" } }), half(d.after, n >= 2)]));
      if (n === 2) kids.push(table(d.cols, [d.row], { fresh: 0 }));
      if (n === 3) { kids.push(table(d.cols, [d.row], { hit: 0 })); kids.push(createElement("p", { classNames: "sl-disk-compare__text", text: d.hit })); }
    }
    if (d.note) kids.push(createElement("p", { classNames: "sl-home-network__note", text: d.note }));
    if (d.closing) kids.push(createElement("p", { classNames: "sl-home-network__closing", text: d.closing }));
    kids.forEach((k) => body.appendChild(k));
  }

  return { element, render, clear: () => render(null), destroy: () => element.remove() };
}
