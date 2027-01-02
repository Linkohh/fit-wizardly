import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ViewType } from '../../../types';
import { appearanceFor, type AppearanceState } from './appearance';
import { ALL_MUSCLE_MESH_NAMES, idsForMeshName } from './meshMap';
import { heightAtScreen, zoomAbout } from './pinch';

export type BodySex = 'female' | 'male';

export interface AnatomyScene {
  /** Shows a body. If another is asked for before this one arrives, the later one wins. */
  load(sex: BodySex): Promise<void>;
  setAppearance(state: AppearanceState): void;
  setView(view: ViewType): void;
  setRotationEnabled(enabled: boolean): void;
  /** Off for anyone who would rather turn the body with buttons. */
  setDragToTurn(enabled: boolean): void;
  /** Below 1 moves closer; above 1 moves away. */
  zoomBy(factor: number): void;
  /** Turns the body; positive turns its front to the viewer's left. */
  turnBy(radians: number): void;
  /** Moves up (positive) or down by a share of the visible height. */
  moveBy(fraction: number): void;
  /** The tappable muscle under a screen point (the first of the mesh's muscle IDs), or null. */
  pick(clientX: number, clientY: number): string | null;
  dispose(): void;
}

/** Camera angle around the body for each 2D view. The side view shows the body's left. */
const YAW: Record<ViewType, number> = { front: 0, back: Math.PI, side: Math.PI / 2 };
const FOV = 28;
/** Width of the widest body with a margin, in metres. */
const BODY_WIDTH = 0.72;
/** Room above and below the body, for the controls drawn over the view. */
const HEIGHT_MARGIN = 1.14;

const cache = new Map<BodySex, Promise<THREE.Group>>();

function loadModel(sex: BodySex): Promise<THREE.Group> {
  let model = cache.get(sex);
  if (!model) {
    model = new GLTFLoader()
      .loadAsync(`${import.meta.env.BASE_URL}models/anatomy-${sex}-v1.glb`)
      .then((gltf) => {
        const names = new Set(gltf.scene.children.map((child) => child.name));
        const missing = ALL_MUSCLE_MESH_NAMES.filter((name) => !names.has(name));
        // A partial model would hide muscles without saying so.
        if (missing.length) throw new Error(`Anatomy model is missing: ${missing.join(', ')}`);
        return gltf.scene;
      });
    // A failed download may be tried again.
    model.catch(() => cache.delete(sex));
    cache.set(sex, model);
  }
  return model;
}

type MuscleMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

const isMesh = (object: THREE.Object3D): object is MuscleMesh => object instanceof THREE.Mesh;

export function createAnatomyScene(
  container: HTMLElement,
  { onContextLost, onZoomChange }: { onContextLost: () => void; onZoomChange: (zoomed: boolean) => void },
): AnatomyScene {
  // The canvas is created here, not by React, so that a remount always gets a fresh context.
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const phone = window.matchMedia?.('(max-width: 767px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2));
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a4a5a, 2.2));
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);
  // The key light travels with the camera, so no side of the body is left in the dark.
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(0.6, 1, 1.5);
  camera.add(key);
  scene.add(camera);

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  controls.minPolarAngle = Math.PI * 0.25;
  controls.maxPolarAngle = Math.PI * 0.72;
  // A vertical swipe still scrolls the page; OrbitControls would block it.
  canvas.style.touchAction = 'pan-y';

  let model: THREE.Group | null = null;
  let appearance: AppearanceState | null = null;
  let view: ViewType = 'front';
  let height = 1.6;
  let frame = 0;
  let wanted: BodySex | null = null;
  let disposed = false;

  const render = () => {
    frame = 0;
    if (!disposed) renderer.render(scene, camera);
  };
  const requestRender = () => {
    frame ||= requestAnimationFrame(render);
  };

  const fitDistance = () => {
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    return Math.max((height * HEIGHT_MARGIN) / 2 / half, BODY_WIDTH / 2 / half / camera.aspect);
  };

  let zoomed = false;
  const reportZoom = () => {
    const next = camera.position.distanceTo(controls.target) < fitDistance() * 0.95;
    if (next === zoomed) return;
    zoomed = next;
    onZoomChange(next);
  };

  /** Moves the view centre up or down the body, taking the camera with it. */
  const centreOn = (y: number) => {
    const next = THREE.MathUtils.clamp(y, 0, height);
    camera.position.y += next - controls.target.y;
    controls.target.y = next;
  };

  const apply = () => {
    controls.update();
    reportZoom();
    requestRender();
  };

  function frameBody() {
    const distance = fitDistance();
    controls.minDistance = distance * 0.18;
    controls.maxDistance = distance * 1.25;
    controls.target.set(0, height / 2, 0);
    camera.position.set(Math.sin(YAW[view]) * distance, height / 2, Math.cos(YAW[view]) * distance);
    apply();
  }

  // Two fingers zoom about the height between them (see pinch.ts).
  const fingers = new Map<number, number>();
  let pinch: { anchor: number; distance: number } | null = null;
  const fingerDown = (event: PointerEvent) => {
    controls.zoomToCursor = event.pointerType !== 'touch';
    if (event.pointerType !== 'touch') return;
    fingers.set(event.pointerId, event.clientY);
    if (fingers.size !== 2) return;
    const [first, second] = [...fingers.values()];
    const rect = canvas.getBoundingClientRect();
    const distance = camera.position.distanceTo(controls.target);
    const view = { top: rect.top, height: rect.height, targetY: controls.target.y, distance, fov: FOV };
    pinch = { anchor: heightAtScreen((first + second) / 2, view), distance };
  };
  const fingerUp = (event: PointerEvent) => {
    fingers.delete(event.pointerId);
    if (fingers.size < 2) pinch = null;
  };
  const wheel = () => {
    controls.zoomToCursor = true;
  };
  // Capture, so the zoom mode is set before OrbitControls reads the same event.
  canvas.addEventListener('pointerdown', fingerDown, { capture: true });
  canvas.addEventListener('pointerup', fingerUp, { capture: true });
  canvas.addEventListener('pointercancel', fingerUp, { capture: true });
  canvas.addEventListener('wheel', wheel, { capture: true, passive: true });

  // Panning and zooming move up and down the body, never away from it.
  controls.addEventListener('change', () => {
    const { target } = controls;
    let wanted = target.y;
    if (pinch) {
      const distance = camera.position.distanceTo(target);
      wanted = zoomAbout(target.y, pinch.anchor, distance / pinch.distance);
      pinch.distance = distance;
    }
    const y = THREE.MathUtils.clamp(wanted, 0, height);
    camera.position.x -= target.x;
    camera.position.y += y - target.y;
    camera.position.z -= target.z;
    target.set(0, y, 0);
    reportZoom();
    requestRender();
  });

  function paint() {
    if (!model || !appearance) return;
    for (const mesh of model.children.filter(isMesh)) {
      const look = appearanceFor(mesh.name, appearance);
      const { material } = mesh;
      material.color.set(look.color);
      material.emissive.set(look.color);
      material.emissiveIntensity = look.glow;
      const solid = look.opacity >= 1;
      if (material.transparent === solid) {
        material.transparent = !solid;
        material.needsUpdate = true;
      }
      material.opacity = look.opacity;
      material.depthWrite = solid;
      mesh.userData.solid = solid;
      mesh.userData.muscleId = look.pickable ? idsForMeshName(mesh.name)[0] : null;
    }
    requestRender();
  }

  function removeModel() {
    if (!model) return;
    scene.remove(model);
    for (const mesh of model.children.filter(isMesh)) {
      mesh.material.dispose();
      // Frees the GPU buffers; the parsed data stays cached for the next mount.
      mesh.geometry.dispose();
    }
    model = null;
  }

  function resize() {
    const width = container.clientWidth;
    const tall = container.clientHeight;
    if (!width || !tall) return;
    renderer.setSize(width, tall, false);
    const before = fitDistance();
    camera.aspect = width / tall;
    camera.updateProjectionMatrix();
    // Keep the angle and zoom the user chose; only scale for the new shape.
    const scale = fitDistance() / before;
    controls.minDistance *= scale;
    controls.maxDistance *= scale;
    camera.position.sub(controls.target).multiplyScalar(scale).add(controls.target);
    controls.update();
    requestRender();
  }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(container);
  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onContextLost();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);

  camera.aspect = (container.clientWidth || 1) / (container.clientHeight || 1);
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth || 1, container.clientHeight || 1, false);
  frameBody();

  const raycaster = new THREE.Raycaster();

  return {
    async load(sex) {
      wanted = sex;
      const source = await loadModel(sex);
      if (disposed || wanted !== sex) return;
      const next = source.clone(true);
      for (const mesh of next.children.filter(isMesh)) {
        mesh.material = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0 });
      }
      const first = model === null;
      removeModel();
      model = next;
      const top = new THREE.Box3().setFromObject(next).max.y;
      // Switching body keeps the camera, moved up or down with the body's height.
      const shift = (top - height) / 2;
      height = top;
      scene.add(next);
      if (first) frameBody();
      else {
        controls.target.y += shift;
        camera.position.y += shift;
        controls.update();
      }
      paint();
    },
    setAppearance(state) {
      appearance = state;
      paint();
    },
    setView(next) {
      view = next;
      frameBody();
    },
    setRotationEnabled(enabled) {
      controls.enabled = enabled;
    },
    setDragToTurn(enabled) {
      controls.enableRotate = enabled;
    },
    zoomBy(factor) {
      pinch = null;
      const offset = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(offset.setLength(distance));
      // Back at full size, the whole body is centred again.
      if (distance >= fitDistance() * 0.95) centreOn(height / 2);
      apply();
    },
    turnBy(radians) {
      const offset = camera.position.clone().sub(controls.target);
      camera.position.copy(controls.target).add(offset.applyAxisAngle(camera.up, radians));
      apply();
    },
    moveBy(fraction) {
      const distance = camera.position.distanceTo(controls.target);
      centreOn(controls.target.y + fraction * 2 * distance * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
      apply();
    },
    pick(clientX, clientY) {
      if (!model) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      // A tap can land before the next frame has caught up with a button press.
      camera.updateMatrixWorld();
      raycaster.setFromCamera(
        new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2),
        camera,
      );
      // See-through layers are not in the way; anything solid is.
      const solid = model.children.filter((child) => isMesh(child) && child.userData.solid);
      const hit = raycaster.intersectObjects(solid, false)[0];
      return (hit?.object.userData.muscleId as string | null | undefined) ?? null;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      removeModel();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
