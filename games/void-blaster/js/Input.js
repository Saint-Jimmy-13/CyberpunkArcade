export class Input {
    constructor() {
        this.keys = {};
        window.addEventListener("keydown", (e) => this.keys[e.code] = true);
        window.addEventListener("keyup", (e) => this.keys[e.code] = false);
        window.addEventListener("blur", () => { this.keys = {}; });
        document.addEventListener("visibilitychange", () => {
            if (document.hidden) this.keys = {};
        });
    }
    isDown(code) { return !!this.keys[code]; }
}
