export class SceneManager {
    constructor(renderer) {
        this.renderer = renderer;
        this.scenes = {};
        this.currentName = null;
        this.currentSceneObject = null;
    }

    register(name, sceneObject) {
        this.scenes[name] = sceneObject;
    }

    switchTo(name) {
        if (!this.scenes[name]) {
            console.error(`Scene "${name}" does not exist.`);
            return;
        }

        if (this.currentSceneObject && this.currentSceneObject.onExit) {
            this.currentSceneObject.onExit();
        }

        this.currentName = name;
        this.currentSceneObject = this.scenes[name];

        if (this.currentSceneObject.onEnter) {
            this.currentSceneObject.onEnter();
        }
    }

    update(delta) {
        if (this.currentSceneObject && this.currentSceneObject.update) {
            this.currentSceneObject.update(delta);
        }
    }

    get currentScene() {
        return this.currentSceneObject.scene;
    }

    get currentCamera() {
        return this.currentSceneObject.camera;
    }
}
