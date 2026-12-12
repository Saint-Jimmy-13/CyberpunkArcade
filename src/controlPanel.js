// Control panel (sidebar) for changing neon color, lights brightness, and camera view.

export const controlPanel = {
    init(room) {
        const toggle = document.getElementById("panelToggle");
        const panel = document.getElementById("controlPanel");
        const swatches = document.getElementById("swatches");
        const customColor = document.getElementById("customColor");
        const brightness = document.getElementById("brightness");
        const brightnessVal = document.getElementById("brightnessVal");
        const lightsToggle = document.getElementById("lightsToggle");

        if (!toggle || !panel) return;

        // open/close sidebar.
        toggle.addEventListener("click", () => {
            panel.classList.toggle("open");
        });

        

      // neon color presets (click to apply).
        const presets = [
            0x00e5ff, 0xff00cc, 0xffdd00, 0x00ff88,
            0x9b5cff, 0xff6a00, 0xffffff
        ];

        const toHex = (n) => "#" + n.toString(16).padStart(6, "0");

        for (const color of presets) {
            const sw = document.createElement("div");
            sw.className = "swatch";
            sw.style.background = toHex(color);
            sw.style.boxShadow = `0 0 10px ${toHex(color)}`;
            sw.addEventListener("click", () => {
                room.setNeonColor(color);
                customColor.value = toHex(color);
            });
            swatches.appendChild(sw);
        }

        // Custom color.
        customColor.addEventListener("input", (e) => {
            room.setNeonColor(parseInt(e.target.value.slice(1), 16));
        });

        // Lights brightness (0–150%).
        brightness.addEventListener("input", (e) => {
            const pct = parseInt(e.target.value, 10);
            brightnessVal.textContent = pct + "%";
            room.setLightsBrightness(pct / 100);
        });

        // Toggle lights on/off and stay in sync with the 'L' hotkey.
        const syncLightsButton = (enabled) => {
            lightsToggle.textContent = enabled ? "ON" : "OFF";
            lightsToggle.classList.toggle("off", !enabled);
        };
        syncLightsButton(room.isLightsOn);

        lightsToggle.addEventListener("click", () => {
            room.setLightsEnabled(!room.isLightsOn);
        });
        room.onLightsChange = syncLightsButton;

        // Keep color picker in sync with the 'C' hotkey.
        room.onNeonColorChange = (hex) => {
            customColor.value = toHex(hex);
        };

        // Camera view (third-person / top-down / first-person).
        const viewButtons = document.querySelectorAll("#viewButtons .viewBtn");
        viewButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                room.setCameraView(btn.dataset.view);
                viewButtons.forEach((b) => b.classList.toggle("active", b === btn));
            });
        });

        // Update the active view button when the camera view changes programmatically.
        room.onViewChange = (mode) => {
            viewButtons.forEach((b) =>
                b.classList.toggle("active", b.dataset.view === mode)
            );
        };
    }
};
