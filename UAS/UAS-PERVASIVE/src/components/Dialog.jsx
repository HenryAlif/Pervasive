import { useEffect } from "react";
import "./Dialog.css";

export default function Dialog({ title, onClose, children }) {
  useEffect(() => {
    const close = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2>{title}</h2>
          <button className="close-button" onClick={onClose} aria-label="Close" type="button">
            <span />
            <span />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
