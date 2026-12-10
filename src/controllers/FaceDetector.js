import "@mediapipe/face_detection";
import * as tf from "@tensorflow/tfjs-core";
// Register WebGL backend.
import "@tensorflow/tfjs-backend-webgl";
import * as faceDetection from "@tensorflow-models/face-detection";

import { Logger } from "../utils/log";

const logger = new Logger("detector");

export class FaceDetector {
  enabled = true;
  /**
   * @type {import("@tensorflow-models/face-detection").FaceDetector} detector
   */
  detector = null;

  /**
   *
   * @param {Object} options
   * @param {number} options.maxFaces - Maximum number of faces to detect
   *
   * @returns {Promise<FaceDetector>}
   */
  async init({ maxFaces = 5 } = {}) {
    logger.log(`Initializing face detector with ${maxFaces} max faces`);
    const model = faceDetection.SupportedModels.MediaPipeFaceDetector;
    const detectorConfig = {
      maxFaces,
      runtime: "mediapipe",
      solutionPath: "https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4.1646425229",
    };

    // Prefer the TFJS runtime: no MediaPipe WASM loader is needed.
    try {
      await tf.setBackend("webgl");
      await tf.ready();
      this.detector = await faceDetection.createDetector(model, {
        runtime: "tfjs", modelType: "full", maxFaces,
      });
      this.runtime = "tfjs";
    } catch (error) {
      console.warn("TFJS initialization failed; trying MediaPipe", error);
      this.detector = await faceDetection.createDetector(model, detectorConfig);
      this.runtime = "mediapipe";
    }
    this.fallbackConfig = detectorConfig;
    this.model = model;

    return this;
  }

  /**
   *
   * @param {HTMLVideoElement | HTMLImageElement} media
   * @returns {Promise<Array<import("@tensorflow-models/face-detection").Face>>}
   */
  async detect(media) {
    if (!this.detector) {
      throw new Error("Face detector not initialized");
    }

    logger.log("Detecting faces...");
    const estimationConfig = { flipHorizontal: false };

    let faces;
    try {
      faces = await this.detector.estimateFaces(media, estimationConfig);
    } catch (error) {
      if (this.runtime !== "tfjs") throw error;
      console.warn("TFJS inference failed; trying MediaPipe", error);
      this.detector.dispose();
      this.detector = await faceDetection.createDetector(this.model, this.fallbackConfig);
      this.runtime = "mediapipe";
      faces = await this.detector.estimateFaces(media, estimationConfig);
    }
    logger.log(`Found ${faces.length} faces`);

    return faces;
  }

  /**
   * @param {HTMLVideoElement | HTMLImageElement} media
   * @param {(faces: Array<import("@tensorflow-models/face-detection").Face>) => void} callback
   */
  subscribe(media, callback) {
    if (!this.detector) {
      throw new Error("Face detector not initialized");
    }

    this.detect(media).then((faces) => {
      if (!this.enabled) return;
      callback(faces);
      if (this.enabled) window.requestAnimationFrame(this.subscribe.bind(this, media, callback));
    }).catch((error) => {
      this.enabled = false;
      console.error("Face detection failed:", error);
    });

    return this;
  }

  /**
   * Stops the face detector
   */
  unsubscribe() {
    this.enabled = false;
  }
}
