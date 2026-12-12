// Game overlay (iframe) for playing the game in a separate window.

export const gameOverlay = {
    isOpen: false,

    init() {
        this.overlay = document.getElementById("gameOverlay");
        this.frame = document.getElementById("gameFrame");
        const closeBtn = document.getElementById("gameOverlayClose");

        if (!this.overlay || !this.frame) return;

        closeBtn.addEventListener("click", () => this.close());

        // Esc closes the overlay if it's open (both from parent window and from inside the game iframe).
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && this.isOpen) {
                this.close();
            }
        });

        window.addEventListener("message", (e) => {
            if (e.origin !== window.location.origin) return;
            if (e.source !== this.frame.contentWindow) return;
            if (e.data && e.data.type === "arcade:close" && this.isOpen) {
                this.close();
            }
        });
    },

    open(url) {
        if (!this.overlay) return;
        this.frame.src = url;
        this.overlay.classList.add("open");
        this.isOpen = true;
        // Focus the iframe so that keyboard input goes to the game.
        this.frame.focus();
    },

    close() {
        if (!this.overlay) return;
        this.overlay.classList.remove("open");
        // Clear the src: stop the game loop and free up resources.
        this.frame.src = "about:blank";
        this.isOpen = false;
        window.focus();
    }
};
