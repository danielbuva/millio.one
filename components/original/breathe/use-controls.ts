import { useEffect, useState } from "react";

export function useControls(permanent: boolean) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    if (permanent) return;
    let timer: ReturnType<typeof setTimeout>;
    let keyboardFocus = false;
    function reveal() {
      setShow(true);
      clearTimeout(timer);
      if (!keyboardFocus) timer = setTimeout(() => setShow(false), 2000);
    }
    function pointer() {
      keyboardFocus = false;
      reveal();
    }
    function keyboard(e: KeyboardEvent) {
      if (e.key === "Tab") keyboardFocus = true;
      reveal();
    }
    reveal();
    window.addEventListener("pointermove", pointer);
    window.addEventListener("pointerdown", pointer);
    window.addEventListener("keydown", keyboard);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("pointerdown", pointer);
      window.removeEventListener("keydown", keyboard);
    };
  }, [permanent]);
  return permanent || show;
}
