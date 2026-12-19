{
  const root = document.documentElement;
  const key = "qopt-theme";
  let dark = matchMedia("(prefers-color-scheme: dark)").matches;
  try {
    const preference = localStorage.getItem(key);
    if (preference) dark = preference === "dark";
  } catch {}
  root.classList.toggle("is-dark", dark);

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("theme-toggle");
    const reflect = () => {
      button.setAttribute("aria-pressed", String(dark));
      button.title = dark ? "切换为浅色" : "切换为深色";
    };
    reflect();
    button.addEventListener("click", () => {
      dark = root.classList.toggle("is-dark");
      try {
        localStorage.setItem(key, dark ? "dark" : "light");
      } catch {}
      reflect();
      document.dispatchEvent(new Event("themechange"));
    });
  });
}
