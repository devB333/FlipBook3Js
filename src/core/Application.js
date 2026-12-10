// Wires the three systems together and runs the frame loop:
//   physical rendering  (Scene, Book)
//   content rendering   (PageSurface + ui/, filled in by content/)
//   input               (InputManager, BookController)

import * as THREE from 'three';
import { Scene } from './Scene.js';
import { InputManager } from './InputManager.js';
import { RetroPipeline } from './RetroPipeline.js';
import { Book, DESK_Z } from '../book/Book.js';
import { BookController } from '../book/BookController.js';
import { buildContent, SHEET_COUNT, COVER } from '../content/index.js';

const MAX_DELTA = 1 / 20; // a stalled tab must not turn into one huge step

export class Application {
  constructor(container) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);
    this.pipeline = new RetroPipeline(this.renderer);

    this.stage = new Scene({ deskZ: DESK_Z });
    this.book = new Book({
      sheetCount: SHEET_COUNT,
      cover: COVER,
      anisotropy: this.renderer.capabilities.getMaxAnisotropy(),
    });
    this.stage.add(this.book.group);

    this.controller = new BookController(this.book, this.stage.camera);
    buildContent(this.book, this.controller);

    this.input = new InputManager({
      domElement: this.renderer.domElement,
      camera: this.stage.camera,
      book: this.book,
      controller: this.controller,
    });

    this.resize = this.resize.bind(this);
    this.frame = this.frame.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();

    this.lastTime = performance.now();
    this.renderer.setAnimationLoop(this.frame);
  }

  resize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.pipeline.setSize(height);
    this.stage.resize(width, height);
  }

  frame(now) {
    const dt = Math.min((now - this.lastTime) / 1000, MAX_DELTA);
    this.lastTime = now;
    if (dt <= 0) return;

    this.controller.update(dt); // input and turn state
    this.book.update(dt); // content redraws and geometry
    this.stage.update(dt); // candle, crystal
    this.pipeline.render(
      this.stage.scene,
      this.stage.camera,
      this.book.paperMaterials,
      this.book.occluderMaterials,
    );
  }
}
