export const input = {
    keys: {},
    pressed: {},

    init() {
        window.addEventListener("keydown", (event) => {
            if (!this.keys[event.code]) {
                this.pressed[event.code] = true;
            }

            this.keys[event.code] = true;
        });

        window.addEventListener("keyup", (event) => {
            this.keys[event.code] = false;
        });

        const clearAll = () => {
            this.keys = {};
            this.pressed = {};
        };
        window.addEventListener("blur", clearAll);
        document.addEventListener("visibilitychange", () => {
            if (document.hidden) clearAll();
        });
    },

    isDown(code) {
        return !!this.keys[code];
    },

    wasPressed(code) {
        return !!this.pressed[code];
    },

    endFrame() {
        this.pressed = {};
    }
};
