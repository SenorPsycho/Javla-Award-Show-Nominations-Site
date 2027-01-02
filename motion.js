// Everyone gets the whole show: the cutscenes, the falling chips, the cops. The system's own
// "reduce motion" setting doesn't count, because a lot of people have it on without knowing,
// and then miss half the show. Whoever wants a calmer show turns motion off on the first page.
const calm = (() => {
  const SAVED = "javla-motion", button = document.getElementById("motionBtn"), told = [];
  let off = false;
  try { off = localStorage.getItem(SAVED) === "off"; } catch { /* leave it on */ }
  const apply = () => {
    document.documentElement.classList.toggle("calm", off);
    button.textContent = off ? "Cutscenes are off. Turn them on" : "Motion sensitive? Turn cutscenes off";
  };
  button.addEventListener("click", () => {
    off = !off;
    try { localStorage.setItem(SAVED, off ? "off" : "on"); } catch { /* for this visit only */ }
    apply();
    for (const tell of told) tell();
  });
  apply();
  return { get matches() { return off; }, addEventListener: (_, tell) => told.push(tell) };
})();
