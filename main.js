import "./src/plugins";

import { FaceDetector } from "./src/controllers/FaceDetector";
import { UserMedia } from "./src/controllers/UserMedia";
import { FaceFilters } from "./src/controllers/FaceFilters";

import { options, filters } from "./src/filters";

// Set up the user media
const userMedia = new UserMedia(document.querySelector(".js-media-container"), {
  type: "image",
  src: "platzi.jpg",
  onCanvasCreated: (canvas) => {
    canvas.className = "absolute top-0 left-0 w-full h-full";
    return canvas;
  },
});

const faceDetector = new FaceDetector();

// Set up options/ filters
const faceFilters = new FaceFilters(userMedia.getCanvas(), [
  ...options,
  ...filters,
]);

// Start the app
async function app() {
  const [media, _] = await Promise.all([userMedia.init(), faceDetector.init()]);

  const faces = await faceDetector.detect(media);
  const render = () => faceFilters.render(faces);
  [...options, ...filters].forEach((option) => {
    option.element.addEventListener("change", render);
  });
  render();
  status.textContent = faces.length ? `${faces.length} face(s) detected. Select an option.` : "No faces detected in this image.";
}
const status = document.createElement("p");
status.className = "text-sm text-gray-600 py-3";
status.setAttribute("role", "status");
status.textContent = "Loading face detection model...";
document.querySelector("sidebar header").appendChild(status);
app().catch((error) => {
  console.error(error);
  status.textContent = "Face detection failed: " + error.message;
});
