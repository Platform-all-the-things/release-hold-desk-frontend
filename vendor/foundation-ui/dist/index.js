import { jsxs as r, jsx as e } from "react/jsx-runtime";
import { useId as b, useEffect as g } from "react";
const v = "themeA", T = "comfortable", y = [
  {
    id: "themeA",
    label: "themeA",
    tagline: "Emerald & Gold",
    description: "Operational workspace anchored in deep emerald primary actions with warm gold accents and cool neutral surfaces.",
    swatchPrimary: "#007a33",
    swatchAccent: "#eab308"
  },
  {
    id: "themeB",
    label: "themeB",
    tagline: "Crimson & Gold",
    description: "Operational workspace anchored in deep crimson primary actions with warm gold highlights and warm neutral surfaces.",
    swatchPrimary: "#c8102e",
    swatchAccent: "#f5c400"
  }
], p = new Map(
  y.map((a) => [a.id.toLowerCase(), a.id])
);
function w(a) {
  return typeof a == "string" && p.has(a.trim().toLowerCase());
}
function k(a, i = v) {
  return typeof a != "string" ? i : p.get(a.trim().toLowerCase()) ?? i;
}
function D(a, i = typeof document < "u" ? document.documentElement : null) {
  const s = k(a);
  return i && (i.dataset.theme = s), s;
}
function A(a, i = typeof document < "u" ? document.documentElement : null) {
  return i && (i.dataset.density = a), a;
}
function L({
  mark: a,
  title: i,
  subtitle: s,
  leftSlot: n,
  rightSlot: t,
  className: l
}) {
  const o = ["fui-header", l].filter(Boolean).join(" ");
  return /* @__PURE__ */ r("header", { className: o, children: [
    /* @__PURE__ */ r("div", { className: "fui-header-left", children: [
      /* @__PURE__ */ r("div", { className: "fui-brand", children: [
        /* @__PURE__ */ e("span", { className: "fui-brand-mark", "aria-hidden": "true", children: a }),
        /* @__PURE__ */ r("div", { children: [
          /* @__PURE__ */ e("h1", { className: "fui-brand-title", children: i }),
          s && /* @__PURE__ */ e("p", { className: "fui-brand-subtitle", children: s })
        ] })
      ] }),
      n
    ] }),
    t && /* @__PURE__ */ e("div", { className: "fui-header-right", children: t })
  ] });
}
function N({
  tone: a = "neutral",
  size: i = "sm",
  dot: s = !1,
  className: n,
  children: t,
  ...l
}) {
  const o = i === "md" ? "fui-badge-md" : "", d = ["fui-badge", `fui-badge-${a}`, o, n].filter(Boolean).join(" ");
  return /* @__PURE__ */ r("span", { className: d, ...l, children: [
    s && /* @__PURE__ */ e("span", { className: "fui-badge-dot", "aria-hidden": "true" }),
    t
  ] });
}
function C({
  items: a,
  onSelectSubject: i,
  emptyMessage: s = "No audit events recorded yet.",
  className: n
}) {
  if (a.length === 0)
    return /* @__PURE__ */ e("p", { className: "fui-timeline-detail", role: "status", children: s });
  const t = ["fui-timeline", n].filter(Boolean).join(" ");
  return /* @__PURE__ */ e("ol", { className: t, children: a.map((l) => /* @__PURE__ */ r("li", { className: "fui-timeline-item", children: [
    /* @__PURE__ */ e(
      "span",
      {
        className: `fui-timeline-node fui-timeline-node-${l.badgeTone}`,
        "aria-hidden": "true"
      }
    ),
    /* @__PURE__ */ r("div", { className: "fui-timeline-head", children: [
      /* @__PURE__ */ r("div", { className: "fui-timeline-tags", children: [
        /* @__PURE__ */ e(N, { tone: l.badgeTone, dot: !0, children: l.badgeLabel }),
        i ? /* @__PURE__ */ e(
          "button",
          {
            type: "button",
            className: "fui-timeline-link fui-mono",
            onClick: () => i(l.subject),
            children: l.subject
          }
        ) : /* @__PURE__ */ e("span", { className: "fui-timeline-subject fui-mono", children: l.subject })
      ] }),
      /* @__PURE__ */ e("time", { className: "fui-timeline-time fui-mono", dateTime: l.timestampIso, children: l.timestamp })
    ] }),
    /* @__PURE__ */ e("p", { className: "fui-timeline-detail", children: l.detail })
  ] }, l.id)) });
}
function B({
  variant: a = "primary",
  size: i = "md",
  loading: s = !1,
  disabled: n,
  type: t = "button",
  className: l,
  children: o,
  ...d
}) {
  const c = i === "md" ? "" : `fui-btn-${i}`, u = ["fui-btn", `fui-btn-${a}`, c, l].filter(Boolean).join(" ");
  return /* @__PURE__ */ r(
    "button",
    {
      type: t,
      className: u,
      disabled: n || s,
      "aria-busy": s || void 0,
      ...d,
      children: [
        s && /* @__PURE__ */ e("span", { className: "fui-spinner", "aria-hidden": "true" }),
        o
      ]
    }
  );
}
function $({
  tone: a = "neutral",
  title: i,
  meta: s,
  role: n,
  className: t,
  children: l,
  ...o
}) {
  const d = n ?? (a === "danger" || a === "warning" ? "alert" : "status"), c = ["fui-callout", `fui-callout-${a}`, t].filter(Boolean).join(" ");
  return /* @__PURE__ */ r("div", { className: c, role: d, ...o, children: [
    (i || s) && /* @__PURE__ */ r("div", { className: "fui-callout-header", children: [
      i && /* @__PURE__ */ e("span", { className: "fui-callout-title", children: i }),
      s && /* @__PURE__ */ e("span", { className: "fui-callout-meta fui-mono", children: s })
    ] }),
    /* @__PURE__ */ e("div", { className: "fui-callout-body", children: l })
  ] });
}
function I({
  caption: a,
  columns: i,
  rows: s,
  rowKey: n,
  selectedKey: t,
  onSelectRow: l,
  className: o
}) {
  const d = ["fui-table-wrap", o].filter(Boolean).join(" ");
  return /* @__PURE__ */ e("div", { className: d, children: /* @__PURE__ */ r("table", { className: "fui-table", "aria-label": a, children: [
    /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ e("tr", { children: i.map((c) => /* @__PURE__ */ e(
      "th",
      {
        scope: "col",
        className: c.align === "right" ? "fui-table-align-right" : void 0,
        children: c.header
      },
      c.key
    )) }) }),
    /* @__PURE__ */ e("tbody", { children: s.map((c) => {
      const u = n(c), m = t === u, h = !!l;
      return /* @__PURE__ */ e(
        "tr",
        {
          className: [
            "fui-table-row",
            h ? "is-clickable" : "",
            m ? "is-selected" : ""
          ].filter(Boolean).join(" "),
          "aria-selected": h ? m : void 0,
          tabIndex: h ? 0 : void 0,
          onClick: h ? () => l == null ? void 0 : l(c) : void 0,
          onKeyDown: h ? (f) => {
            (f.key === "Enter" || f.key === " ") && (f.preventDefault(), l == null || l(c));
          } : void 0,
          children: i.map((f) => /* @__PURE__ */ e(
            "td",
            {
              className: [
                f.align === "right" ? "fui-table-align-right" : "",
                f.mono ? "fui-mono" : ""
              ].filter(Boolean).join(" "),
              children: f.render(c)
            },
            f.key
          ))
        },
        u
      );
    }) })
  ] }) });
}
function x({
  open: a,
  title: i,
  description: s,
  onClose: n,
  disableClose: t = !1,
  footer: l,
  children: o
}) {
  const d = b(), c = b();
  return g(() => {
    if (!a) return;
    function u(m) {
      m.key === "Escape" && !t && (m.preventDefault(), n());
    }
    return window.addEventListener("keydown", u), () => window.removeEventListener("keydown", u);
  }, [a, t, n]), a ? /* @__PURE__ */ e(
    "div",
    {
      className: "fui-dialog-backdrop",
      role: "presentation",
      onClick: (u) => {
        u.target === u.currentTarget && !t && n();
      },
      children: /* @__PURE__ */ r(
        "div",
        {
          className: "fui-dialog",
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": d,
          "aria-describedby": s ? c : void 0,
          children: [
            /* @__PURE__ */ r("div", { className: "fui-dialog-header", children: [
              /* @__PURE__ */ e("h2", { id: d, className: "fui-dialog-title", children: i }),
              /* @__PURE__ */ e(
                B,
                {
                  variant: "ghost",
                  size: "sm",
                  onClick: n,
                  disabled: t,
                  "aria-label": "Close dialog",
                  children: "Close"
                }
              )
            ] }),
            /* @__PURE__ */ r("div", { className: "fui-dialog-body", children: [
              s && /* @__PURE__ */ e("p", { id: c, className: "fui-dialog-description", children: s }),
              o
            ] }),
            l && /* @__PURE__ */ e("div", { className: "fui-dialog-footer", children: l })
          ]
        }
      )
    }
  ) : null;
}
function H({ items: a, className: i }) {
  const s = ["fui-fact-grid", i].filter(Boolean).join(" ");
  return /* @__PURE__ */ e("dl", { className: s, children: a.map((n) => /* @__PURE__ */ r("div", { className: "fui-fact-card", children: [
    /* @__PURE__ */ r("dt", { className: "fui-fact-top", children: [
      /* @__PURE__ */ e("span", { className: "fui-fact-label", children: n.label }),
      n.badge && /* @__PURE__ */ e(N, { tone: n.badge.tone ?? "neutral", children: n.badge.label })
    ] }),
    /* @__PURE__ */ r("dd", { className: "fui-fact-value", children: [
      /* @__PURE__ */ e(
        "span",
        {
          className: [
            n.mono ? "fui-mono" : "",
            n.emphasis ? "fui-fact-emphasis" : ""
          ].filter(Boolean).join(" "),
          children: n.value
        }
      ),
      n.sublabel && /* @__PURE__ */ e("span", { className: `fui-fact-sub ${n.mono ? "fui-mono" : ""}`, children: n.sublabel })
    ] })
  ] }, n.label)) });
}
function M({
  variant: a,
  title: i,
  description: s,
  actions: n,
  className: t
}) {
  const l = a === "error" ? "alert" : "status", o = ["fui-state-box", `fui-state-${a}`, t].filter(Boolean).join(" ");
  return /* @__PURE__ */ r("div", { className: o, role: l, "aria-live": a === "loading" ? "polite" : void 0, children: [
    a === "loading" && /* @__PURE__ */ r("div", { className: "fui-skeleton-stack", "aria-hidden": "true", children: [
      /* @__PURE__ */ e("div", { className: "fui-skeleton-bar" }),
      /* @__PURE__ */ e("div", { className: "fui-skeleton-bar" })
    ] }),
    /* @__PURE__ */ e("p", { className: "fui-state-title", children: i }),
    s && /* @__PURE__ */ e("p", { className: "fui-state-description", children: s }),
    n && /* @__PURE__ */ e("div", { className: "fui-state-actions", children: n })
  ] });
}
function O({
  items: a,
  activeId: i,
  onChange: s,
  ariaLabel: n,
  variant: t = "segmented",
  className: l
}) {
  const o = [
    "fui-tabs",
    t === "underline" ? "fui-tabs-underline" : "",
    l
  ].filter(Boolean).join(" ");
  return /* @__PURE__ */ e("div", { className: o, role: "tablist", "aria-label": n, children: a.map((d) => {
    const c = d.id === i;
    return /* @__PURE__ */ r(
      "button",
      {
        type: "button",
        role: "tab",
        "aria-selected": c,
        disabled: d.disabled,
        className: `fui-tab ${c ? "is-active" : ""}`,
        onClick: () => s(d.id),
        children: [
          /* @__PURE__ */ e("span", { children: d.label }),
          typeof d.count == "number" && /* @__PURE__ */ e("span", { className: "fui-tab-count", children: d.count })
        ]
      },
      d.id
    );
  }) });
}
export {
  L as AppHeader,
  C as AuditTimeline,
  N as Badge,
  B as Button,
  $ as Callout,
  T as DEFAULT_DENSITY,
  v as DEFAULT_THEME,
  I as DataTable,
  x as Dialog,
  H as FactGrid,
  M as StateBox,
  y as THEMES,
  O as Tabs,
  A as applyDensity,
  D as applyTheme,
  w as isThemeId,
  k as normalizeTheme
};
//# sourceMappingURL=index.js.map
