// Paper, warm or black: the visitor's pick is remembered on this device only.
const KEY = "usageos-theme";
const apply = (t: string) => {
  document.documentElement.dataset.theme = t;
  document.querySelectorAll<HTMLButtonElement>(".themesw button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.t === t)));
};
apply(localStorage.getItem(KEY) ?? "paper");
document.querySelectorAll<HTMLButtonElement>(".themesw button").forEach((b) =>
  b.addEventListener("click", () => {
    const t = b.dataset.t || "paper";
    apply(t);
    localStorage.setItem(KEY, t);
    document.dispatchEvent(new CustomEvent("themechange"));
  }),
);
