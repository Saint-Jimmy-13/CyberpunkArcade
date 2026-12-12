export const ui = {
    titleElement: null,
    messageElement: null,
    controlsElement: null,

    init() {
        this.titleElement = document.getElementById("title");
        this.messageElement = document.getElementById("message");
        this.controlsElement = document.getElementById("controls");
    },

    setTitle(text) {
        this.titleElement.textContent = text;
    },

    setControls(text) {
        this.controlsElement.textContent = text;
    },

    setMessage(text) {
        this.messageElement.textContent = text;
    },

    clearMessage() {
        this.messageElement.textContent = "";
    }
};
