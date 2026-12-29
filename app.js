const info = document.querySelector(".info");
const infoPanel = document.querySelector(".info-panel");
info.addEventListener("click", () => {
  infoPanel.style.display = "block";
});

document.addEventListener('mouseup', function(e) {
    if (!infoPanel.contains(e.target)) {
        infoPanel.style.display = 'none';
    }
});

// Scene & Camera
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
scene.fog = new THREE.Fog(0xf4f4f4, 25, 140);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  250
);
camera.position.set(0, 0, 32);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth , window.innerHeight);
document.body.style.margin = "0";
document.body.appendChild(renderer.domElement);

// Helper: create a blurred THREE.CanvasTexture from an HTML Image
function createBlurredTexture(image, blurPx = 10) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  ctx.filter = `blur(${blurPx}px)`;
  const pad = blurPx * 2;
  ctx.drawImage(image, -pad, -pad, canvas.width + pad * 2, canvas.height + pad * 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const textureLoader = new THREE.TextureLoader();

const uniqueImageCount = 7; // schaap1.png -> schaap7.png
const totalSprites = 120;   // total number of floating sprites in the cloud
const items = [];
let activeItem = null;

const cameraLookTarget = new THREE.Vector3(0, 0, 0);
const desiredCamPos = new THREE.Vector3();
const desiredLookAt = new THREE.Vector3();

// Load & blur each unique image once, then spawn multiple sprites using it
for (let i = 1; i <= uniqueImageCount; i++) {
  const url = `./images/schaap${i}.png`;

  textureLoader.load(url, (sharpTex) => {
    const blurredTex = createBlurredTexture(sharpTex.image, 10);

    // Distribute the total sprites evenly across your unique images
    const copies = Math.ceil(totalSprites / uniqueImageCount);

    for (let j = 0; j < copies; j++) {
      const material = new THREE.SpriteMaterial({
        map: blurredTex,
        color: 0xffffff,
      });
      const sprite = new THREE.Sprite(material);
      sprite.scale.set(2.2, 1.65, 1);

      // Wide 3D cloud spread
      sprite.position.x = (Math.random() - 0.5) * 50;
      sprite.position.y = (Math.random() - 0.5) * 30;
      sprite.position.z = (Math.random() - 0.5) * 50;

      sprite.userData = {
        sharpTexture: sharpTex,
        blurredTexture: blurredTex,
        baseScale: sprite.scale.clone(),
      };

      scene.add(sprite);
      items.push(sprite);
    }
  });
}

// Mouse / touch tracking for smooth orbiting
let mouseX = 0;
let mouseY = 0;
const pointer = new THREE.Vector2();
const raycaster = new THREE.Raycaster();

window.addEventListener("mousemove", (e) => {
  mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
  mouseY = (e.clientY / window.innerHeight - 0.5) * 2;

  pointer.x = mouseX;
  pointer.y = -mouseY;

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(items);
  document.body.style.cursor = intersects.length > 0 ? "pointer" : "default";
});

// Unblur / blur helpers
function unfocusActive() {
  if (!activeItem) return;
  activeItem.material.map = activeItem.userData.blurredTexture;
  activeItem.material.needsUpdate = true;
  activeItem = null;
}

window.addEventListener("click", (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(items);

  if (intersects.length > 0) {
    const clicked = intersects[0].object;

    if (clicked === activeItem) {
      unfocusActive();
      return;
    }

    unfocusActive();
    activeItem = clicked;
    clicked.material.map = clicked.userData.sharpTexture;
    clicked.material.needsUpdate = true;
  } else {
    unfocusActive();
  }
});

// Scroll to zoom in/out
let radius = 32;
window.addEventListener("wheel", (e) => {
  if (activeItem) unfocusActive();
  radius += e.deltaY * 0.04;
  radius = Math.max(1, Math.min(110, radius));
});

// Handle window resize
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation loop
function animate() {
  requestAnimationFrame(animate);

  const timer = 0.0001 * Date.now();

  if (activeItem) {
    const offset = new THREE.Vector3(0, 0, 7).applyQuaternion(camera.quaternion);
    desiredCamPos.copy(activeItem.position).add(offset);
    desiredLookAt.copy(activeItem.position);

    camera.position.lerp(desiredCamPos, 0.04);
    cameraLookTarget.lerp(desiredLookAt, 0.06);
  } else {
    const targetAngle = mouseX * Math.PI;
    desiredCamPos.set(
      Math.sin(targetAngle) * radius,
      -mouseY * 14,
      Math.cos(targetAngle) * radius
    );
    desiredLookAt.copy(scene.position);

    camera.position.lerp(desiredCamPos, 0.05);
    cameraLookTarget.lerp(desiredLookAt, 0.05);
  }

  camera.lookAt(cameraLookTarget);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];

    if (item !== activeItem) {
      item.position.x += Math.cos(timer + i) * 0.003;
      item.position.y += Math.sin(timer + i * 1.1) * 0.003;
    }

    const targetScale =
      item === activeItem
        ? item.userData.baseScale.clone().multiplyScalar(1.25)
        : item.userData.baseScale;
    item.scale.lerp(targetScale, 0.08);
  }

  renderer.render(scene, camera);
}

animate();
